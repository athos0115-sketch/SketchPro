/* ==========================================================================
   Quick Sketch & Markup Pro — Mobile & Fold UI Shell Controller
   Manages 3-Tier responsive shell, Dock drag-scroll, Bottom Sheet / Right Drawer,
   Mobile popovers/sheets, Ember dirty state, and Google Drive / Autosave UI hooks.
   ========================================================================== */

(function () {
  'use strict';

  const SWATCH_COLORS = ['#F2F3F5', '#E5484D', '#F06E35', '#F6C453', '#34D399', '#60A5FA', '#A78BFA'];
  const NUMBER_BADGES = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩'];
  const DEFAULT_SHELL_LANG = 'ko';

  const SHELL_I18N = {
    ko: {
      btnMobileOpenProjectTitle: '프로젝트 목록',
      btnMobileUndoTitle: '실행 취소',
      lblSplitDirection: '분할 방향',
      btnOrientationLong: '좌우/상하 전환',
      lblSplitRatio: '분할 비율 (캔버스 : 메모)',
      lblInterfaceMode: '화면 UI 모드',
      btnSwitchToMobileUi: '모바일 UI',
      btnSwitchToMobileUiTitle: '모바일/폴드 UI로 전환',
      btnLangToggleTitle: '한국어 / 日本語',
      btnThemeToggleTitle: '테마 전환',
      btnHelpModalTitle: '도움말',
      btnMobileMoreTitle: '더보기',
      draftRecoveryDefault: '저장되지 않은 로컬 임시 작업이 있습니다.',
      btnRecoverDraft: '복구하기',
      btnDiscardDraft: '무시',
      statusLocalDraft: '로컬 드래프트',
      statusLocalFolder: '로컬 폴더 연결됨',
      statusOfflineDraft: '오프라인 · 로컬 드래프트',
      statusDriveConnected: 'Google Drive 연결됨',
      statusLocalFolderAuth: '로컬 폴더 (Drive 인증됨)',
      btnGdriveConnect: 'Drive 연결',
      btnGdriveDisconnect: '연결 해제',
      btnSelectGdriveFolder: 'Drive 폴더 선택',
      btnToggleDriveClientId: 'ID 설정',
      btnSyncPendingDrive: '동기화',
      gdriveClientIdPlaceholder: 'Google OAuth Client ID 입력...',
      btnSaveGdriveClientId: '저장',
      btnOpenJson: 'JSON 열기',
      btnRestoreFolderDefault: '이전 폴더 재연결',
      folderUnset: '미지정',
      searchPlaceholder: '파일명 검색...',
      modeFreeTitle: 'Shift=직선',
      titlePenColor: '선 색상',
      titleFillColor: '채우기 색상',
      canvasTextPlaceholder: '텍스트 입력...',
      mobTabDrawTitle: '그리기 모드',
      mobTabDraw: '그리기',
      mobTabSelectTitle: '선택/이동 모드',
      mobTabSelect: '선택',
      modeFree: '선분',
      mobTextbox: '텍스트',
      mobSelectOpts: '옵션/크기',
      mobLayerMgr: '레이어',
      titleMobStyle: '스타일 설정',
      btnInsertImage: '이미지 삽입',
      modeEraser: '지우개',
      titleOpenMemo: '메모 패드 열기',
      memoPadTitle: '메모 패드',
      titleMemoSnapCycle: '시트 크기 전환',
      titleCloseMemo: '메모 닫기',
      btnMemoTypography: '서식 ▾',
      btnMemoTypographyTitle: '글자 서식 설정',
      lblTypographyConfig: '제목/본문 크기 & 굵기',
      btnMemoAlign: '정렬 ▾',
      titleHighlightColor: '형광펜 색상',
      titleTextColor: '글자 색상',
      sheetShapeTitle: '도형 도구',
      modeRect: '사각형',
      modeCircle: '원형',
      mobCloud: '구름마크',
      sheetAnnotTitle: '주석 도구',
      modeArrow: '화살표',
      mobDarrow: '양방향',
      modeDim: '치수선',
      sheetNumberTitle: '순번 선택',
      sheetStyleTitle: '스타일 및 텍스트상자',
      lblStrokeColor: '선 색상',
      btnDetailPalette: '상세 팔레트',
      lblStrokeWidth: '선 굵기',
      lblFillColor: '채우기 색상',
      lblOpacity: '불투명도',
      lblTbSizePx: '텍스트상자 크기 (px)',
      lblBorderShow: '테두리 표시',
      lblLeaderAttach: '2단 지시선 결합',
      sheetCanvasGridTitle: '캔버스 및 모눈 설정',
      lblCanvasSpecPx: '대지 규격 (px)',
      btnApply: '적용',
      lblShowGrid: '모눈 표시',
      lblGridSnap: '격자 스냅',
      btnClearCanvasAll: '캔버스 객체 전체 삭제',
      btnCancel: '취소',
      btnConfirmDelete: '삭제 확인',
      sheetSelectTitle: '선택 필터 및 크기',
      lblSelectImageObj: '이미지 객체 선택',
      lblSelectDrawObj: '그리기 객체 선택',
      lblSizeWhPx: '크기 (W × H px)',
      lblScalePct: '비율 (%)',
      sheetMoreTitle: '작업 및 환경 설정',
      mobSaveWork: '작업 저장 (PNG / JSON)',
      mobLoadJson: 'JSON 파일 불러오기',
      mobCopyMerged: '병합 이미지 복사',
      mobFitView: '화면 맞춤 (Fit to View)',
      mobOpenCalc: '계산기 열기',
      mobToggleOrient: '분할 방향 전환',
      lblLangTheme: '언어 / 테마',
      btnLangShort: '한/日',
      btnThemeShort: '테마',
      mobHelpGuide: '단축키 및 터치 가이드',
      modalDriveConflictTitle: 'Google Drive 버전 충돌 감지',
      driveConflictDescDefault: '원격 Drive 파일이 다른 기기에서 더 최근에 수정되었습니다.',
      lblConflictSaveAsName: '새 이름으로 저장 시 파일명',
      btnConflictOverwrite: '원격 덮어쓰기',
      btnConflictLoadLatest: '최신본 불러오기',
      btnConflictSaveAs: '새 이름으로 저장',
      modalDriveFolderTitle: 'Google Drive 폴더 선택',
      driveFolderSearchPlaceholder: '폴더 검색...',
      btnRefreshFolder: '새로고침',
      btnDriveFolderUp: '← 상위',
      driveRootName: '내 드라이브',
      btnSelectCurrentDriveFolder: '이 폴더 선택',
      btnClose: '닫기',
      toastDefault: '알림',
      shapeFallback: '도형 ▾',
      annotFallback: '주석 ▾',
      numberLabelPrefix: '순번',
      memoLineUnit: '줄',
      calcTabHistory: '이력',
      calcTabKeypad: '키패드',
      fileNewWork: '새 작업',
      draftRecoveredToast: '임시 작업을 복구했습니다',
      draftRecoverErrorToast: '임시 작업 복구 중 오류가 발생했습니다',
      clientIdSavedToast: 'Google Client ID가 저장되었습니다',
      clientIdInvalidToast: 'Client ID 형식을 확인하세요',
      driveConnectFailToast: 'Google Drive 연결을 완료하지 못했습니다',
      driveSearchResultLabel: '전체 드라이브 검색 결과',
      driveLoadingFolders: 'Google Drive 폴더를 불러오는 중...',
      driveNeedConnectFolders: 'Drive 연결 후 폴더를 선택할 수 있습니다.',
      driveNoSearchFolders: '검색어와 일치하는 폴더가 없습니다.',
      driveNoSubfolders: '하위 폴더가 없습니다. 상단 [이 폴더 선택]으로 지정할 수 있습니다.',
      driveParentPrefix: '상위 폴더: ',
      driveSelectBtn: '선택',
      driveSyncHintToast: '저장 버튼으로 Google Drive에 동기화할 수 있습니다.',
      conflictFileFallback: '파일'
    },
    ja: {
      btnMobileOpenProjectTitle: 'プロジェクト一覧',
      btnMobileUndoTitle: '元に戻す',
      lblSplitDirection: '分割方向',
      btnOrientationLong: '左右/上下切替',
      lblSplitRatio: '分割比率 (キャンバス : メモ)',
      lblInterfaceMode: '画面UIモード',
      btnSwitchToMobileUi: 'モバイルUI',
      btnSwitchToMobileUiTitle: 'モバイル/折り畳みUIへ切替',
      btnLangToggleTitle: '日本語 / 한국어',
      btnThemeToggleTitle: 'テーマ切替',
      btnHelpModalTitle: 'ヘルプ',
      btnMobileMoreTitle: 'その他',
      draftRecoveryDefault: '未保存のローカル一時作業があります。',
      btnRecoverDraft: '復元',
      btnDiscardDraft: '破棄',
      statusLocalDraft: 'ローカルドラフト',
      statusLocalFolder: 'ローカルフォルダ接続済み',
      statusOfflineDraft: 'オフライン・ローカルドラフト',
      statusDriveConnected: 'Google Drive 接続済み',
      statusLocalFolderAuth: 'ローカルフォルダ (Drive 認証済み)',
      btnGdriveConnect: 'Drive 接続',
      btnGdriveDisconnect: '接続解除',
      btnSelectGdriveFolder: 'Drive フォルダ選択',
      btnToggleDriveClientId: 'ID設定',
      btnSyncPendingDrive: '同期',
      gdriveClientIdPlaceholder: 'Google OAuth Client ID を入力...',
      btnSaveGdriveClientId: '保存',
      btnOpenJson: 'JSONを開く',
      btnRestoreFolderDefault: '以前のフォルダに再接続',
      folderUnset: '未指定',
      searchPlaceholder: 'ファイル名を検索...',
      modeFreeTitle: 'Shift=直線',
      titlePenColor: '線の色',
      titleFillColor: '塗りつぶし色',
      canvasTextPlaceholder: 'テキスト入力...',
      mobTabDrawTitle: '描画モード',
      mobTabDraw: '描画',
      mobTabSelectTitle: '選択/移動モード',
      mobTabSelect: '選択',
      modeFree: '線分',
      mobTextbox: 'テキスト',
      mobSelectOpts: 'オプション/サイズ',
      mobLayerMgr: 'レイヤー',
      titleMobStyle: 'スタイル設定',
      btnInsertImage: '画像挿入',
      modeEraser: '消しゴム',
      titleOpenMemo: 'メモパッドを開く',
      memoPadTitle: 'メモパッド',
      titleMemoSnapCycle: 'シートサイズ切替',
      titleCloseMemo: 'メモを閉じる',
      btnMemoTypography: '書式 ▾',
      btnMemoTypographyTitle: '文字書式設定',
      lblTypographyConfig: '見出し・本文サイズ＆太字',
      btnMemoAlign: '配置 ▾',
      titleHighlightColor: 'マーカー色',
      titleTextColor: '文字色',
      sheetShapeTitle: '図形ツール',
      modeRect: '四角形',
      modeCircle: '円形',
      mobCloud: '雲マーク',
      sheetAnnotTitle: '注釈ツール',
      modeArrow: '矢印',
      mobDarrow: '双方向',
      modeDim: '寸法線',
      sheetNumberTitle: '番号選択',
      sheetStyleTitle: 'スタイル・テキストボックス',
      lblStrokeColor: '線の色',
      btnDetailPalette: '詳細パレット',
      lblStrokeWidth: '線の太さ',
      lblFillColor: '塗りつぶし色',
      lblOpacity: '不透明度',
      lblTbSizePx: 'テキストサイズ (px)',
      lblBorderShow: '枠線を表示',
      lblLeaderAttach: '2段引出線を結合',
      sheetCanvasGridTitle: 'キャンバス・グリッド設定',
      lblCanvasSpecPx: 'キャンバス寸法 (px)',
      btnApply: '適用',
      lblShowGrid: 'グリッド表示',
      lblGridSnap: 'グリッドスナップ',
      btnClearCanvasAll: 'キャンバスをすべて削除',
      btnCancel: 'キャンセル',
      btnConfirmDelete: '削除を確定',
      sheetSelectTitle: '選択フィルタ・サイズ',
      lblSelectImageObj: '画像オブジェクト選択',
      lblSelectDrawObj: '描画オブジェクト選択',
      lblSizeWhPx: 'サイズ (W × H px)',
      lblScalePct: '比率 (%)',
      sheetMoreTitle: '作業・環境設定',
      mobSaveWork: '作業保存 (PNG / JSON)',
      mobLoadJson: 'JSONファイルを開く',
      mobCopyMerged: '結合画像をコピー',
      mobFitView: '全体表示 (Fit to View)',
      mobOpenCalc: '電卓を開く',
      mobToggleOrient: '分割方向を切替',
      lblLangTheme: '言語 / テーマ',
      btnLangShort: '日/韓',
      btnThemeShort: 'テーマ',
      mobHelpGuide: 'ショートカット＆操作ガイド',
      modalDriveConflictTitle: 'Google Drive バージョン競合を検出',
      driveConflictDescDefault: 'リモートのDriveファイルが他の端末でより新しく更新されています。',
      lblConflictSaveAsName: '別名保存時のファイル名',
      btnConflictOverwrite: 'リモート上書き',
      btnConflictLoadLatest: '最新版を読込',
      btnConflictSaveAs: '別名で保存',
      modalDriveFolderTitle: 'Google Drive フォルダ選択',
      driveFolderSearchPlaceholder: 'フォルダ検索...',
      btnRefreshFolder: '更新',
      btnDriveFolderUp: '← 上へ',
      driveRootName: 'マイドライブ',
      btnSelectCurrentDriveFolder: 'このフォルダを選択',
      btnClose: '閉じる',
      toastDefault: '通知',
      shapeFallback: '図形 ▾',
      annotFallback: '注釈 ▾',
      numberLabelPrefix: '番号',
      memoLineUnit: '行',
      calcTabHistory: '履歴',
      calcTabKeypad: 'キーパッド',
      fileNewWork: '新規作業',
      draftRecoveredToast: '一時作業を復元しました',
      draftRecoverErrorToast: '一時作業の復元中にエラーが発生しました',
      clientIdSavedToast: 'Google Client ID を保存しました',
      clientIdInvalidToast: 'Client ID の形式を確認してください',
      driveConnectFailToast: 'Google Drive への接続を完了できませんでした',
      driveSearchResultLabel: 'ドライブ全体の検索結果',
      driveLoadingFolders: 'Google Drive フォルダを読み込み中...',
      driveNeedConnectFolders: 'Drive 接続後にフォルダを選択できます。',
      driveNoSearchFolders: '一致するフォルダがありません。',
      driveNoSubfolders: 'サブフォルダがありません。上部の [このフォルダを選択] で指定できます。',
      driveParentPrefix: '親フォルダ: ',
      driveSelectBtn: '選択',
      driveSyncHintToast: '保存ボタンから Google Drive へ同期できます。',
      conflictFileFallback: 'ファイル'
    }
  };

  const SHAPE_LABELS = {
    ko: { rect: '도형: 사각형 ▾', circle: '도형: 원형 ▾', cloud: '도형: 구름 ▾' },
    ja: { rect: '図形: 四角形 ▾', circle: '図形: 円形 ▾', cloud: '図形: 雲 ▾' }
  };
  const ANNOT_LABELS = {
    ko: { arrow: '주석: 화살표 ▾', darrow: '주석: 양방향 ▾', dim: '주석: 치수선 ▾' },
    ja: { arrow: '注釈: 矢印 ▾', darrow: '注釈: 双方向 ▾', dim: '注釈: 寸法線 ▾' }
  };

  const UI_MODE_KEY = 'qs_ui_mode';
  const UI_MODE_ORDER = ['auto', 'mobile', 'desktop'];
  const UI_MODE_LABELS = {
    ko: {
      auto: '화면 UI: 자동',
      mobile: '화면 UI: 폴드·모바일',
      desktop: '화면 UI: 데스크톱'
    },
    ja: {
      auto: '画面UI: 自動',
      mobile: '画面UI: 折り畳み・モバイル',
      desktop: '画面UI: デスクトップ'
    }
  };

  function resolveShellLang(lang) {
    if (lang === 'ko' || lang === 'ja') return lang;
    try {
      const saved = localStorage.getItem('qs_lang');
      if (saved === 'ko' || saved === 'ja') return saved;
    } catch (_) {}
    return DEFAULT_SHELL_LANG;
  }

  let currentShellLang = resolveShellLang();

  function shellT(key) {
    const dict = SHELL_I18N[currentShellLang] || SHELL_I18N[DEFAULT_SHELL_LANG];
    return dict[key] || SHELL_I18N.ko[key] || key;
  }

  let coverMemoState = 'collapsed'; // 'collapsed' | 'half' | 'full'
  let conflictResolver = null;
  let cachedDriveFolders = [];
  let driveFolderStack = [{ id: 'root', name: shellT('driveRootName') }];
  let driveFolderSearchTimer = null;
  let pendingAutosaveDraft = null;
  let lastViewportWidth = window.innerWidth;
  let baseViewportHeight = window.visualViewport ? window.visualViewport.height : window.innerHeight;

  function $(id) {
    return document.getElementById(id);
  }

  function isTextInputFocused() {
    const el = document.activeElement;
    if (!el) return false;
    if (el.id === 'memoText' || el.id === 'canvasTextEditor' || el.isContentEditable || el.tagName === 'TEXTAREA') {
      return true;
    }
    if (el.tagName === 'INPUT') {
      const nonText = ['checkbox', 'radio', 'range', 'color', 'button', 'submit', 'reset', 'file'];
      return !nonText.includes((el.type || '').toLowerCase());
    }
    return false;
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
      /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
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
    const labels = UI_MODE_LABELS[currentShellLang] || UI_MODE_LABELS[DEFAULT_SHELL_LANG];
    const label = labels[getUiMode()] || labels.auto;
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
    if (!isTextInputFocused()) {
      cl.remove('dock-hidden');
    }
    requestAnimationFrame(updateDockFades);
  }

  function setUiMode(mode) {
    const next = UI_MODE_ORDER.includes(mode) ? mode : 'auto';
    try { localStorage.setItem(UI_MODE_KEY, next); } catch (_) {}
    closeAllSheets();
    closeAllDrawers();
    applyTierClasses();
    syncState();
    window.dispatchEvent(new Event('resize'));
    if (typeof window.onUiModeChanged === 'function') {
      window.onUiModeChanged(getTier());
    } else {
      if (typeof window.checkSavedProjectFolder === 'function') window.checkSavedProjectFolder();
      if (typeof window.refreshFolderFiles === 'function') window.refreshFolderFiles();
    }
    if (typeof window.requestRender === 'function') window.requestRender();
    const labels = UI_MODE_LABELS[currentShellLang] || UI_MODE_LABELS[DEFAULT_SHELL_LANG];
    if (typeof window.showToast === 'function') window.showToast(labels[next] || labels.auto);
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

  function pickShapeTool(shape) {
    if (typeof window.switchMainMode === 'function') window.switchMainMode('draw');
    if (typeof window.selectShapeTool === 'function') window.selectShapeTool(shape);
    else if (typeof window.setDrawMode === 'function') window.setDrawMode(shape);
    closeAllSheets();
    syncState();
  }

  function pickAnnotTool(annot) {
    if (typeof window.switchMainMode === 'function') window.switchMainMode('draw');
    if (typeof window.selectAnnotTool === 'function') window.selectAnnotTool(annot);
    else if (typeof window.setDrawMode === 'function') window.setDrawMode(annot);
    closeAllSheets();
    syncState();
  }

  function onMobTextboxClick() {
    const alreadyTextbox = $('btnTabDraw')?.classList.contains('active') && $('btnModeTextbox')?.classList.contains('active');
    if (alreadyTextbox) {
      openSheet('mobileStyleSheet');
      return;
    }
    if (typeof window.switchMainMode === 'function') window.switchMainMode('draw');
    if (typeof window.setDrawMode === 'function') window.setDrawMode('textbox');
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
        btn.dataset.mobNum = num;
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

    let activeShape = 'rect';
    if ($('ddItemCircle')?.classList.contains('active')) activeShape = 'circle';
    else if ($('ddItemCloud')?.classList.contains('active')) activeShape = 'cloud';

    let activeAnnot = 'arrow';
    if ($('ddItemDarrow')?.classList.contains('active')) activeAnnot = 'darrow';
    else if ($('ddItemDim')?.classList.contains('active')) activeAnnot = 'dim';

    let activeTool = 'free';
    if ($('btnModeEraser')?.classList.contains('active')) activeTool = 'eraser';
    else if ($('btnModeTextbox')?.classList.contains('active')) activeTool = 'textbox';
    else if ($('btnModeNumber')?.classList.contains('active')) activeTool = 'number';
    else if ($('btnGroupShape')?.classList.contains('active')) activeTool = activeShape;
    else if ($('btnGroupAnnot')?.classList.contains('active')) activeTool = activeAnnot;

    const curNum = $('numberSelect')?.value || '①';
    const shapeMap = SHAPE_LABELS[currentShellLang] || SHAPE_LABELS[DEFAULT_SHELL_LANG];
    const annotMap = ANNOT_LABELS[currentShellLang] || ANNOT_LABELS[DEFAULT_SHELL_LANG];
    if ($('btnMobShape')) $('btnMobShape').textContent = shapeMap[activeShape] || shellT('shapeFallback');
    if ($('btnMobAnnot')) $('btnMobAnnot').textContent = annotMap[activeAnnot] || shellT('annotFallback');
    if ($('btnMobNumber')) $('btnMobNumber').textContent = `${shellT('numberLabelPrefix')} ${curNum} ▾`;

    $('btnMobEraser')?.classList.toggle('active', activeTool === 'eraser');
    $('btnMobFree')?.classList.toggle('active', activeTool === 'free');
    $('btnMobTextbox')?.classList.toggle('active', activeTool === 'textbox');
    $('btnMobShape')?.classList.toggle('active', ['rect', 'circle', 'cloud'].includes(activeTool));
    $('btnMobAnnot')?.classList.toggle('active', ['arrow', 'darrow', 'dim'].includes(activeTool));
    $('btnMobNumber')?.classList.toggle('active', activeTool === 'number');

    document.querySelectorAll('#mobileShapeSheet [data-mob-shape]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.mobShape === activeShape);
    });
    document.querySelectorAll('#mobileAnnotSheet [data-mob-annot]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.mobAnnot === activeAnnot);
    });
    document.querySelectorAll('#mobileNumGrid [data-mob-num]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.mobNum === curNum);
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
    out.textContent = `${lines}${shellT('memoLineUnit')}`;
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
  function syncViewportDockState() {
    const curW = window.innerWidth;
    const vvH = window.visualViewport ? window.visualViewport.height : window.innerHeight;

    if (curW !== lastViewportWidth) {
      lastViewportWidth = curW;
      baseViewportHeight = vvH;
    }

    if (!isMobileViewport() || !isTextInputFocused()) {
      baseViewportHeight = vvH;
      document.body.classList.remove('dock-hidden');
      return;
    }

    const diff = baseViewportHeight - vvH;
    if (diff > 130) {
      document.body.classList.add('dock-hidden');
    } else {
      baseViewportHeight = Math.max(baseViewportHeight, vvH);
      document.body.classList.remove('dock-hidden');
    }
  }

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
        setTimeout(() => {
          if (!isTextInputFocused()) document.body.classList.remove('dock-hidden');
        }, 60);
      });
      memo.addEventListener('input', updateMemoLineCount);
    }

    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', syncViewportDockState);
    }

    window.addEventListener('orientationchange', () => {
      setTimeout(() => {
        lastViewportWidth = window.innerWidth;
        baseViewportHeight = window.visualViewport ? window.visualViewport.height : window.innerHeight;
        if (!isTextInputFocused()) document.body.classList.remove('dock-hidden');
        applyTierClasses();
      }, 80);
    });
  }

  /* ------------------------------------------------------------------------
     5. Calculator Mobile History Tab Toggle
     ------------------------------------------------------------------------ */
  function toggleCalcMobileHistory() {
    const win = $('calcFloatingWin');
    const btn = $('btnCalcMobileTab');
    if (!win) return;
    const showHist = win.classList.toggle('mobile-show-history');
    if (btn) btn.textContent = showHist ? shellT('calcTabKeypad') : shellT('calcTabHistory');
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

    syncDriveClientIdRowVisibility();

    if (badge && text && dot) {
      badge.classList.remove('connected', 'offline');
      if (!status.online) {
        badge.classList.add('offline');
        text.textContent = shellT('statusOfflineDraft');
      } else if (status.mode === 'gdrive' && status.isAuthenticated) {
        badge.classList.add('connected');
        text.textContent = shellT('statusDriveConnected');
      } else if (status.mode === 'local_folder' && status.localFolderName) {
        badge.classList.add('connected');
        text.textContent = status.isAuthenticated ? shellT('statusLocalFolderAuth') : shellT('statusLocalFolder');
      } else {
        text.textContent = shellT('statusLocalDraft');
      }
    }

    if (btnConn) btnConn.style.display = status.isAuthenticated ? 'none' : 'inline-flex';
    if (btnDisc) btnDisc.style.display = status.isAuthenticated ? 'inline-flex' : 'none';
    if (btnSync) btnSync.style.display = status.pendingSync && status.online && status.isAuthenticated ? 'inline-flex' : 'none';

    if (folderBadge) {
      if (status.driveFolderName) folderBadge.textContent = status.driveFolderName;
      else if (status.localFolderName) folderBadge.textContent = status.localFolderName;
      else folderBadge.textContent = shellT('folderUnset');
    }
  }

  let driveClientRowForceOpen = false;

  function syncDriveClientIdRowVisibility() {
    const row = $('driveClientRow');
    const btn = $('btnToggleDriveClientId');
    if (!row) return;
    const hasSavedId = Boolean(window.QSStorage?.getClientId?.());
    const shouldShow = !hasSavedId || driveClientRowForceOpen;
    row.classList.toggle('is-collapsed', !shouldShow);
    if (btn) btn.classList.toggle('active', driveClientRowForceOpen);
  }

  function toggleDriveClientIdRow(force) {
    const row = $('driveClientRow');
    if (!row) return;
    const isCollapsed = row.classList.contains('is-collapsed');
    driveClientRowForceOpen = typeof force === 'boolean' ? force : isCollapsed;
    syncDriveClientIdRowVisibility();
    if (driveClientRowForceOpen) $('gdriveClientIdInput')?.focus();
  }

  function saveGdriveClientId() {
    const input = $('gdriveClientIdInput');
    if (!input || !window.QSStorage) return;
    const res = window.QSStorage.setClientId(input.value.trim());
    if (res.ok) {
      driveClientRowForceOpen = false;
      syncDriveClientIdRowVisibility();
    }
    if (typeof window.showToast === 'function') {
      window.showToast(res.ok ? shellT('clientIdSavedToast') : (res.message || res.reason || shellT('clientIdInvalidToast')));
    }
  }

  async function connectGoogleDrive() {
    if (!window.QSStorage) return;
    const res = await window.QSStorage.connectDrive({ prompt: 'consent' });
    if (!res?.ok) {
      if (typeof window.showToast === 'function') {
        window.showToast(res?.message || res?.reason || shellT('driveConnectFailToast'));
      }
      return;
    }
    const status = window.QSStorage.getStatus?.();
    if (!status?.driveFolderId) {
      await openDriveFolderPicker();
    }
    if (typeof window.refreshFolderFiles === 'function') window.refreshFolderFiles();
  }

  async function disconnectGoogleDrive() {
    if (!window.QSStorage) return;
    await window.QSStorage.disconnectDrive({ revoke: false });
    if (typeof window.refreshFolderFiles === 'function') window.refreshFolderFiles();
  }

  function updateDriveFolderNavUI(isSearching) {
    const upBtn = $('btnDriveFolderUp');
    const crumb = $('driveFolderBreadcrumb');
    const selectCurBtn = $('btnSelectCurrentDriveFolder');
    const isRoot = driveFolderStack.length <= 1;
    if (upBtn) upBtn.disabled = Boolean(isSearching || isRoot);
    if (selectCurBtn) selectCurBtn.disabled = Boolean(isSearching || isRoot);
    if (crumb) {
      if (driveFolderStack[0] && driveFolderStack[0].id === 'root') {
        driveFolderStack[0].name = shellT('driveRootName');
      }
      crumb.textContent = isSearching
        ? shellT('driveSearchResultLabel')
        : driveFolderStack.map(item => item.name).join(' / ');
    }
  }

  async function applySelectedDriveFolder(folderId, folderName) {
    if (!window.QSStorage) return;
    await window.QSStorage.selectDriveFolder(folderId, folderName);
    window.QSStorage.setActiveSource('gdrive');
    closeDriveFolderModal();
    if (typeof window.refreshFolderFiles === 'function') window.refreshFolderFiles();
  }

  async function loadDriveFolderLevel(queryText = '') {
    const listEl = $('driveFolderList');
    if (!listEl || !window.QSStorage) return;
    const q = (queryText || '').trim();
    const isSearching = Boolean(q);
    updateDriveFolderNavUI(isSearching);
    listEl.textContent = shellT('driveLoadingFolders');

    const current = driveFolderStack[driveFolderStack.length - 1] || { id: 'root', name: shellT('driveRootName') };
    const res = await window.QSStorage.listDriveFolders(isSearching ? { query: q } : { parentId: current.id });
    if (!res?.ok) {
      listEl.textContent = res?.message || res?.reason || shellT('driveNeedConnectFolders');
      return;
    }
    cachedDriveFolders = res.folders || [];
    renderDriveFolderList(cachedDriveFolders, isSearching);
  }

  async function openDriveFolderPicker() {
    if (!window.QSStorage) return;
    const modal = $('driveFolderModal');
    if (!modal) return;

    driveFolderStack = [{ id: 'root', name: shellT('driveRootName') }];
    if ($('driveFolderSearchInput')) $('driveFolderSearchInput').value = '';
    modal.classList.add('open');
    await loadDriveFolderLevel('');
  }

  async function navigateDriveFolderUp() {
    if (driveFolderStack.length <= 1) return;
    driveFolderStack.pop();
    if ($('driveFolderSearchInput')) $('driveFolderSearchInput').value = '';
    await loadDriveFolderLevel('');
  }

  async function selectCurrentDriveFolder() {
    if (driveFolderStack.length <= 1) return;
    const current = driveFolderStack[driveFolderStack.length - 1];
    await applySelectedDriveFolder(current.id, current.name);
  }

  async function refreshCurrentDriveFolder() {
    const q = ($('driveFolderSearchInput')?.value || '').trim();
    await loadDriveFolderLevel(q);
  }

  function renderDriveFolderList(folders, isSearching = false) {
    const listEl = $('driveFolderList');
    if (!listEl) return;
    listEl.innerHTML = '';
    if (!folders.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-folder-msg';
      empty.textContent = isSearching ? shellT('driveNoSearchFolders') : shellT('driveNoSubfolders');
      listEl.appendChild(empty);
      return;
    }
    folders.forEach(folder => {
      const row = document.createElement('div');
      row.className = 'file-item';
      row.setAttribute('role', 'button');
      row.tabIndex = 0;

      const info = document.createElement('div');
      info.className = 'file-item-info';

      const nameSpan = document.createElement('span');
      nameSpan.className = 'file-item-name';
      nameSpan.textContent = folder.name;
      info.appendChild(nameSpan);

      if (folder.parentName) {
        const metaSpan = document.createElement('span');
        metaSpan.className = 'file-item-meta';
        metaSpan.textContent = `${shellT('driveParentPrefix')}${folder.parentName}`;
        info.appendChild(metaSpan);
      }

      const selectBtn = document.createElement('button');
      selectBtn.type = 'button';
      selectBtn.className = 'tool-btn ghost';
      selectBtn.textContent = shellT('driveSelectBtn');
      selectBtn.onclick = (e) => {
        e.stopPropagation();
        applySelectedDriveFolder(folder.id, folder.name);
      };

      row.appendChild(info);
      row.appendChild(selectBtn);

      const enterSubfolder = () => {
        if (isSearching) {
          driveFolderStack = [
            { id: 'root', name: shellT('driveRootName') },
            { id: folder.id, name: folder.name }
          ];
          if ($('driveFolderSearchInput')) $('driveFolderSearchInput').value = '';
        } else {
          driveFolderStack.push({ id: folder.id, name: folder.name });
        }
        loadDriveFolderLevel('');
      };

      row.onclick = enterSubfolder;
      row.onkeydown = (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          enterSubfolder();
        }
      };
      listEl.appendChild(row);
    });
  }

  function filterDriveFolders() {
    clearTimeout(driveFolderSearchTimer);
    driveFolderSearchTimer = setTimeout(() => {
      const q = ($('driveFolderSearchInput')?.value || '').trim();
      loadDriveFolderLevel(q);
    }, 250);
  }

  function closeDriveFolderModal() {
    $('driveFolderModal')?.classList.remove('open');
  }

  function formatConflictDesc(info) {
    const name = info?.fileName || shellT('conflictFileFallback');
    const time = info?.remoteModifiedTime || '-';
    if (currentShellLang === 'ja') {
      return `${name} は他の端末で更新されています。（リモート: ${time}）`;
    }
    return `${name}이(가) 다른 기기에서 수정되었습니다. (원격: ${time})`;
  }

  function formatDraftBannerText(fileName) {
    if (currentShellLang === 'ja') {
      return `未保存の一時作業("${fileName}")が残っています。`;
    }
    return `미저장 임시 작업("${fileName}")이 남아 있습니다.`;
  }

  function openDriveConflictModal(info) {
    const modal = $('driveConflictModal');
    if (!modal) return Promise.resolve('cancel');
    const desc = $('driveConflictDesc');
    const input = $('conflictSaveAsInput');
    if (desc) {
      desc.textContent = formatConflictDesc(info);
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
    if (text) {
      text.textContent = draft?.fileName
        ? formatDraftBannerText(draft.fileName)
        : shellT('draftRecoveryDefault');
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
            fileName: draft.fileName || shellT('fileNewWork'),
            sourceType: draft.sourceType || 'local_draft',
            driveFileId: draft.driveFileId || null,
            driveModifiedTime: draft.driveModifiedTime || null,
            isDirty: Boolean(draft.isDirty)
          });
        }
        hideDraftRecoveryBanner();
        syncState();
        if (typeof window.showToast === 'function') {
          window.showToast(shellT('draftRecoveredToast'));
        }
      } catch (err) {
        if (typeof window.showToast === 'function') {
          window.showToast(shellT('draftRecoverErrorToast'));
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
      window.showToast(shellT('driveSyncHintToast'));
    }
  }

  function applyLanguage(lang) {
    currentShellLang = resolveShellLang(lang);
    const dict = SHELL_I18N[currentShellLang] || SHELL_I18N[DEFAULT_SHELL_LANG];

    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      const val = dict[key];
      if (!val) return;
      if (el.querySelector('svg')) {
        const innerSpan = el.querySelector('span[data-i18n], span.desktop-only-ctrl');
        if (innerSpan) innerSpan.textContent = val;
        if (!el.hasAttribute('data-i18n-title')) el.title = val;
      } else {
        el.textContent = val;
      }
    });

    document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      const key = el.getAttribute('data-i18n-placeholder');
      const val = dict[key];
      if (val) el.placeholder = val;
    });

    document.querySelectorAll('[data-i18n-title]').forEach((el) => {
      const key = el.getAttribute('data-i18n-title');
      const val = dict[key];
      if (!val) return;
      el.title = val;
      if (el.hasAttribute('aria-label')) el.setAttribute('aria-label', val);
    });

    const calcBtn = $('btnCalcMobileTab');
    if (calcBtn) {
      const showHist = Boolean($('calcFloatingWin')?.classList.contains('mobile-show-history'));
      calcBtn.textContent = showHist ? shellT('calcTabKeypad') : shellT('calcTabHistory');
    }

    if ($('draftRecoveryBanner')?.classList.contains('open') && $('draftRecoveryText')) {
      $('draftRecoveryText').textContent = pendingAutosaveDraft?.fileName
        ? formatDraftBannerText(pendingAutosaveDraft.fileName)
        : shellT('draftRecoveryDefault');
    }

    updateDriveFolderNavUI(Boolean($('driveFolderSearchInput')?.value?.trim()));
    if (window.QSStorage?.getStatus) {
      updateStorageStatusUI(window.QSStorage.getStatus());
    }
    updateUiModeButtons();
    syncState();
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
    syncDriveClientIdRowVisibility();
    applyLanguage();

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
    applyLanguage,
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
    pickShapeTool,
    pickAnnotTool,
    onMobTextboxClick,
    toggleDriveClientIdRow,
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
    navigateDriveFolderUp,
    selectCurrentDriveFolder,
    refreshCurrentDriveFolder,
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
