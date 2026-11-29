/**
 * Quick Sketch Pro - Storage, Autosave & Google Drive Sync Module
 * - IndexedDB QuickSketchProjectDB v2 (FolderHandles + ProjectDrafts)
 * - File System Access API (showDirectoryPicker) local folder sync
 * - Google Identity Services (GIS) OAuth + Drive REST API v3 CRUD & Conflict Detection
 * - Graceful offline / GIS unavailable fallback (Local Draft + pendingSync)
 */
(function (global) {
  'use strict';

  const DB_NAME = 'QuickSketchProjectDB';
  const DB_VERSION = 2;
  const STORE_HANDLES = 'FolderHandles';
  const STORE_DRAFTS = 'ProjectDrafts';
  const HANDLE_KEY_LAST_DIR = 'lastProjectDir';
  const AUTOSAVE_ID = 'current_autosave';
  const AUTOSAVE_DEBOUNCE_MS = 1000;

  const LS_CLIENT_ID = 'qs_gdrive_client_id';
  const LS_FOLDER_ID = 'qs_gdrive_folder_id';
  const LS_FOLDER_NAME = 'qs_gdrive_folder_name';
  const LS_ACTIVE_SOURCE = 'qs_active_source';
  const LS_PENDING_SYNC = 'qs_pending_sync';

  const SS_ACCESS_TOKEN = 'qs_gdrive_access_token';
  const SS_EXPIRES_AT = 'qs_gdrive_expires_at';

  const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive';
  const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
  const DRIVE_UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3';
  const TOKEN_REFRESH_BUFFER_MS = 60 * 1000;

  let dbPromise = null;
  let autosaveTimer = null;
  let autosavePromise = null;
  let lifecycleBound = false;

  let localDirHandle = null;
  let localFileHandle = null;

  let accessToken = null;
  let tokenExpiresAt = 0;
  let tokenClient = null;
  let tokenClientId = '';
  let pendingTokenRequest = null;

  let rootFolderId = null;
  const folderNameCache = Object.create(null);
  folderNameCache.root = '내 드라이브';

  const listeners = new Set();

  const callbacks = {
    getProjectJson: null,
    getCurrentMeta: null,
    onStatusChange: null,
    onConflict: null,
    onAuthRequired: null
  };

  const state = {
    activeSource: readLocalStorage(LS_ACTIVE_SOURCE) || 'local_draft',
    currentFileName: null,
    currentDriveFileId: null,
    currentDriveModifiedTime: null,
    isDirty: false,
    pendingSync: readLocalStorage(LS_PENDING_SYNC) === '1',
    lastAutosaveAt: null,
    lastError: null
  };

  // --- Safe Storage Helpers ---
  function readLocalStorage(key) {
    try {
      return global.localStorage ? global.localStorage.getItem(key) : null;
    } catch (_) {
      return null;
    }
  }

  function writeLocalStorage(key, value) {
    try {
      if (!global.localStorage) return;
      if (value === null || value === undefined || value === '') {
        global.localStorage.removeItem(key);
      } else {
        global.localStorage.setItem(key, String(value));
      }
    } catch (_) {}
  }

  function readSessionStorage(key) {
    try {
      return global.sessionStorage ? global.sessionStorage.getItem(key) : null;
    } catch (_) {
      return null;
    }
  }

  function writeSessionStorage(key, value) {
    try {
      if (!global.sessionStorage) return;
      if (value === null || value === undefined || value === '') {
        global.sessionStorage.removeItem(key);
      } else {
        global.sessionStorage.setItem(key, String(value));
      }
    } catch (_) {}
  }

  function restoreSessionToken() {
    const savedToken = readSessionStorage(SS_ACCESS_TOKEN);
    const savedExp = Number(readSessionStorage(SS_EXPIRES_AT) || 0);
    if (savedToken && savedExp > Date.now() + 5000) {
      accessToken = savedToken;
      tokenExpiresAt = savedExp;
    } else {
      accessToken = null;
      tokenExpiresAt = 0;
      writeSessionStorage(SS_ACCESS_TOKEN, null);
      writeSessionStorage(SS_EXPIRES_AT, null);
    }
  }

  function persistSessionToken(token, expiresInSec) {
    const ttlMs = Math.max(60, Number(expiresInSec) || 3600) * 1000;
    accessToken = token;
    tokenExpiresAt = Date.now() + ttlMs;
    writeSessionStorage(SS_ACCESS_TOKEN, accessToken);
    writeSessionStorage(SS_EXPIRES_AT, String(tokenExpiresAt));
  }

  function clearSessionToken() {
    accessToken = null;
    tokenExpiresAt = 0;
    writeSessionStorage(SS_ACCESS_TOKEN, null);
    writeSessionStorage(SS_EXPIRES_AT, null);
  }

  // --- Environment & Status ---
  function isOnline() {
    return typeof navigator === 'undefined' ? true : navigator.onLine !== false;
  }

  function isGisAvailable() {
    return Boolean(
      global.google &&
      global.google.accounts &&
      global.google.accounts.oauth2 &&
      typeof global.google.accounts.oauth2.initTokenClient === 'function'
    );
  }

  function isLocalFolderSupported() {
    return typeof global.showDirectoryPicker === 'function';
  }

  function getClientId() {
    return (readLocalStorage(LS_CLIENT_ID) || '').trim();
  }

  function setClientId(rawClientId) {
    const trimmed = String(rawClientId || '').trim();
    if (!trimmed) {
      writeLocalStorage(LS_CLIENT_ID, null);
      tokenClient = null;
      tokenClientId = '';
      clearSessionToken();
      emitStatus();
      return { ok: true, valid: false, clientId: '', reason: 'cleared' };
    }

    const clientIdPattern = /^[a-zA-Z0-9._-]+\.apps\.googleusercontent\.com$/;
    if (!clientIdPattern.test(trimmed)) {
      return {
        ok: false,
        valid: false,
        clientId: trimmed,
        reason: 'invalid_format',
        message: '올바른 Google OAuth Web Client ID 형식(*.apps.googleusercontent.com)이 아닙니다.'
      };
    }

    const changed = trimmed !== getClientId();
    writeLocalStorage(LS_CLIENT_ID, trimmed);
    if (changed) {
      tokenClient = null;
      tokenClientId = '';
      clearSessionToken();
    }
    emitStatus();
    return { ok: true, valid: true, clientId: trimmed };
  }

  function getOriginGuidance() {
    const currentOrigin = (global.location && global.location.origin) ? global.location.origin : '';
    return {
      currentOrigin,
      recommendedOrigins: ['https://athos0115-sketch.github.io', 'http://localhost'],
      scope: DRIVE_SCOPE,
      note: 'Google Cloud Console > OAuth 2.0 클라이언트 ID(웹 애플리케이션)의 승인된 JavaScript 원본에 위 URL을 등록하세요. 테스트 모드에서는 사용자 이메일(Test Users)을 등록해야 합니다.'
    };
  }

  function isDriveAuthenticated() {
    if (!accessToken) restoreSessionToken();
    return Boolean(accessToken && tokenExpiresAt > Date.now() + 5000);
  }

  function getSelectedDriveFolder() {
    return {
      driveFolderId: readLocalStorage(LS_FOLDER_ID) || null,
      driveFolderName: readLocalStorage(LS_FOLDER_NAME) || null
    };
  }

  function selectDriveFolder(folderId, folderName) {
    writeLocalStorage(LS_FOLDER_ID, folderId || null);
    writeLocalStorage(LS_FOLDER_NAME, folderName || null);
    if (folderId) {
      if (folderName) {
        folderNameCache[folderId] = folderName;
      }
      state.activeSource = 'gdrive';
      writeLocalStorage(LS_ACTIVE_SOURCE, 'gdrive');
    }
    emitStatus();
    return getSelectedDriveFolder();
  }

  function clearDriveFolder() {
    writeLocalStorage(LS_FOLDER_ID, null);
    writeLocalStorage(LS_FOLDER_NAME, null);
    emitStatus();
  }

  function computeMode() {
    if (!isOnline() && state.activeSource === 'gdrive') {
      return 'offline';
    }
    if (state.activeSource === 'gdrive') {
      return isOnline() ? 'gdrive' : 'offline';
    }
    if (state.activeSource === 'local_folder' && localDirHandle) {
      return 'local_folder';
    }
    return isOnline() ? 'local_draft' : 'offline';
  }

  function getStatus() {
    const folder = getSelectedDriveFolder();
    return {
      mode: computeMode(),
      online: isOnline(),
      gisAvailable: isGisAvailable(),
      hasClientId: Boolean(getClientId()),
      isAuthenticated: isDriveAuthenticated(),
      tokenExpiresAt: tokenExpiresAt || null,
      driveFolderId: folder.driveFolderId,
      driveFolderName: folder.driveFolderName,
      localFolderSupported: isLocalFolderSupported(),
      localFolderName: localDirHandle ? localDirHandle.name : null,
      pendingSync: Boolean(state.pendingSync),
      activeSource: state.activeSource,
      currentFileName: state.currentFileName,
      currentDriveFileId: state.currentDriveFileId,
      currentDriveModifiedTime: state.currentDriveModifiedTime,
      lastAutosaveAt: state.lastAutosaveAt,
      isDirty: Boolean(state.isDirty),
      lastError: state.lastError
    };
  }

  function emitStatus() {
    const snapshot = getStatus();
    if (typeof callbacks.onStatusChange === 'function') {
      try { callbacks.onStatusChange(snapshot); } catch (err) { console.warn('[QSStorage] onStatusChange error:', err); }
    }
    listeners.forEach((fn) => {
      try { fn(snapshot); } catch (err) { console.warn('[QSStorage] subscriber error:', err); }
    });
    try {
      global.dispatchEvent(new CustomEvent('qs:storage-status', { detail: snapshot }));
    } catch (_) {}
  }

  function subscribe(listener) {
    if (typeof listener !== 'function') return function () {};
    listeners.add(listener);
    return function () { listeners.delete(listener); };
  }

  function setActiveSource(sourceType) {
    if (sourceType === 'gdrive' || sourceType === 'local_folder' || sourceType === 'local_draft') {
      state.activeSource = sourceType;
      writeLocalStorage(LS_ACTIVE_SOURCE, sourceType);
      emitStatus();
    }
  }

  function setCurrentFileMeta(meta) {
    if (!meta || typeof meta !== 'object') return;
    if ('fileName' in meta) state.currentFileName = meta.fileName || null;
    if ('sourceType' in meta && meta.sourceType) {
      state.activeSource = meta.sourceType;
      writeLocalStorage(LS_ACTIVE_SOURCE, meta.sourceType);
    }
    if ('driveFileId' in meta) state.currentDriveFileId = meta.driveFileId || null;
    if ('driveModifiedTime' in meta) state.currentDriveModifiedTime = meta.driveModifiedTime || null;
    if ('localFileHandle' in meta) localFileHandle = meta.localFileHandle || null;
    if ('isDirty' in meta) state.isDirty = Boolean(meta.isDirty);
    if ('pendingSync' in meta) setPendingSync(Boolean(meta.pendingSync), true);
    emitStatus();
  }

  function getCurrentFileMeta() {
    return {
      fileName: state.currentFileName,
      sourceType: state.activeSource,
      driveFileId: state.currentDriveFileId,
      driveModifiedTime: state.currentDriveModifiedTime,
      localFileHandle: localFileHandle,
      isDirty: state.isDirty,
      pendingSync: state.pendingSync
    };
  }

  function setPendingSync(flag, silent) {
    state.pendingSync = Boolean(flag);
    writeLocalStorage(LS_PENDING_SYNC, state.pendingSync ? '1' : null);
    if (!silent) emitStatus();
  }

  function hasPendingSync() {
    return Boolean(state.pendingSync);
  }

  // --- IndexedDB (QuickSketchProjectDB v2) ---
  function openDB() {
    if (dbPromise) return dbPromise;
    if (!global.indexedDB) {
      return Promise.reject(new Error('IndexedDB is not supported in this browser.'));
    }
    dbPromise = new Promise((resolve, reject) => {
      const req = global.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(STORE_HANDLES)) {
          db.createObjectStore(STORE_HANDLES);
        }
        if (!db.objectStoreNames.contains(STORE_DRAFTS)) {
          db.createObjectStore(STORE_DRAFTS, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        db.onclose = () => {
          dbPromise = null;
        };
        resolve(db);
      };
      req.onerror = () => {
        dbPromise = null;
        reject(req.error || new Error('Failed to open IndexedDB'));
      };
    });
    return dbPromise;
  }

  async function idbGet(storeName, key) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).get(key);
      req.onsuccess = () => resolve(req.result !== undefined ? req.result : null);
      req.onerror = () => reject(req.error);
    });
  }

  async function idbPut(storeName, value, key) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const req = key !== undefined ? store.put(value, key) : store.put(value);
      req.onsuccess = () => resolve(value);
      req.onerror = () => reject(req.error);
    });
  }

  async function idbDelete(storeName, key) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      const req = tx.objectStore(storeName).delete(key);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }

  async function idbGetAll(storeName) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).getAll();
      req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
      req.onerror = () => reject(req.error);
    });
  }

  // --- Autosave & ProjectDrafts ---
  function buildAutosaveRecord(explicitPayload) {
    const payload = (explicitPayload && typeof explicitPayload === 'object') ? explicitPayload : {};
    const externalMeta = (typeof callbacks.getCurrentMeta === 'function')
      ? (callbacks.getCurrentMeta() || {})
      : {};

    let projectJson = payload.projectJson;
    if (typeof projectJson !== 'string' && typeof callbacks.getProjectJson === 'function') {
      try {
        projectJson = callbacks.getProjectJson();
      } catch (err) {
        console.warn('[QSStorage] getProjectJson failed:', err);
        return null;
      }
    }
    if (typeof projectJson !== 'string' || !projectJson) {
      return null;
    }

    const isDirty = ('isDirty' in payload)
      ? Boolean(payload.isDirty)
      : (('isDirty' in externalMeta) ? Boolean(externalMeta.isDirty) : state.isDirty);

    return {
      id: AUTOSAVE_ID,
      fileName: ('fileName' in payload) ? payload.fileName : (externalMeta.fileName ?? state.currentFileName ?? null),
      sourceType: payload.sourceType || externalMeta.sourceType || state.activeSource || 'local_draft',
      driveFileId: ('driveFileId' in payload) ? payload.driveFileId : (externalMeta.driveFileId ?? state.currentDriveFileId ?? null),
      driveModifiedTime: ('driveModifiedTime' in payload) ? payload.driveModifiedTime : (externalMeta.driveModifiedTime ?? state.currentDriveModifiedTime ?? null),
      updatedAt: Date.now(),
      isDirty,
      pendingSync: ('pendingSync' in payload) ? Boolean(payload.pendingSync) : Boolean(state.pendingSync),
      projectJson
    };
  }

  function scheduleAutosave(explicitPayload) {
    if (autosaveTimer) {
      clearTimeout(autosaveTimer);
      autosaveTimer = null;
    }
    autosaveTimer = setTimeout(() => {
      autosaveTimer = null;
      flushAutosave(explicitPayload).catch((err) => {
        console.warn('[QSStorage] debounced autosave failed:', err);
      });
    }, AUTOSAVE_DEBOUNCE_MS);
  }

  async function flushAutosave(explicitPayload) {
    if (autosaveTimer) {
      clearTimeout(autosaveTimer);
      autosaveTimer = null;
    }
    const record = buildAutosaveRecord(explicitPayload);
    if (!record) return null;

    const writeTask = (async () => {
      try {
        await idbPut(STORE_DRAFTS, record);
        state.lastAutosaveAt = record.updatedAt;
        emitStatus();
        return record;
      } catch (err) {
        console.warn('[QSStorage] flushAutosave failed:', err);
        return null;
      }
    })();

    autosavePromise = writeTask;
    return writeTask;
  }

  function setDirty(dirty, explicitPayload) {
    state.isDirty = Boolean(dirty);
    if (state.isDirty) {
      if (!isOnline() || state.activeSource === 'local_draft') {
        setPendingSync(true, true);
      }
      scheduleAutosave(explicitPayload);
    } else {
      if (autosaveTimer) {
        clearTimeout(autosaveTimer);
        autosaveTimer = null;
      }
      if (explicitPayload && typeof explicitPayload === 'object') {
        flushAutosave({ ...explicitPayload, isDirty: false }).catch(() => {});
      } else {
        flushAutosave({ isDirty: false }).catch(() => {});
      }
    }
    emitStatus();
  }

  function hasMeaningfulProjectContent(projectJson) {
    if (typeof projectJson !== 'string' || !projectJson.trim()) return false;
    try {
      const parsed = JSON.parse(projectJson);
      if (Array.isArray(parsed.objects) && parsed.objects.length > 0) return true;
      if (typeof parsed.memoHtml === 'string') {
        const plain = parsed.memoHtml.replace(/<[^>]*>/g, '').replace(/&nbsp;/gi, ' ').trim();
        if (plain.length > 0) return true;
      }
      return false;
    } catch (_) {
      return false;
    }
  }

  async function getAutosaveDraft() {
    try {
      return await idbGet(STORE_DRAFTS, AUTOSAVE_ID);
    } catch (err) {
      console.warn('[QSStorage] getAutosaveDraft failed:', err);
      return null;
    }
  }

  async function hasRecoverableDraft() {
    const draft = await getAutosaveDraft();
    if (!draft || typeof draft.projectJson !== 'string' || !draft.projectJson.trim()) {
      return false;
    }
    if (!draft.isDirty && !draft.pendingSync) {
      return false;
    }
    return hasMeaningfulProjectContent(draft.projectJson) || Boolean(draft.fileName);
  }

  async function clearAutosaveDraft() {
    if (autosaveTimer) {
      clearTimeout(autosaveTimer);
      autosaveTimer = null;
    }
    try {
      await idbDelete(STORE_DRAFTS, AUTOSAVE_ID);
    } catch (err) {
      console.warn('[QSStorage] clearAutosaveDraft failed:', err);
    }
  }

  async function saveLocalDraft(draftInput) {
    const input = draftInput && typeof draftInput === 'object' ? draftInput : {};
    const projectJson = typeof input.projectJson === 'string'
      ? input.projectJson
      : (typeof callbacks.getProjectJson === 'function' ? callbacks.getProjectJson() : '');
    if (!projectJson) {
      throw new Error('저장할 프로젝트 데이터가 없습니다.');
    }
    const id = input.id && input.id !== AUTOSAVE_ID
      ? String(input.id)
      : `draft_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const record = {
      id,
      fileName: input.fileName || state.currentFileName || `Draft_${formatTimestamp()}.json`,
      sourceType: input.sourceType || 'local_draft',
      driveFileId: input.driveFileId || null,
      driveModifiedTime: input.driveModifiedTime || null,
      updatedAt: Date.now(),
      isDirty: Boolean(input.isDirty),
      pendingSync: 'pendingSync' in input ? Boolean(input.pendingSync) : true,
      projectJson
    };
    await idbPut(STORE_DRAFTS, record);
    emitStatus();
    return record;
  }

  async function listLocalDrafts() {
    try {
      const all = await idbGetAll(STORE_DRAFTS);
      return all
        .filter((d) => d && d.id && d.id !== AUTOSAVE_ID)
        .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    } catch (err) {
      console.warn('[QSStorage] listLocalDrafts failed:', err);
      return [];
    }
  }

  async function loadLocalDraft(id) {
    if (!id) return null;
    try {
      return await idbGet(STORE_DRAFTS, id);
    } catch (err) {
      console.warn('[QSStorage] loadLocalDraft failed:', err);
      return null;
    }
  }

  async function deleteLocalDraft(id) {
    if (!id) return;
    try {
      await idbDelete(STORE_DRAFTS, id);
      emitStatus();
    } catch (err) {
      console.warn('[QSStorage] deleteLocalDraft failed:', err);
    }
  }

  function formatTimestamp() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}`;
  }

  function ensureJsonExtension(name) {
    const trimmed = String(name || '').trim();
    if (!trimmed) return `Workspace_${formatTimestamp()}.json`;
    return trimmed.toLowerCase().endsWith('.json') ? trimmed : `${trimmed}.json`;
  }

  // --- Local Folder Sync (showDirectoryPicker + FolderHandles) ---
  async function saveDirHandleToDB(handle) {
    try {
      await idbPut(STORE_HANDLES, handle, HANDLE_KEY_LAST_DIR);
    } catch (err) {
      console.warn('[QSStorage] saveDirHandleToDB failed:', err);
    }
  }

  async function getDirHandleFromDB() {
    try {
      return await idbGet(STORE_HANDLES, HANDLE_KEY_LAST_DIR);
    } catch (err) {
      console.warn('[QSStorage] getDirHandleFromDB failed:', err);
      return null;
    }
  }

  async function checkSavedLocalFolder() {
    if (!isLocalFolderSupported()) {
      return { supported: false, hasHandle: false, name: null, permission: 'unsupported', files: [] };
    }
    const savedHandle = await getDirHandleFromDB();
    if (!savedHandle) {
      localDirHandle = null;
      return { supported: true, hasHandle: false, name: null, permission: 'none', files: [] };
    }
    try {
      localDirHandle = savedHandle;
      const perm = await savedHandle.queryPermission({ mode: 'readwrite' });
      if (perm === 'granted') {
        const files = await listLocalFolderFiles();
        emitStatus();
        return { supported: true, hasHandle: true, name: savedHandle.name, permission: 'granted', files };
      }
      emitStatus();
      return { supported: true, hasHandle: true, name: savedHandle.name, permission: perm || 'prompt', files: [] };
    } catch (err) {
      return { supported: true, hasHandle: false, name: null, permission: 'error', error: err.message, files: [] };
    }
  }

  async function selectLocalFolder() {
    if (!isLocalFolderSupported()) {
      return { ok: false, reason: 'unsupported', message: '이 브라우저에서는 로컬 폴더 선택(File System Access API)을 지원하지 않습니다.' };
    }
    try {
      const handle = await global.showDirectoryPicker({ mode: 'readwrite' });
      localDirHandle = handle;
      await saveDirHandleToDB(handle);
      state.activeSource = 'local_folder';
      writeLocalStorage(LS_ACTIVE_SOURCE, 'local_folder');
      const files = await listLocalFolderFiles();
      emitStatus();
      return { ok: true, handle, name: handle.name, files };
    } catch (err) {
      if (err && err.name === 'AbortError') {
        return { ok: false, aborted: true };
      }
      return { ok: false, error: err ? err.message : 'Folder selection failed' };
    }
  }

  async function restoreLocalFolderPermission() {
    if (!localDirHandle) {
      return { ok: false, reason: 'no_handle', message: '저장된 로컬 폴더 핸들이 없습니다.' };
    }
    try {
      const perm = await localDirHandle.requestPermission({ mode: 'readwrite' });
      if (perm === 'granted') {
        state.activeSource = 'local_folder';
        writeLocalStorage(LS_ACTIVE_SOURCE, 'local_folder');
        const files = await listLocalFolderFiles();
        emitStatus();
        return { ok: true, name: localDirHandle.name, permission: perm, files };
      }
      emitStatus();
      return { ok: false, permission: perm, message: '폴더 읽기/쓰기 권한이 거부되었습니다.' };
    } catch (err) {
      return { ok: false, error: err ? err.message : 'Permission request failed' };
    }
  }

  async function listLocalFolderFiles() {
    if (!localDirHandle) return [];
    try {
      const perm = await localDirHandle.queryPermission({ mode: 'readwrite' });
      if (perm !== 'granted') return [];
      const files = [];
      for await (const entry of localDirHandle.values()) {
        if (entry.kind === 'file' && entry.name.toLowerCase().endsWith('.json')) {
          const fileObj = await entry.getFile();
          files.push({
            name: entry.name,
            handle: entry,
            lastModified: fileObj.lastModified,
            size: fileObj.size,
            sourceType: 'local_folder'
          });
        }
      }
      files.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }));
      return files;
    } catch (err) {
      console.warn('[QSStorage] listLocalFolderFiles failed:', err);
      return [];
    }
  }

  async function loadLocalFolderFile(fileHandle) {
    if (!fileHandle) {
      return { ok: false, message: '유효하지 않은 파일 핸들입니다.' };
    }
    try {
      const file = await fileHandle.getFile();
      const text = await file.text();
      localFileHandle = fileHandle;
      setCurrentFileMeta({
        fileName: file.name,
        sourceType: 'local_folder',
        driveFileId: null,
        driveModifiedTime: null,
        localFileHandle: fileHandle,
        isDirty: false,
        pendingSync: false
      });
      return { ok: true, name: file.name, text, lastModified: file.lastModified, handle: fileHandle };
    } catch (err) {
      return { ok: false, error: err ? err.message : '파일을 읽을 수 없습니다.' };
    }
  }

  async function saveLocalFolderFile(fileName, jsonString) {
    if (!localDirHandle) {
      return { ok: false, reason: 'no_folder', message: '연결된 로컬 프로젝트 폴더가 없습니다.' };
    }
    try {
      const perm = await localDirHandle.requestPermission({ mode: 'readwrite' });
      if (perm !== 'granted') {
        return { ok: false, reason: 'permission_denied', message: '로컬 폴더 쓰기 권한이 필요합니다.' };
      }
      const finalName = ensureJsonExtension(fileName);
      const handle = await localDirHandle.getFileHandle(finalName, { create: true });
      const writable = await handle.createWritable();
      await writable.write(jsonString);
      await writable.close();

      localFileHandle = handle;
      setCurrentFileMeta({
        fileName: finalName,
        sourceType: 'local_folder',
        driveFileId: null,
        driveModifiedTime: null,
        localFileHandle: handle,
        isDirty: false,
        pendingSync: false
      });
      await flushAutosave({
        fileName: finalName,
        sourceType: 'local_folder',
        driveFileId: null,
        driveModifiedTime: null,
        isDirty: false,
        pendingSync: false,
        projectJson: jsonString
      });
      return { ok: true, fileName: finalName, handle };
    } catch (err) {
      return { ok: false, error: err ? err.message : '로컬 파일 저장에 실패했습니다.' };
    }
  }

  async function renameLocalFolderFile(fileHandle, oldName, newName) {
    if (!localDirHandle || !fileHandle) {
      return { ok: false, message: '연결된 로컬 폴더가 없습니다.' };
    }
    try {
      const perm = await localDirHandle.requestPermission({ mode: 'readwrite' });
      if (perm !== 'granted') {
        return { ok: false, reason: 'permission_denied', message: '권한이 필요합니다.' };
      }
      const newFileName = ensureJsonExtension(newName);
      const oldFile = await fileHandle.getFile();
      const content = await oldFile.text();
      const newHandle = await localDirHandle.getFileHandle(newFileName, { create: true });
      const writable = await newHandle.createWritable();
      await writable.write(content);
      await writable.close();
      await localDirHandle.removeEntry(oldName);

      if (state.currentFileName === oldName && state.activeSource === 'local_folder') {
        localFileHandle = newHandle;
        setCurrentFileMeta({ fileName: newFileName, localFileHandle: newHandle });
      }
      return { ok: true, oldName, newName: newFileName, handle: newHandle };
    } catch (err) {
      return { ok: false, error: err ? err.message : '파일 이름 변경에 실패했습니다.' };
    }
  }

  async function deleteLocalFolderFile(targetName) {
    if (!localDirHandle || !targetName) {
      return { ok: false, message: '연결된 로컬 폴더가 없습니다.' };
    }
    try {
      const perm = await localDirHandle.requestPermission({ mode: 'readwrite' });
      if (perm !== 'granted') {
        return { ok: false, reason: 'permission_denied', message: '권한이 필요합니다.' };
      }
      await localDirHandle.removeEntry(targetName);
      if (state.currentFileName === targetName && state.activeSource === 'local_folder') {
        localFileHandle = null;
        setCurrentFileMeta({ fileName: null, localFileHandle: null, isDirty: true });
      }
      return { ok: true, fileName: targetName };
    } catch (err) {
      return { ok: false, error: err ? err.message : '파일 삭제에 실패했습니다.' };
    }
  }

  // --- Google Identity Services (OAuth2) ---
  function requestAccessTokenWithGIS({ prompt = '' } = {}) {
    if (!isOnline()) {
      return Promise.resolve({
        ok: false,
        reason: 'offline',
        message: '오프라인 상태입니다. 로컬 드래프트 모드로 전환됩니다.'
      });
    }
    if (!isGisAvailable()) {
      return Promise.resolve({
        ok: false,
        reason: 'gis_unavailable',
        message: 'Google Identity Services 스크립트가 로드되지 않았습니다. 로컬 드래프트로 안전하게 저장됩니다.'
      });
    }
    const clientId = getClientId();
    if (!clientId) {
      return Promise.resolve({
        ok: false,
        reason: 'missing_client_id',
        message: 'Google OAuth Web Client ID가 설정되지 않았습니다.'
      });
    }

    if (pendingTokenRequest) {
      return pendingTokenRequest;
    }

    pendingTokenRequest = new Promise((resolve) => {
      let settled = false;
      const finish = (result) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeoutId);
        pendingTokenRequest = null;
        emitStatus();
        resolve(result);
      };

      const timeoutMs = prompt === '' ? 15000 : 90000;
      const timeoutId = setTimeout(() => {
        finish({
          ok: false,
          reason: 'timeout',
          authRequired: true,
          message: 'Google 인증 응답 시간이 초과되었습니다.'
        });
      }, timeoutMs);

      try {
        if (!tokenClient || tokenClientId !== clientId) {
          tokenClientId = clientId;
          tokenClient = global.google.accounts.oauth2.initTokenClient({
            client_id: clientId,
            scope: DRIVE_SCOPE,
            callback: () => {},
            error_callback: () => {}
          });
        }

        tokenClient.callback = (resp) => {
          if (resp && resp.access_token) {
            persistSessionToken(resp.access_token, resp.expires_in);
            state.lastError = null;
            finish({ ok: true, accessToken, expiresAt: tokenExpiresAt });
          } else {
            const errCode = (resp && resp.error) || 'token_error';
            state.lastError = errCode;
            finish({
              ok: false,
              reason: errCode,
              authRequired: true,
              message: (resp && resp.error_description) || 'Google Drive 액세스 토큰을 받지 못했습니다.'
            });
          }
        };

        tokenClient.error_callback = (err) => {
          const type = (err && err.type) || 'gis_error';
          state.lastError = type;
          finish({
            ok: false,
            reason: type,
            authRequired: true,
            message: (err && err.message) || 'Google 로그인 팝업이 취소되었거나 차단되었습니다.'
          });
        };

        tokenClient.requestAccessToken({ prompt });
      } catch (err) {
        state.lastError = err ? err.message : 'gis_init_failed';
        finish({
          ok: false,
          reason: 'gis_init_failed',
          authRequired: true,
          message: err ? err.message : 'Google 로그인 초기화에 실패했습니다.'
        });
      }
    });

    return pendingTokenRequest;
  }

  async function connectDrive({ prompt = '' } = {}) {
    if (!isOnline()) {
      return { ok: false, reason: 'offline', message: '오프라인 상태에서는 Google Drive에 연결할 수 없습니다.' };
    }
    if (!isGisAvailable()) {
      return { ok: false, reason: 'gis_unavailable', message: 'Google 로그인 라이브러리를 불러올 수 없습니다.' };
    }
    if (!getClientId()) {
      return { ok: false, reason: 'missing_client_id', message: '먼저 OAuth Web Client ID를 입력하고 저장해 주세요.' };
    }

    let result = await requestAccessTokenWithGIS({ prompt });
    if (!result.ok && prompt === '' && (result.reason === 'interaction_required' || result.reason === 'consent_required' || result.reason === 'login_required')) {
      result = await requestAccessTokenWithGIS({ prompt: 'consent' });
    }
    if (result.ok) {
      state.activeSource = 'gdrive';
      writeLocalStorage(LS_ACTIVE_SOURCE, 'gdrive');
      emitStatus();
    }
    return result;
  }

  async function disconnectDrive({ revoke = false } = {}) {
    const tokenToRevoke = accessToken;
    clearSessionToken();
    rootFolderId = null;
    Object.keys(folderNameCache).forEach((k) => {
      if (k !== 'root') delete folderNameCache[k];
    });
    if (revoke && tokenToRevoke && global.google?.accounts?.oauth2?.revoke) {
      await new Promise((resolve) => {
        try {
          global.google.accounts.oauth2.revoke(tokenToRevoke, () => resolve());
        } catch (_) {
          resolve();
        }
      });
    }
    if (state.activeSource === 'gdrive') {
      state.activeSource = localDirHandle ? 'local_folder' : 'local_draft';
      writeLocalStorage(LS_ACTIVE_SOURCE, state.activeSource);
    }
    emitStatus();
  }

  async function ensureValidToken() {
    if (!isOnline()) {
      return { ok: false, reason: 'offline', message: '오프라인 상태입니다.' };
    }
    if (!accessToken) restoreSessionToken();
    if (accessToken && tokenExpiresAt > Date.now() + TOKEN_REFRESH_BUFFER_MS) {
      return { ok: true, accessToken };
    }
    const silent = await requestAccessTokenWithGIS({ prompt: '' });
    if (silent.ok) return silent;
    if (typeof callbacks.onAuthRequired === 'function') {
      try { callbacks.onAuthRequired(silent); } catch (_) {}
    }
    return { ...silent, authRequired: true };
  }

  async function driveFetch(url, options = {}, retryOn401 = true) {
    const tokenRes = await ensureValidToken();
    if (!tokenRes.ok) {
      return { ok: false, ...tokenRes };
    }

    const headers = new Headers(options.headers || {});
    headers.set('Authorization', `Bearer ${tokenRes.accessToken}`);

    let response;
    try {
      response = await global.fetch(url, { ...options, headers });
    } catch (err) {
      state.lastError = err ? err.message : 'network_error';
      emitStatus();
      return {
        ok: false,
        reason: isOnline() ? 'network_error' : 'offline',
        message: '네트워크 오류로 Google Drive에 접근할 수 없습니다. 로컬 드래프트로 계속 작업할 수 있습니다.'
      };
    }

    if (response.status === 401 && retryOn401) {
      clearSessionToken();
      const refreshRes = await requestAccessTokenWithGIS({ prompt: '' });
      if (refreshRes.ok) {
        return driveFetch(url, options, false);
      }
      if (typeof callbacks.onAuthRequired === 'function') {
        try { callbacks.onAuthRequired(refreshRes); } catch (_) {}
      }
      return {
        ok: false,
        status: 401,
        authRequired: true,
        reason: 'unauthorized',
        message: 'Google Drive 인증이 만료되었습니다. 다시 연결해 주세요.'
      };
    }

    if (!response.ok) {
      let errDetail = `HTTP ${response.status}`;
      try {
        const errJson = await response.json();
        if (errJson?.error?.message) errDetail = errJson.error.message;
      } catch (_) {}
      state.lastError = errDetail;
      emitStatus();
      return {
        ok: false,
        status: response.status,
        reason: 'api_error',
        message: `Google Drive API 오류: ${errDetail}`
      };
    }

    state.lastError = null;
    return { ok: true, response };
  }

  // --- Google Drive REST API v3 Operations ---
  function escapeDriveQuery(val) {
    return String(val || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  }

  async function resolveFolderParentNames(files) {
    const uniqueMissing = [];
    const seen = new Set();
    for (const f of files) {
      const pId = Array.isArray(f.parents) && f.parents[0] ? f.parents[0] : null;
      if (pId && !(pId in folderNameCache) && !seen.has(pId)) {
        seen.add(pId);
        uniqueMissing.push(pId);
        if (uniqueMissing.length >= 15) break;
      }
    }
    if (uniqueMissing.length === 0) return;

    const tasks = [];
    if (!rootFolderId) {
      tasks.push(
        driveFetch(`${DRIVE_API_BASE}/files/root?fields=id`)
          .then(async (res) => {
            if (res.ok) {
              const r = await res.response.json();
              if (r && r.id) {
                rootFolderId = r.id;
                folderNameCache[r.id] = '내 드라이브';
              }
            }
          })
          .catch(() => {})
      );
    }

    for (const pId of uniqueMissing) {
      tasks.push(
        driveFetch(`${DRIVE_API_BASE}/files/${encodeURIComponent(pId)}?fields=id,name`)
          .then(async (res) => {
            if (res.ok) {
              const meta = await res.response.json();
              if (meta && meta.id) {
                folderNameCache[meta.id] = (rootFolderId && meta.id === rootFolderId)
                  ? '내 드라이브'
                  : (meta.name || null);
              }
            } else {
              folderNameCache[pId] = null;
            }
          })
          .catch(() => {
            folderNameCache[pId] = null;
          })
      );
    }

    await Promise.all(tasks);
    if (rootFolderId) {
      folderNameCache[rootFolderId] = '내 드라이브';
    }
  }

  async function listDriveFolders({ parentId = 'root', query = '', pageToken = '' } = {}) {
    const effectiveParentId = (parentId && String(parentId).trim()) ? String(parentId).trim() : 'root';
    const trimmed = String(query || '').trim();
    const clauses = [
      "mimeType = 'application/vnd.google-apps.folder'",
      'trashed = false'
    ];
    if (trimmed) {
      clauses.push(`name contains '${escapeDriveQuery(trimmed)}'`);
    } else {
      clauses.push(`'${escapeDriveQuery(effectiveParentId)}' in parents`);
    }

    const params = new URLSearchParams({
      q: clauses.join(' and '),
      fields: 'nextPageToken,files(id,name,parents,modifiedTime)',
      orderBy: 'name',
      pageSize: '100'
    });
    if (pageToken) params.set('pageToken', pageToken);

    const res = await driveFetch(`${DRIVE_API_BASE}/files?${params.toString()}`);
    if (!res.ok) return { ...res, folders: [], parentId: effectiveParentId };
    const data = await res.response.json();
    const rawFiles = Array.isArray(data.files) ? data.files : [];

    for (const f of rawFiles) {
      if (f && f.id && f.name) {
        folderNameCache[f.id] = f.name;
      }
    }

    if (trimmed && rawFiles.length > 0) {
      await resolveFolderParentNames(rawFiles);
    }

    const folders = rawFiles.map((f) => {
      const parents = Array.isArray(f.parents) ? f.parents : [];
      const firstParent = parents[0] || null;
      let parentName = null;
      if (firstParent && (firstParent in folderNameCache)) {
        parentName = folderNameCache[firstParent];
      } else if (!trimmed && (effectiveParentId in folderNameCache)) {
        parentName = folderNameCache[effectiveParentId];
      }
      return {
        id: f.id,
        name: f.name,
        parents,
        parentName,
        modifiedTime: f.modifiedTime || null
      };
    });

    if (!trimmed) {
      folders.sort((a, b) => (a.name || '').localeCompare(b.name || '', undefined, { numeric: true, sensitivity: 'base' }));
    }

    return {
      ok: true,
      folders,
      parentId: effectiveParentId,
      nextPageToken: data.nextPageToken || null
    };
  }

  async function listDriveFiles(folderId) {
    const targetFolderId = folderId || getSelectedDriveFolder().driveFolderId;
    if (!targetFolderId) {
      return { ok: false, reason: 'missing_folder', files: [], message: '선택된 Google Drive 폴더가 없습니다.' };
    }
    const escapedId = escapeDriveQuery(targetFolderId);
    const q = `'${escapedId}' in parents and (mimeType = 'application/json' or name contains '.json') and trashed = false`;
    const params = new URLSearchParams({
      q,
      fields: 'files(id,name,modifiedTime,size)',
      orderBy: 'name',
      pageSize: '100'
    });

    const res = await driveFetch(`${DRIVE_API_BASE}/files?${params.toString()}`);
    if (!res.ok) return { ...res, files: [] };
    const data = await res.response.json();
    const files = (Array.isArray(data.files) ? data.files : [])
      .filter((f) => typeof f.name === 'string' && f.name.toLowerCase().endsWith('.json'))
      .map((f) => ({
        id: f.id,
        name: f.name,
        modifiedTime: f.modifiedTime,
        size: Number(f.size || 0),
        sourceType: 'gdrive'
      }));
    return { ok: true, files };
  }

  async function getDriveFileMetadata(fileId) {
    const params = new URLSearchParams({ fields: 'id,name,modifiedTime,trashed' });
    const res = await driveFetch(`${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?${params.toString()}`);
    if (!res.ok) return res;
    const meta = await res.response.json();
    return { ok: true, meta };
  }

  async function loadDriveFile(fileId) {
    if (!fileId) {
      return { ok: false, reason: 'missing_file_id', message: '파일 ID가 없습니다.' };
    }
    const metaRes = await getDriveFileMetadata(fileId);
    if (!metaRes.ok) return metaRes;
    if (metaRes.meta.trashed) {
      return { ok: false, reason: 'trashed', message: '이 파일은 Google Drive 휴지통으로 이동되었습니다.' };
    }

    const mediaRes = await driveFetch(`${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?alt=media`);
    if (!mediaRes.ok) return mediaRes;
    const text = await mediaRes.response.text();

    setCurrentFileMeta({
      fileName: metaRes.meta.name,
      sourceType: 'gdrive',
      driveFileId: metaRes.meta.id,
      driveModifiedTime: metaRes.meta.modifiedTime,
      localFileHandle: null,
      isDirty: false,
      pendingSync: false
    });

    return {
      ok: true,
      fileId: metaRes.meta.id,
      name: metaRes.meta.name,
      modifiedTime: metaRes.meta.modifiedTime,
      text
    };
  }

  function buildMultipartBody(metadataObj, jsonString) {
    const boundary = `-------qs_boundary_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const body = [
      `--${boundary}`,
      'Content-Type: application/json; charset=UTF-8',
      '',
      JSON.stringify(metadataObj),
      `--${boundary}`,
      'Content-Type: application/json; charset=UTF-8',
      '',
      jsonString,
      `--${boundary}--`
    ].join('\r\n');
    return {
      contentType: `multipart/related; boundary=${boundary}`,
      body
    };
  }

  async function createDriveJsonFile(folderId, fileName, jsonString) {
    const targetFolderId = folderId || getSelectedDriveFolder().driveFolderId;
    if (!targetFolderId) {
      return { ok: false, reason: 'missing_folder', message: '저장할 Google Drive 폴더를 먼저 선택해 주세요.' };
    }
    const finalName = ensureJsonExtension(fileName);
    const metadata = {
      name: finalName,
      parents: [targetFolderId],
      mimeType: 'application/json'
    };
    const { contentType, body } = buildMultipartBody(metadata, jsonString);
    const res = await driveFetch(`${DRIVE_UPLOAD_BASE}/files?uploadType=multipart&fields=id,name,modifiedTime`, {
      method: 'POST',
      headers: { 'Content-Type': contentType },
      body
    });
    if (!res.ok) return res;
    const file = await res.response.json();

    setCurrentFileMeta({
      fileName: file.name,
      sourceType: 'gdrive',
      driveFileId: file.id,
      driveModifiedTime: file.modifiedTime,
      isDirty: false,
      pendingSync: false
    });
    await flushAutosave({
      fileName: file.name,
      sourceType: 'gdrive',
      driveFileId: file.id,
      driveModifiedTime: file.modifiedTime,
      isDirty: false,
      pendingSync: false,
      projectJson: jsonString
    });
    return { ok: true, action: 'created', file };
  }

  async function patchDriveJsonFile(fileId, fileName, jsonString) {
    const metadata = {};
    if (fileName) metadata.name = ensureJsonExtension(fileName);
    const { contentType, body } = buildMultipartBody(metadata, jsonString);
    const res = await driveFetch(
      `${DRIVE_UPLOAD_BASE}/files/${encodeURIComponent(fileId)}?uploadType=multipart&fields=id,name,modifiedTime`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': contentType },
        body
      }
    );
    if (!res.ok) return res;
    const file = await res.response.json();

    setCurrentFileMeta({
      fileName: file.name,
      sourceType: 'gdrive',
      driveFileId: file.id,
      driveModifiedTime: file.modifiedTime,
      isDirty: false,
      pendingSync: false
    });
    await flushAutosave({
      fileName: file.name,
      sourceType: 'gdrive',
      driveFileId: file.id,
      driveModifiedTime: file.modifiedTime,
      isDirty: false,
      pendingSync: false,
      projectJson: jsonString
    });
    return { ok: true, action: 'updated', file };
  }

  async function checkDriveConflict(fileId, expectedModifiedTime) {
    if (!fileId) return { ok: true, conflict: false };
    const metaRes = await getDriveFileMetadata(fileId);
    if (!metaRes.ok) return metaRes;

    const remote = metaRes.meta;
    const baseline = expectedModifiedTime !== undefined ? expectedModifiedTime : state.currentDriveModifiedTime;
    let conflict = false;

    if (remote.trashed) {
      conflict = true;
    } else if (baseline && remote.modifiedTime) {
      const remoteMs = Date.parse(remote.modifiedTime);
      const baseMs = Date.parse(baseline);
      if (!Number.isNaN(remoteMs) && !Number.isNaN(baseMs)) {
        conflict = remoteMs > baseMs;
      } else {
        conflict = remote.modifiedTime !== baseline;
      }
    }

    return {
      ok: true,
      conflict,
      remoteModifiedTime: remote.modifiedTime,
      trashed: Boolean(remote.trashed),
      name: remote.name
    };
  }

  async function saveDriveFile(options = {}) {
    const {
      fileId = null,
      folderId = null,
      fileName = state.currentFileName,
      jsonString,
      expectedModifiedTime = state.currentDriveModifiedTime,
      forceOverwrite = false,
      onConflict = null
    } = options;

    if (typeof jsonString !== 'string') {
      return { ok: false, reason: 'invalid_payload', message: '저장할 JSON 본문이 없습니다.' };
    }

    if (!isOnline() || !isGisAvailable()) {
      setPendingSync(true);
      await flushAutosave({ projectJson: jsonString, isDirty: true, pendingSync: true });
      return {
        ok: false,
        offlineFallback: true,
        reason: isOnline() ? 'gis_unavailable' : 'offline',
        message: '오프라인 상태이므로 로컬 드래프트에 자동 저장되었습니다. 온라인 연결 후 동기화하세요.'
      };
    }

    if (!fileId) {
      return createDriveJsonFile(folderId, fileName, jsonString);
    }

    if (!forceOverwrite) {
      const conflictRes = await checkDriveConflict(fileId, expectedModifiedTime);
      if (!conflictRes.ok) return conflictRes;

      if (conflictRes.conflict) {
        const handler = typeof onConflict === 'function' ? onConflict : callbacks.onConflict;
        if (typeof handler !== 'function') {
          return {
            ok: false,
            conflict: true,
            fileId,
            fileName: conflictRes.name || fileName,
            expectedModifiedTime,
            remoteModifiedTime: conflictRes.remoteModifiedTime,
            trashed: conflictRes.trashed
          };
        }

        const resolution = await handler({
          fileId,
          fileName: conflictRes.name || fileName,
          expectedModifiedTime,
          remoteModifiedTime: conflictRes.remoteModifiedTime,
          trashed: conflictRes.trashed
        });

        const action = (typeof resolution === 'string') ? resolution : (resolution && resolution.action);
        if (action === 'overwrite') {
          return patchDriveJsonFile(fileId, fileName, jsonString);
        }
        if (action === 'save_as_new') {
          const base = (fileName || 'Workspace').replace(/\.json$/i, '');
          const suggestedName = (resolution && resolution.newFileName) || `${base}_mobile_${formatTimestamp()}.json`;
          return createDriveJsonFile(folderId, suggestedName, jsonString);
        }
        if (action === 'load_latest') {
          const latest = await loadDriveFile(fileId);
          if (!latest.ok) return latest;
          return { ok: true, action: 'load_latest', file: latest };
        }
        return { ok: false, cancelled: true, conflict: true };
      }
    }

    return patchDriveJsonFile(fileId, fileName, jsonString);
  }

  async function renameDriveFile(fileId, newFileName) {
    if (!fileId) return { ok: false, reason: 'missing_file_id', message: '파일 ID가 없습니다.' };
    const finalName = ensureJsonExtension(newFileName);
    const res = await driveFetch(`${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?fields=id,name,modifiedTime`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json; charset=UTF-8' },
      body: JSON.stringify({ name: finalName })
    });
    if (!res.ok) return res;
    const file = await res.response.json();
    if (state.currentDriveFileId === fileId) {
      setCurrentFileMeta({ fileName: file.name, driveModifiedTime: file.modifiedTime });
    }
    return { ok: true, file };
  }

  async function trashDriveFile(fileId) {
    if (!fileId) return { ok: false, reason: 'missing_file_id', message: '파일 ID가 없습니다.' };
    const res = await driveFetch(`${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?fields=id,trashed`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json; charset=UTF-8' },
      body: JSON.stringify({ trashed: true })
    });
    if (!res.ok) return res;
    if (state.currentDriveFileId === fileId) {
      setCurrentFileMeta({
        fileName: null,
        driveFileId: null,
        driveModifiedTime: null,
        isDirty: true
      });
    }
    return { ok: true, fileId };
  }

  // --- Lifecycle Guards (visibilitychange, pagehide, beforeunload, online/offline) ---
  function bindLifecycleListeners() {
    if (lifecycleBound) return;
    lifecycleBound = true;

    if (global.document) {
      global.document.addEventListener('visibilitychange', () => {
        if (global.document.visibilityState === 'hidden' && (state.isDirty || autosaveTimer)) {
          flushAutosave().catch(() => {});
        }
      });
    }

    global.addEventListener('pagehide', () => {
      if (state.isDirty || autosaveTimer) {
        flushAutosave().catch(() => {});
      }
    });

    global.addEventListener('beforeunload', (e) => {
      if (state.isDirty) {
        flushAutosave().catch(() => {});
        e.preventDefault();
        e.returnValue = '';
      }
    });

    global.addEventListener('online', () => {
      emitStatus();
    });

    global.addEventListener('offline', () => {
      emitStatus();
    });

    global.addEventListener('load', () => {
      // Refresh GIS availability after async defer script completes
      emitStatus();
    });
  }

  function init(options = {}) {
    if (typeof options.getProjectJson === 'function') callbacks.getProjectJson = options.getProjectJson;
    if (typeof options.getCurrentMeta === 'function') callbacks.getCurrentMeta = options.getCurrentMeta;
    if (typeof options.onStatusChange === 'function') callbacks.onStatusChange = options.onStatusChange;
    if (typeof options.onConflict === 'function') callbacks.onConflict = options.onConflict;
    if (typeof options.onAuthRequired === 'function') callbacks.onAuthRequired = options.onAuthRequired;

    restoreSessionToken();
    bindLifecycleListeners();
    emitStatus();
    return getStatus();
  }

  restoreSessionToken();
  bindLifecycleListeners();

  global.QSStorage = {
    // Lifecycle & Status
    init,
    getStatus,
    subscribe,
    setActiveSource,
    setCurrentFileMeta,
    getCurrentFileMeta,
    setDirty,
    setPendingSync,
    hasPendingSync,

    // IndexedDB Autosave & Local Drafts
    scheduleAutosave,
    flushAutosave,
    getAutosaveDraft,
    hasRecoverableDraft,
    clearAutosaveDraft,
    saveLocalDraft,
    listLocalDrafts,
    loadLocalDraft,
    deleteLocalDraft,

    // Local Folder (File System Access API)
    isLocalFolderSupported,
    checkSavedLocalFolder,
    selectLocalFolder,
    restoreLocalFolderPermission,
    listLocalFolderFiles,
    loadLocalFolderFile,
    saveLocalFolderFile,
    renameLocalFolderFile,
    deleteLocalFolderFile,

    // Google Drive OAuth & REST v3
    getClientId,
    setClientId,
    getOriginGuidance,
    isOnline,
    isGisAvailable,
    isDriveAuthenticated,
    connectDrive,
    disconnectDrive,
    listDriveFolders,
    selectDriveFolder,
    clearDriveFolder,
    getSelectedDriveFolder,
    listDriveFiles,
    loadDriveFile,
    checkDriveConflict,
    saveDriveFile,
    renameDriveFile,
    trashDriveFile
  };
})(window);
