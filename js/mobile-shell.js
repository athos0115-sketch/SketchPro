/* ==========================================================================
   Quick Sketch & Markup Pro — Mobile & Fold UI Shell Controller
   Manages 3-Tier responsive shell, Dock drag-scroll, Bottom Sheet / Right Drawer,
   Mobile popovers/sheets, Ember dirty state, and Google Drive / Autosave UI hooks.
   ========================================================================== */

(function () {
  'use strict';

  const SWATCH_COLORS = ['#F2F3F5', '#E5484D', '#F06E35', '#F6C453', '#34D399', '#60A5FA', '#A78BFA'];
  const NUMBER_BADGES = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩'];
  const TOOL_LABELS = {
    free: '선분',
    rect: '사각형',
    circle: '원형',
    cloud: '구름마크',
    arrow: '화살표',
    darrow: '양방향',
    dim: '치수선',
    textbox: '텍스트상자',
    number: '순번',
    eraser: '지우개'
  };

  const UI_MODE_KEY = 'qs_ui_mode';
  const UI_MODE_ORDER = ['auto', 'mobile', 'desktop'];
  const UI_MODE_LABELS = {
    auto: '화면 UI: 자동',
    mobile: '화면 UI: 폴드·모바일',
    desktop: '화면 UI: 데스크톱'
  };

  let coverMemoState = 'collapsed'; // 'collapsed' | 'half' | 'full'
  let conflictResolver = null;
  let cachedDriveFolders = [];
  let pendingAutosaveDraft = null;
  let baseViewportHeight = window.visualViewport ? window.visualViewport.height : window.innerHeight;

  function $(id) {
    return document.getElementById(id);
  }

  function getUiMode() {
    try {
      const m = localStorage.getItem(UI_MODE_KEY);
      return UI_MODE_ORDER.includes(m) ? m : 'auto';
    } catch (_) {
      return 'auto';
    }
  }

  function isTouchFirstDevice() {
    return Boolean(
      (window.matchMedia && window.matchMedia('(hover: none) and (pointer: coarse)').matches) ||
      (navigator.maxTouchPoints > 0 && !(window.matchMedia && window.matchMedia('(pointer: fine)').matches))
    );
  }

  function getTier() {
    const mode = getUiMode();
    const w = window.innerWidth;
    if (mode === 'desktop') return 'desktop';
    if (mode === 'mobile') return w < 600 ? 'cover' : 'fold';
    if (w < 600) return 'cover';
    if (w < 1024) return 'fold';
    if (w <= 1366 && isTouchFirstDevice()) return 'fold';
    return 'desktop';
  }

  function isMobileViewport() {
    return getTier() !== 'desktop';
  }

  function updateUiModeButtons() {
    const label = UI_MODE_LABELS[getUiMode()] || UI_MODE_LABELS.auto;
    if ($('btnMobUiMode')) $('btnMobUiMode').textContent = label;
    if ($('btnDesktopUiMode')) $('btnDesktopUiMode').textContent = label;
  }

  function applyTierClasses() {
    const tier = getTier();
    const w = window.innerWidth;
    const cl = document.body.classList;
    cl.remove('tier-cover', 'tier-fold', 'tier-desktop', 'tier-mobile', 'fold-narrow');
    cl.add(`tier-${tier}`);
    if (tier !== 'desktop') cl.add('tier-mobile');
    if (tier === 'fold' && w < 720) cl.add('fold-narrow');
    updateUiModeButtons();
  }

  function setUiMode(mode) {
    const next = UI_MODE_ORDER.includes(mode) ? mode : 'auto';
    try { localStorage.setItem(UI_MODE_KEY, next); } catch (_) {}
    closeAllSheets();
    closeAllDrawers();
    applyTierClasses();
    syncState();
    window.dispatchEvent(new Event('resize'));
    if (typeof window.requestRender === 'function') window.requestRender();
    if (typeof window.showToast === 'function') window.showToast(UI_MODE_LABELS[next]);
  }

  function cycleUiMode() {
    const cur = getUiMode();
    const next = UI_MODE_ORDER[(UI_MODE_ORDER.indexOf(cur) + 1) % UI_MODE_ORDER.length];
    setUiMode(next);
  }

  /* ------------------------------------------------------------------------
     1. Left Slide Project Drawer & Right Collapsible Memo Drawer / Bottom Sheet
     ------------------------------------------------------------------------ */
  function updateDrawerBackdrop() {
    const backdrop = $('mobileDrawerBackdrop');
    if (!backdrop) return;
    const sidebarOpen = $('projectSidebar')?.classList.contains('mobile-open');
    const foldNarrowMemoOpen = getTier() === 'fold' && window.innerWidth < 720 && document.body.classList.contains('fold-memo-open');
    backdrop.classList.toggle('open', Boolean(sidebarOpen || foldNarrowMemoOpen));
  }

  function toggleProjectDrawer(force) {
    const sidebar = $('projectSidebar');
    if (!sidebar) return;
    const open = typeof force === 'boolean' ? force : !sidebar.classList.contains('mobile-open');
    sidebar.classList.toggle('mobile-open', open);
    updateDrawerBackdrop();
  }

  function closeAllDrawers() {
    $('projectSidebar')?.classList.remove('mobile-open');
    if (getTier() === 'fold' && window.innerWidth < 720) {
      document.body.classList.remove('fold-memo-open');
    }
    updateDrawerBackdrop();
  }

  function setCoverMemoState(state) {
    coverMemoState = state;
    document.body.classList.remove('memo-sheet-half', 'memo-sheet-full');
    if (state === 'half') document.body.classList.add('memo-sheet-half');
    if (state === 'full') document.body.classList.add('memo-sheet-full');
    const iconBtn = $('btnMemoSnapCycle');
    if (iconBtn) {
      iconBtn.style.transform = state === 'full' ? 'rotate(180deg)' : 'rotate(0deg)';
    }
    if (typeof window.requestRender === 'function') window.requestRender();
  }

  function cycleCoverMemoSnap(ev) {
    if (ev) ev.stopPropagation();
    if (coverMemoState === 'collapsed') setCoverMemoState('half');
    else if (coverMemoState === 'half') setCoverMemoState('full');
    else setCoverMemoState('collapsed');
  }

  function toggleFoldMemo(force) {
    const open = typeof force === 'boolean' ? force : !document.body.classList.contains('fold-memo-open');
    document.body.classList.toggle('fold-memo-open', open);
    updateDrawerBackdrop();
    setTimeout(() => {
      window.dispatchEvent(new Event('resize'));
      if (typeof window.requestRender === 'function') window.requestRender();
    }, 30);
  }

  function isMemoVisible() {
    const tier = getTier();
    if (tier === 'desktop') return true;
    if (tier === 'fold') return document.body.classList.contains('fold-memo-open');
    return coverMemoState !== 'collapsed';
  }

  function initCoverSheetDrag() {
    const handle = $('memoSheetHandle');
    const memoPane = $('memoPane');
    if (!handle || !memoPane) return;

    let dragging = false;
    let startY = 0;

    handle.addEventListener('pointerdown', (e) => {
      if (getTier() !== 'cover' || e.target.closest('button')) return;
      dragging = true;
      startY = e.clientY;
      memoPane.classList.add('dragging');
      try { handle.setPointerCapture(e.pointerId); } catch (_) {}
    });

    handle.addEventListener('pointerup', (e) => {
      if (!dragging) return;
      dragging = false;
      memoPane.classList.remove('dragging');
      const dy = e.clientY - startY;
      if (dy < -36) {
        setCoverMemoState(coverMemoState === 'collapsed' ? 'half' : 'full');
      } else if (dy > 36) {
        setCoverMemoState(coverMemoState === 'full' ? 'half' : 'collapsed');
      } else {
        cycleCoverMemoSnap();
      }
    });

    handle.addEventListener('pointercancel', () => {
      dragging = false;
      memoPane.classList.remove('dragging');
    });
  }

  /* ------------------------------------------------------------------------
     2. Floating Tool Dock Horizontal Drag-to-Scroll (>5px Threshold)
     ------------------------------------------------------------------------ */
  function updateDockFades() {
    const dockWrap = $('mobileToolDock');
    const dockScroll = $('dockScroll');
    if (!dockWrap || !dockScroll) return;
    const maxScroll = dockScroll.scrollWidth - dockScroll.clientWidth;
    dockWrap.classList.toggle('can-left', dockScroll.scrollLeft > 4);
    dockWrap.classList.toggle('can-right', maxScroll > 4 && dockScroll.scrollLeft < maxScroll - 4);
  }

  function initDockDragScroll() {
    const dockScroll = $('dockScroll');
    if (!dockScroll) return;

    let isDown = false;
    let startX = 0;
    let startScroll = 0;
    let suppressNextClick = false;
    let activePid = null;

    dockScroll.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      isDown = true;
      suppressNextClick = false;
      activePid = e.pointerId;
      startX = e.clientX;
      startScroll = dockScroll.scrollLeft;
    });

    window.addEventListener('pointermove', (e) => {
      if (!isDown || e.pointerId !== activePid) return;
      const dx = e.clientX - startX;
      if (!suppressNextClick && Math.abs(dx) > 5) {
        suppressNextClick = true;
        dockScroll.classList.add('dragging');
      }
      if (suppressNextClick) {
        dockScroll.scrollLeft = startScroll - dx;
        updateDockFades();
      }
    });

    const endDrag = (e) => {
      if (!isDown || (e.pointerId !== undefined && e.pointerId !== activePid)) return;
      isDown = false;
      activePid = null;
      dockScroll.classList.remove('dragging');
      setTimeout(() => { suppressNextClick = false; }, 0);
    };

    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);

    dockScroll.addEventListener('click', (e) => {
      if (suppressNextClick) {
        e.preventDefault();
        e.stopPropagation();
        suppressNextClick = false;
      }
    }, true);

    dockScroll.addEventListener('scroll', updateDockFades, { passive: true });
  }

  /* ------------------------------------------------------------------------
     3. Mobile Sheets & Bidirectional Control Sync
     ------------------------------------------------------------------------ */
  function openSheet(sheetId) {
    const target = $(sheetId);
    if (!target) return;
    const willOpen = !target.classList.contains('open');
    closeAllSheets();
    if (willOpen) {
      syncState();
      target.classList.add('open');
      $('mobileSheetBackdrop')?.classList.add('open');
    }
  }

  function closeAllSheets() {
    document.querySelectorAll('.mobile-sheet').forEach(el => el.classList.remove('open'));
    $('mobileSheetBackdrop')?.classList.remove('open');
    setClearConfirm(false);
  }

  function pickDrawTool(tool) {
    if (typeof window.switchMainMode === 'function') window.switchMainMode('draw');
    if (typeof window.setDrawMode === 'function') window.setDrawMode(tool);
    closeAllSheets();
    syncState();
  }

  function setPenWidth(val) {
    const slider = $('penWidthSlider');
    if (slider) {
      slider.value = val;
      slider.dispatchEvent(new Event('input', { bubbles: true }));
    }
    syncState();
  }

  function setFillOpacity(val) {
    const slider = $('fillOpacitySlider');
    if (slider) {
      slider.value = val;
      slider.dispatchEvent(new Event('input', { bubbles: true }));
    }
    syncState();
  }

  function applyMobileCanvasSize() {
    const cw = $('canvasWidthInput');
    const ch = $('canvasHeightInput');
    if (cw && $('mobCanvasW')) cw.value = $('mobCanvasW').value;
    if (ch && $('mobCanvasH')) ch.value = $('mobCanvasH').value;
    if (typeof window.applyCanvasSize === 'function') window.applyCanvasSize();
    closeAllSheets();
  }

  function setGridSize(val) {
    const g = $('gridSizeInput');
    if (g) {
      g.value = val;
      g.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }

  function setSnapSize(val) {
    const s = $('snapSizeInput');
    if (s) {
      s.value = val;
      s.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }

  function toggleCheckbox(checkboxId, toggleId, shouldRender) {
    const chk = $(checkboxId);
    if (!chk) return;
    chk.checked = !chk.checked;
    chk.dispatchEvent(new Event('change', { bubbles: true }));
    $(toggleId)?.classList.toggle('on', chk.checked);
    if (shouldRender && typeof window.requestRender === 'function') window.requestRender();
  }

  function toggleTextboxFlag(checkboxId, toggleId) {
    const chk = $(checkboxId);
    if (!chk) return;
    chk.checked = !chk.checked;
    if (typeof window.onTextboxConfigChange === 'function') window.onTextboxConfigChange();
    $(toggleId)?.classList.toggle('on', chk.checked);
  }

  function syncTextboxFromMobile() {
    const tb = $('tbFontSizeInput');
    if (tb && $('mobTbFontSize')) {
      tb.value = $('mobTbFontSize').value;
      if (typeof window.onTextboxConfigChange === 'function') window.onTextboxConfigChange();
    }
  }

  function applyMobileObjSize(axis) {
    const src = axis === 'w' ? $('mobSelW') : $('mobSelH');
    const dst = axis === 'w' ? $('selWidthInput') : $('selHeightInput');
    if (src && dst) {
      dst.value = src.value;
      if (typeof window.applyDirectSizeInput === 'function') window.applyDirectSizeInput(axis);
    }
  }

  function applyMobileObjScale() {
    const src = $('mobSelScale');
    const dst = $('selScaleInput');
    if (src && dst) {
      dst.value = src.value;
      if (typeof window.applyDirectScalePercent === 'function') window.applyDirectScalePercent();
    }
  }

  function setClearConfirm(confirming) {
    if ($('mobClearStep1')) $('mobClearStep1').style.display = confirming ? 'none' : 'block';
    if ($('mobClearStep2')) $('mobClearStep2').style.display = confirming ? 'flex' : 'none';
  }

  function buildMobilePickers() {
    const numGrid = $('mobileNumGrid');
    if (numGrid && !numGrid.children.length) {
      NUMBER_BADGES.forEach(num => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'tool-btn';
        btn.textContent = num;
        btn.onclick = () => {
          const sel = $('numberSelect');
          if (sel) {
            sel.value = num;
            if (typeof window.onCanvasNumberSelectChange === 'function') window.onCanvasNumberSelectChange(num);
          }
          pickDrawTool('number');
        };
        numGrid.appendChild(btn);
      });
    }

    const buildSwatches = (containerId, pickerId) => {
      const box = $(containerId);
      if (!box || box.children.length) return;
      SWATCH_COLORS.forEach(hex => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'mobile-swatch-btn';
        btn.dataset.hex = hex.toLowerCase();
        const dot = document.createElement('span');
        dot.className = 'mobile-swatch-dot';
        dot.style.background = hex;
        btn.appendChild(dot);
        btn.onclick = () => {
          const picker = $(pickerId);
          if (picker) {
            picker.value = hex;
            picker.dispatchEvent(new Event('input', { bubbles: true }));
            picker.dispatchEvent(new Event('change', { bubbles: true }));
          }
          syncState();
        };
        box.appendChild(btn);
      });
    };

    buildSwatches('mobPenSwatchGrid', 'penColorPicker');
    buildSwatches('mobFillSwatchGrid', 'fillColorPicker');
  }

  function syncState() {
    const isSelect = $('btnTabSelect')?.classList.contains('active');
    $('btnMobTabDraw')?.classList.toggle('active', !isSelect);
    $('btnMobTabSelect')?.classList.toggle('active', Boolean(isSelect));
    if ($('mobDockDrawGroup')) $('mobDockDrawGroup').style.display = isSelect ? 'none' : 'inline-flex';
    if ($('mobDockSelectGroup')) $('mobDockSelectGroup').style.display = isSelect ? 'inline-flex' : 'none';

    let activeTool = 'free';
    if ($('btnModeEraser')?.classList.contains('active')) activeTool = 'eraser';
    else if ($('btnModeTextbox')?.classList.contains('active')) activeTool = 'textbox';
    else if ($('btnModeNumber')?.classList.contains('active')) activeTool = 'number';
    else if ($('btnGroupShape')?.classList.contains('active')) {
      if ($('ddItemCircle')?.classList.contains('active')) activeTool = 'circle';
      else if ($('ddItemCloud')?.classList.contains('active')) activeTool = 'cloud';
      else activeTool = 'rect';
    } else if ($('btnGroupAnnot')?.classList.contains('active')) {
      if ($('ddItemDarrow')?.classList.contains('active')) activeTool = 'darrow';
      else if ($('ddItemDim')?.classList.contains('active')) activeTool = 'dim';
      else activeTool = 'arrow';
    }

    if ($('lblMobActiveDrawTool')) {
      $('lblMobActiveDrawTool').textContent = TOOL_LABELS[activeTool] || '선분';
    }
    $('btnMobEraser')?.classList.toggle('active', activeTool === 'eraser');
    $('btnMobFree')?.classList.toggle('active', activeTool === 'free');
    $('btnMobTextbox')?.classList.toggle('active', activeTool === 'textbox');
    $('btnMobShape')?.classList.toggle('active', ['rect', 'circle', 'cloud'].includes(activeTool));
    $('btnMobAnnot')?.classList.toggle('active', ['arrow', 'darrow', 'dim'].includes(activeTool));
    $('btnMobNumber')?.classList.toggle('active', activeTool === 'number');

    document.querySelectorAll('#mobileToolPickerSheet [data-mob-tool]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.mobTool === activeTool);
    });

    const penHex = ($('penColorPicker')?.value || '#f2f3f5').toLowerCase();
    const fillHex = ($('fillColorPicker')?.value || '#60a5fa').toLowerCase();
    if ($('mobPenSwatch')) $('mobPenSwatch').style.background = penHex;
    document.querySelectorAll('#mobPenSwatchGrid .mobile-swatch-btn').forEach(b => {
      b.classList.toggle('selected', b.dataset.hex === penHex);
    });
    document.querySelectorAll('#mobFillSwatchGrid .mobile-swatch-btn').forEach(b => {
      b.classList.toggle('selected', b.dataset.hex === fillHex);
    });

    const pw = $('penWidthSlider')?.value || '3';
    if ($('mobWidthBadge')) $('mobWidthBadge').textContent = `${pw}px`;
    if ($('mobPenWidthSlider')) $('mobPenWidthSlider').value = pw;
    if ($('mobPenWidthReadout')) $('mobPenWidthReadout').textContent = `${pw}px`;

    const fo = $('fillOpacitySlider')?.value || '30';
    if ($('mobFillOpacitySlider')) $('mobFillOpacitySlider').value = fo;
    if ($('mobFillOpacityReadout')) $('mobFillOpacityReadout').textContent = `${fo}%`;

    if ($('mobCanvasW') && $('canvasWidthInput')) $('mobCanvasW').value = $('canvasWidthInput').value;
    if ($('mobCanvasH') && $('canvasHeightInput')) $('mobCanvasH').value = $('canvasHeightInput').value;
    if ($('mobGridSize') && $('gridSizeInput')) $('mobGridSize').value = $('gridSizeInput').value;
    if ($('mobSnapSize') && $('snapSizeInput')) $('mobSnapSize').value = $('snapSizeInput').value;

    $('mobTglShowGrid')?.classList.toggle('on', Boolean($('chkShowGrid')?.checked));
    $('mobTglGridSnap')?.classList.toggle('on', Boolean($('chkGridSnap')?.checked));
    $('mobTglSelImg')?.classList.toggle('on', Boolean($('chkSelectImage')?.checked));
    $('mobTglSelDraw')?.classList.toggle('on', Boolean($('chkSelectDraw')?.checked));

    if ($('mobSelW') && $('selWidthInput')) $('mobSelW').value = $('selWidthInput').value;
    if ($('mobSelH') && $('selHeightInput')) $('mobSelH').value = $('selHeightInput').value;
    if ($('mobSelScale') && $('selScaleInput')) $('mobSelScale').value = $('selScaleInput').value;

    if ($('mobTbFontSize') && $('tbFontSizeInput')) $('mobTbFontSize').value = $('tbFontSizeInput').value;
    $('mobTglTbBorder')?.classList.toggle('on', Boolean($('chkTbBorder')?.checked));
    $('mobTglTbLeader')?.classList.toggle('on', Boolean($('chkTbLeader')?.checked));

    updateMemoLineCount();
    requestAnimationFrame(updateDockFades);
  }

  function updateMemoLineCount() {
    const memo = $('memoText');
    const out = $('memoLineCount');
    if (!memo || !out) return;
    const lines = (memo.innerText || '').trim().split(/\n+/).filter(Boolean).length;
    out.textContent = `${lines}줄`;
  }

  function setDirtyIndicatorState(state, labelText) {
    const ind = $('dirtyIndicator');
    const dot = $('dirtyEmberDot');
    const txt = $('dirtyIndicatorText');
    if (!ind || !dot) return;
    ind.classList.remove('saved', 'unsaved', 'syncing', 'error');
    dot.classList.remove('unsaved', 'syncing', 'error');
    ind.classList.add(state);
    if (state !== 'saved') dot.classList.add(state);
    if (txt && labelText) txt.textContent = labelText;
  }

  /* ------------------------------------------------------------------------
     4. Virtual Keyboard & Memo Focus Dock Auto-Hide
     ------------------------------------------------------------------------ */
  function initKeyboardAndMemoWatchers() {
    const memo = $('memoText');
    if (memo) {
      memo.addEventListener('focus', () => {
        if (isMobileViewport()) document.body.classList.add('dock-hidden');
        if (getTier() === 'cover' && coverMemoState === 'collapsed') {
          setCoverMemoState('half');
        }
      });
      memo.addEventListener('blur', () => {
        document.body.classList.remove('dock-hidden');
      });
      memo.addEventListener('input', updateMemoLineCount);
    }

    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', () => {
        if (!isMobileViewport()) {
          document.body.classList.remove('dock-hidden');
          return;
        }
        const diff = baseViewportHeight - window.visualViewport.height;
        if (diff > 130) {
          document.body.classList.add('dock-hidden');
        } else {
          baseViewportHeight = Math.max(baseViewportHeight, window.visualViewport.height);
          if (document.activeElement !== $('memoText')) {
            document.body.classList.remove('dock-hidden');
          }
        }
      });
    }
  }

  /* ------------------------------------------------------------------------
     5. Calculator Mobile History Tab Toggle
     ------------------------------------------------------------------------ */
  function toggleCalcMobileHistory() {
    const win = $('calcFloatingWin');
    const btn = $('btnCalcMobileTab');
    if (!win) return;
    const showHist = win.classList.toggle('mobile-show-history');
    if (btn) btn.textContent = showHist ? '키패드' : '이력';
  }

  /* ------------------------------------------------------------------------
     6. Feature Detection (Graceful Hide on Unsupported Mobile APIs)
     ------------------------------------------------------------------------ */
  function applyCapabilityVisibility() {
    const hasDirPicker = typeof window.showDirectoryPicker === 'function';
    const hasDisplayMedia = Boolean(navigator.mediaDevices && typeof navigator.mediaDevices.getDisplayMedia === 'function');
    if (!hasDirPicker) {
      if ($('btnSelectFolder')) $('btnSelectFolder').style.display = 'none';
      if ($('btnRestoreFolder')) $('btnRestoreFolder').style.display = 'none';
    }
    if (!hasDisplayMedia) {
      if ($('btnScreenCapture')) $('btnScreenCapture').style.display = 'none';
    }
  }

  /* ------------------------------------------------------------------------
     7. Google Drive & Local Draft UI Bindings (QSStorage Contract)
     ------------------------------------------------------------------------ */
  function updateStorageStatusUI(status) {
    if (!status) return;
    const badge = $('gdriveStatusBadge');
    const text = $('gdriveStatusText');
    const dot = $('gdriveStatusDot');
    const btnConn = $('btnGdriveConnect');
    const btnDisc = $('btnGdriveDisconnect');
    const btnSync = $('btnSyncPendingDrive');
    const folderBadge = $('folderNameBadge');
    const clientInput = $('gdriveClientIdInput');

    if (clientInput && document.activeElement !== clientInput && window.QSStorage?.getClientId) {
      const savedId = window.QSStorage.getClientId();
      if (savedId && !clientInput.value) clientInput.value = savedId;
    }

    if (badge && text && dot) {
      badge.classList.remove('connected', 'offline');
      if (!status.online) {
        badge.classList.add('offline');
        text.textContent = '오프라인 · 로컬 드래프트';
      } else if (status.mode === 'gdrive' && status.isAuthenticated) {
        badge.classList.add('connected');
        text.textContent = 'Google Drive 연결됨';
      } else if (status.mode === 'local_folder' && status.localFolderName) {
        badge.classList.add('connected');
        text.textContent = '로컬 폴더 연결됨';
      } else {
        text.textContent = '로컬 드래프트';
      }
    }

    if (btnConn) btnConn.style.display = status.isAuthenticated ? 'none' : 'inline-flex';
    if (btnDisc) btnDisc.style.display = status.isAuthenticated ? 'inline-flex' : 'none';
    if (btnSync) btnSync.style.display = status.pendingSync && status.online && status.isAuthenticated ? 'inline-flex' : 'none';

    if (folderBadge) {
      if (status.driveFolderName) folderBadge.textContent = status.driveFolderName;
      else if (status.localFolderName) folderBadge.textContent = status.localFolderName;
    }
  }

  function saveGdriveClientId() {
    const input = $('gdriveClientIdInput');
    if (!input || !window.QSStorage) return;
    const res = window.QSStorage.setClientId(input.value.trim());
    if (typeof window.showToast === 'function') {
      window.showToast(res.ok ? 'Google Client ID가 저장되었습니다' : (res.message || res.reason || 'Client ID 형식을 확인하세요'));
    }
  }

  async function connectGoogleDrive() {
    if (!window.QSStorage) return;
    const res = await window.QSStorage.connectDrive({ prompt: 'consent' });
    if (!res?.ok) {
      if (typeof window.showToast === 'function') {
        window.showToast(res?.message || res?.reason || 'Google Drive 연결을 완료하지 못했습니다');
      }
      return;
    }
    if (typeof window.refreshFolderFiles === 'function') window.refreshFolderFiles();
  }

  async function disconnectGoogleDrive() {
    if (!window.QSStorage) return;
    await window.QSStorage.disconnectDrive({ revoke: false });
    if (typeof window.refreshFolderFiles === 'function') window.refreshFolderFiles();
  }

  async function openDriveFolderPicker() {
    if (!window.QSStorage) return;
    const modal = $('driveFolderModal');
    const listEl = $('driveFolderList');
    if (!modal || !listEl) return;

    modal.classList.add('open');
    listEl.textContent = 'Google Drive 폴더를 불러오는 중...';

    const res = await window.QSStorage.listDriveFolders();
    if (!res?.ok) {
      listEl.textContent = res?.message || res?.reason || 'Drive 연결 후 폴더를 선택할 수 있습니다.';
      return;
    }
    cachedDriveFolders = res.folders || [];
    renderDriveFolderList(cachedDriveFolders);
  }

  function renderDriveFolderList(folders) {
    const listEl = $('driveFolderList');
    if (!listEl) return;
    listEl.innerHTML = '';
    if (!folders.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-folder-msg';
      empty.textContent = '표시할 Google Drive 폴더가 없습니다.';
      listEl.appendChild(empty);
      return;
    }
    folders.forEach(folder => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'file-item';
      const info = document.createElement('div');
      info.className = 'file-item-info';
      const nameSpan = document.createElement('span');
      nameSpan.className = 'file-item-name';
      nameSpan.textContent = folder.name;
      info.appendChild(nameSpan);
      btn.appendChild(info);
      btn.onclick = async () => {
        await window.QSStorage.selectDriveFolder(folder.id, folder.name);
        window.QSStorage.setActiveSource('gdrive');
        closeDriveFolderModal();
        if (typeof window.refreshFolderFiles === 'function') window.refreshFolderFiles();
      };
      listEl.appendChild(btn);
    });
  }

  function filterDriveFolders() {
    const q = ($('driveFolderSearchInput')?.value || '').trim().toLowerCase();
    renderDriveFolderList(cachedDriveFolders.filter(f => (f.name || '').toLowerCase().includes(q)));
  }

  function closeDriveFolderModal() {
    $('driveFolderModal')?.classList.remove('open');
  }

  function openDriveConflictModal(info) {
    const modal = $('driveConflictModal');
    if (!modal) return Promise.resolve('cancel');
    const desc = $('driveConflictDesc');
    const input = $('conflictSaveAsInput');
    if (desc) {
      desc.textContent = `${info.fileName || '파일'}이(가) 다른 기기에서 수정되었습니다. (원격: ${info.remoteModifiedTime || '-'})`;
    }
    if (input) {
      const base = (info.fileName || 'sketch.json').replace(/\.json$/i, '');
      input.value = `${base}_mobile.json`;
    }
    modal.classList.add('open');
    return new Promise(resolve => {
      conflictResolver = resolve;
    });
  }

  function resolveDriveConflict(action) {
    $('driveConflictModal')?.classList.remove('open');
    if (!conflictResolver) return;
    const resolve = conflictResolver;
    conflictResolver = null;
    if (action === 'save_as_new') {
      const newFileName = ($('conflictSaveAsInput')?.value || '').trim() || 'sketch_mobile.json';
      resolve({ action: 'save_as_new', newFileName });
    } else {
      resolve(action);
    }
  }

  function showDraftRecoveryBanner(draft) {
    pendingAutosaveDraft = draft;
    const banner = $('draftRecoveryBanner');
    const text = $('draftRecoveryText');
    if (!banner) return;
    if (text && draft?.fileName) {
      text.textContent = `미저장 임시 작업("${draft.fileName}")이 남아 있습니다.`;
    }
    banner.classList.add('open');
  }

  function hideDraftRecoveryBanner() {
    pendingAutosaveDraft = null;
    $('draftRecoveryBanner')?.classList.remove('open');
  }

  async function recoverAutosaveDraft() {
    const draft = pendingAutosaveDraft || (await window.QSStorage?.getAutosaveDraft?.());
    if (draft?.projectJson && typeof window.applyLoadedProjectData === 'function') {
      try {
        await window.applyLoadedProjectData(draft.projectJson);
        if (draft.fileName && $('activeFileNameText')) $('activeFileNameText').textContent = draft.fileName;
        if (window.QSStorage?.setCurrentFileMeta) {
          window.QSStorage.setCurrentFileMeta({
            fileName: draft.fileName || '새 작업',
            sourceType: draft.sourceType || 'local_draft',
            driveFileId: draft.driveFileId || null,
            driveModifiedTime: draft.driveModifiedTime || null,
            isDirty: Boolean(draft.isDirty)
          });
        }
        hideDraftRecoveryBanner();
        syncState();
        if (typeof window.showToast === 'function') {
          window.showToast('임시 작업을 복구했습니다');
        }
      } catch (err) {
        if (typeof window.showToast === 'function') {
          window.showToast('임시 작업 복구 중 오류가 발생했습니다');
        }
      }
      return;
    }
    hideDraftRecoveryBanner();
  }

  async function discardAutosaveDraft() {
    await window.QSStorage?.clearAutosaveDraft?.();
    hideDraftRecoveryBanner();
  }

  async function refreshActiveSourceFiles() {
    if (typeof window.refreshFolderFiles === 'function') {
      await window.refreshFolderFiles();
    }
  }

  async function syncPendingToDrive() {
    if (typeof window.syncPendingDraftToDrive === 'function') {
      await window.syncPendingDraftToDrive();
    } else if (typeof window.showToast === 'function') {
      window.showToast('저장 버튼으로 Google Drive에 동기화할 수 있습니다.');
    }
  }

  /* ------------------------------------------------------------------------
     8. Initialization
     ------------------------------------------------------------------------ */
  function init() {
    applyTierClasses();
    buildMobilePickers();
    initCoverSheetDrag();
    initDockDragScroll();
    initKeyboardAndMemoWatchers();
    applyCapabilityVisibility();
    syncState();

    window.addEventListener('resize', () => {
      applyTierClasses();
      updateDockFades();
      updateDrawerBackdrop();
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeAllSheets();
        closeAllDrawers();
      }
    });

    window.addEventListener('qs:storage-status', (e) => updateStorageStatusUI(e.detail));
    if (window.QSStorage?.subscribe) {
      window.QSStorage.subscribe(updateStorageStatusUI);
    }
  }

  window.QSMobileShell = {
    init,
    getTier,
    getUiMode,
    setUiMode,
    cycleUiMode,
    applyTierClasses,
    isMobileViewport,
    toggleProjectDrawer,
    closeAllDrawers,
    setCoverMemoState,
    cycleCoverMemoSnap,
    toggleFoldMemo,
    isMemoVisible,
    openSheet,
    closeAllSheets,
    pickDrawTool,
    setPenWidth,
    setFillOpacity,
    applyMobileCanvasSize,
    setGridSize,
    setSnapSize,
    toggleCheckbox,
    toggleTextboxFlag,
    syncTextboxFromMobile,
    applyMobileObjSize,
    applyMobileObjScale,
    setClearConfirm,
    syncState,
    updateDockFades,
    updateMemoLineCount,
    setDirtyIndicatorState,
    toggleCalcMobileHistory,
    saveGdriveClientId,
    connectGoogleDrive,
    disconnectGoogleDrive,
    openDriveFolderPicker,
    filterDriveFolders,
    closeDriveFolderModal,
    openDriveConflictModal,
    resolveDriveConflict,
    showDraftRecoveryBanner,
    hideDraftRecoveryBanner,
    recoverAutosaveDraft,
    discardAutosaveDraft,
    refreshActiveSourceFiles,
    syncPendingToDrive
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
