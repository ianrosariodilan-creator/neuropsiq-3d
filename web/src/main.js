import './styles.css';
import { AtlasViewer } from './viewer/AtlasViewer.js';
import { Sidebar } from './ui/Sidebar.js';
import { InspectorPanel } from './ui/InspectorPanel.js';
import { GuidedTourBar } from './ui/GuidedTourBar.js';
import { InteractiveVideoPlayer } from './ui/InteractiveVideoPlayer.js';
import { ExamOverlay } from './ui/ExamOverlay.js';
import { NeuroBasesPracticeOverlay } from './ui/NeuroBasesPracticeOverlay.js';
import { DailyReviewOverlay } from './ui/DailyReviewOverlay.js';
import { GlobalSearchModal } from './ui/GlobalSearchModal.js';
import { WelcomeTutorialOverlay } from './ui/WelcomeTutorialOverlay.js';
import { LoginView } from './ui/LoginView.js';
import { renderCircuitWatermarkHtml } from './ui/circuitWatermark.js';
import {
  iconActivity,
  iconAlert,
  iconCheck,
  iconChevronLeft,
  iconChevronRight,
  iconClose,
  iconLink,
  iconRotateCcw,
  iconScalpelDissect,
} from './ui/icons.js';
import { ACTIVITY_META, PATHWAY_TYPE_LABELS } from './data/clinicalKnowledge.js';
import { VENTRICULAR_IDS } from './viewer/materials.js';
import { parseHashState, writeHashState } from './utils/urlState.js';
import { resolveAsset } from './utils/assets.js';
import { initDeviceProfile, subscribeDeviceProfile } from './utils/deviceProfile.js';
import { buildGlobalSearchIndex } from './utils/globalSearchIndex.js';
import { exportAcademicPlatePng } from './utils/plateExporter.js';
import { renderQrCodeSvg } from './utils/qrCodeSvg.js';
import {
  clearUserProgressSession,
  clearWelcomeTutorialSessionSeen,
  getBasesWrongQuestionIds,
  getDailyReviewSummary,
  getGlobalStructureMasteryMap,
  getHideWelcomeTutorialPreference,
  getUiSoundEnabledPreference,
  getWrongQuestionIds,
  hasSeenWelcomeTutorialThisSession,
  initUserProgress,
  markWelcomeTutorialSeenThisSession,
  pickNextUnmasteredStructure,
  resetSubmoduleStudy,
  setHideWelcomeTutorialPreference,
  setStructureStudyStatus,
  setUiSoundEnabledPreference,
} from './utils/studyProgress.js';
import { soundEngine } from './utils/soundEngine.js';
import {
  announcePolite,
  closeNativeModalDialog,
  createOverlayFocusController,
  initLiveAnnouncer,
  installDialogLightDismissFallback,
  openNativeModalDialog,
  shouldIgnoreGlobalShortcut,
  updateDocumentTitle,
  wireRovingFocusGroup,
} from './utils/a11y.js';
import { mriDataLoader } from './viewer/MriDataLoader.js';
import { MriSplitView } from './ui/MriSplitView.js';
import {
  MRI_DISCLAIMER_SHORT,
  dismissNormalMriDisclaimerForSession,
  isMriDisclaimerPlaying,
  isNormalMriDisclaimerDismissed,
  subscribeMriDisclaimerState,
} from './utils/mriClinicalDisclaimer.js';
import {
  formatAuthError,
  initAuthController,
  loginWithSingleSession,
} from './authSession.js';

const DEFAULT_LOADING_HTML = `
  ${renderCircuitWatermarkHtml({ variant: 'loading' })}
  <div class="loading-box">
    <div class="spinner"></div>
    <h2>Carregando NeuroPsiq 3D</h2>
    <p>Decodificando malhas MNI152 2009c (Draco), RM T1/T2 e circuitos clínicos DSM-5-TR…</p>
  </div>
`;

function mountAtlasApp({ user, onLogout }) {
  const appShellEl = document.getElementById('app-shell');
  const viewportWrapEl = document.getElementById('viewport-wrap');
  const viewportEl = document.getElementById('viewport');
  const guidedBarEl = document.getElementById('guided-tour-bar');
  const videoSceneHudEl = document.getElementById('video-scene-hud');
  const videoPlayerDockEl = document.getElementById('video-player-dock');
  const videoEndOverlayEl = document.getElementById('video-end-overlay');
  const mriSplitPaneEl = document.getElementById('mri-split-pane');
  const sidebarEl = document.getElementById('sidebar');
  const inspectorEl = document.getElementById('inspector');
  const inspectorContentEl = document.getElementById('inspector-scroll-content') || inspectorEl;
  const sheetGrabberEl = document.getElementById('inspector-sheet-grabber');
  const sheetTitleEl = document.getElementById('sheet-grabber-title');
  const sheetCycleBtnEl = document.getElementById('btn-sheet-cycle');
  const mobileMenuBtnEl = document.getElementById('btn-mobile-menu');
  const mobileDrawerBackdropEl = document.getElementById('mobile-drawer-backdrop');
  const globalSearchBtnEl = document.getElementById('btn-global-search');
  const touchDisambigEl = document.getElementById('touch-disambig-popover');
  const loadingEl = document.getElementById('loading-overlay');
  const hoverTooltipEl = document.getElementById('hover-tooltip');
  const overviewBottomBarEl = document.getElementById('overview-bottom-bar');
  const ventriclesOnlyBtnEl = document.getElementById('btn-ventricles-only');
  const ventriclesOnlyLabelEl = document.getElementById('btn-ventricles-only-label');
  const creditsModalEl = document.getElementById('credits-modal');
  const termsModalEl = document.getElementById('terms-modal');
  const qrClassroomModalEl = document.getElementById('qr-classroom-modal');
  const shortcutsModalEl = document.getElementById('shortcuts-modal');
  const globalSearchModalEl = document.getElementById('global-search-modal');
  const sceneA11yPanelEl = document.getElementById('scene-a11y-panel');
  const examOverlayEl = document.getElementById('exam-overlay');
  const basesPracticeOverlayEl = document.getElementById('bases-practice-overlay');
  const dailyReviewOverlayEl = document.getElementById('daily-review-overlay');
  const welcomeTutorialEl = document.getElementById('welcome-tutorial-overlay');
  const toggleLeftPanelBtn = document.getElementById('btn-toggle-left-panel');
  const toggleRightPanelBtn = document.getElementById('btn-toggle-right-panel');
  const topModeBarEl = document.getElementById('top-mode-bar');
  const basesSubmodeBarEl = document.getElementById('bases-submode-bar');
  const basesSubmodeTriggerEl = document.getElementById('btn-bases-submode-trigger');
  const basesSubmodeTriggerTagEl = document.getElementById('bases-submode-trigger-tag');
  const basesSubmodeTriggerLabelEl = document.getElementById('bases-submode-trigger-label');
  const basesSubmodePillsEl = document.getElementById('bases-submode-pills');
  const viewportPathwayLegendEl = document.getElementById('viewport-pathway-legend');
  const dissectDockEl = document.getElementById('viewport-dissect-dock');
  const dissectBtnEl = document.getElementById('btn-dissect-scalpel');
  const dissectIconBoxEl = document.getElementById('dissect-icon-box');
  const dissectCountPillEl = document.getElementById('dissect-count-pill');
  const dissectAuxBtnsEl = document.getElementById('dissect-aux-btns');
  const dissectUndoBtnEl = document.getElementById('btn-dissect-undo');
  const dissectRedoBtnEl = document.getElementById('btn-dissect-redo');
  const dissectResetBtnEl = document.getElementById('btn-dissect-reset');

  if (dissectIconBoxEl) {
    dissectIconBoxEl.innerHTML = iconScalpelDissect({ size: 22 });
  }
  if (dissectUndoBtnEl) {
    dissectUndoBtnEl.innerHTML = iconChevronLeft({ size: 14 });
  }
  if (dissectRedoBtnEl) {
    dissectRedoBtnEl.innerHTML = iconChevronRight({ size: 14 });
  }
  if (dissectResetBtnEl) {
    dissectResetBtnEl.innerHTML = iconRotateCcw({ size: 13 });
  }

  let dissectCutAnimTimer = null;
  function syncDissectDockVisibility() {
    if (!dissectDockEl) return;
    const dailyOpen = Boolean(dailyReviewOverlayEl && !dailyReviewOverlayEl.hidden);
    const hide = Boolean(guidedState.active || appState.mode === 'videos' || dailyOpen);
    dissectDockEl.hidden = hide;
  }

  function syncDissectHudUI({
    dissectedCount = 0,
    canUndo = false,
    canRedo = false,
    directMode = false,
    toolsRevealed = false,
    cutPerformed = false,
  } = {}) {
    if (dissectBtnEl) {
      dissectBtnEl.classList.toggle('is-direct-armed', Boolean(directMode));
      dissectBtnEl.setAttribute('aria-pressed', String(Boolean(directMode)));
      dissectBtnEl.title = directMode
        ? 'Modo Dissecar Direto ativo — clique em qualquer estrutura/via no 3D para remover (clique aqui para desativar)'
        : 'Dissecar estrutura ou via selecionada (ou clique sem seleção para corte direto)';
      if (cutPerformed) {
        dissectBtnEl.classList.remove('is-cutting');
        void dissectBtnEl.offsetWidth;
        dissectBtnEl.classList.add('is-cutting');
        if (dissectCutAnimTimer !== null) {
          window.clearTimeout(dissectCutAnimTimer);
        }
        dissectCutAnimTimer = window.setTimeout(() => {
          dissectBtnEl.classList.remove('is-cutting');
          dissectCutAnimTimer = null;
        }, 720);
      }
    }
    if (dissectCountPillEl) {
      dissectCountPillEl.hidden = dissectedCount <= 0;
      dissectCountPillEl.textContent = String(dissectedCount);
    }
    if (dissectAuxBtnsEl) {
      dissectAuxBtnsEl.hidden = !toolsRevealed;
    }
    if (dissectUndoBtnEl) dissectUndoBtnEl.disabled = !canUndo;
    if (dissectRedoBtnEl) dissectRedoBtnEl.disabled = !canRedo;
    if (dissectResetBtnEl) {
      dissectResetBtnEl.disabled = dissectedCount <= 0 && !directMode && !canRedo;
    }
    syncDissectDockVisibility();
  }

  const uiAbort = new AbortController();
  const { signal } = uiAbort;

  dissectBtnEl?.addEventListener(
    'click',
    () => {
      if (!viewer) return;
      const hadSelected = Boolean(viewer.selectedObject && viewer.selectedObject.visible);
      viewer.triggerDissectButton();
      if (!hadSelected || viewer.labelOverlay?.studyState?.active) {
        soundEngine.playUiClick();
      }
    },
    { signal }
  );
  dissectUndoBtnEl?.addEventListener(
    'click',
    () => {
      soundEngine.playDissectRestore();
      viewer?.undoDissection();
    },
    { signal }
  );
  dissectRedoBtnEl?.addEventListener(
    'click',
    () => {
      viewer?.redoDissection();
    },
    { signal }
  );
  dissectResetBtnEl?.addEventListener(
    'click',
    () => {
      soundEngine.playDissectRestore();
      viewer?.resetDissection();
    },
    { signal }
  );

  let disposed = false;
  let fadeOutTimer = null;
  let sideTogglePulseTimer = null;
  let viewportLegendExpanded = false;

  appShellEl.hidden = false;
  loadingEl.innerHTML = DEFAULT_LOADING_HTML;
  loadingEl.classList.remove('fade-out');
  loadingEl.hidden = false;

  let activeChapter = null;
  let activeSubmodule = null;
  let loadedChaptersData = null;
  let loadedCentroids = null;
  let loadedGuidedStudy = null;
  let loadedPharmacology = null;
  let loadedExamsBank = null;
  let loadedBasesSlicesAtlas = null;
  let loadedBasesAssessments = null;
  let loadedVideosManifest = null;
  let sidebar = null;
  let videoPlayer = null;
  let viewer = null;
  let mriUpdateSeq = 0;
  let masteryHeatmapEnabled = false;
  let sheetSnap = 'peek';
  let currentDeviceProfile = initDeviceProfile(appShellEl);
  initLiveAnnouncer();

  const skipLinksNavEl = document.querySelector('.skip-links-nav');
  const overlayFocus = createOverlayFocusController({
    getBackgroundElements: () => [skipLinksNavEl, appShellEl],
  });

  function isAnyNativeDialogOpen() {
    return Boolean(document.querySelector('dialog:modal'));
  }

  function syncAppDocumentTitle(extra = '') {
    if (examOverlayEl && !examOverlayEl.hidden) {
      updateDocumentTitle('Avaliações DSM-5-TR');
      return;
    }
    if (basesPracticeOverlayEl && !basesPracticeOverlayEl.hidden) {
      updateDocumentTitle('Prática Seccional & Flashcards');
      return;
    }
    if (dailyReviewOverlayEl && !dailyReviewOverlayEl.hidden) {
      updateDocumentTitle('Revisão Diária (5 min)');
      return;
    }
    if (extra) {
      updateDocumentTitle(extra);
      return;
    }
    const modeLabel =
      appState.mode === 'videos'
        ? 'Vídeos 3D'
        : appState.mode === 'dsm'
        ? 'Capítulos DSM-5-TR'
        : 'Bases Neuroanatômicas';
    const parts = [];
    if (appState.struct && !studyState.active) {
      parts.push(getAnatomicalDisplayName(appState.struct));
    }
    if (activeSubmodule?.label) {
      parts.push(activeSubmodule.label);
    }
    parts.push(modeLabel);
    updateDocumentTitle(parts.join(' · '));
  }

  function renderSceneA11yPanel(items = []) {
    if (!sceneA11yPanelEl) return;
    if (!items || items.length === 0) {
      sceneA11yPanelEl.innerHTML =
        '<div class="scene-a11y-head"><strong>Cena 3D</strong><span>Nenhuma estrutura visível nesta camada.</span></div>';
      return;
    }
    const isStudyMystery = studyState.active && (!studyState.revealed || studyState.studySubmode === 'click3d');
    const buttonsHtml = items
      .slice(0, 60)
      .map((it, idx) => {
        const key = it.kind === 'pathway' ? `pw:${it.pathwayIndex}` : it.id;
        const label = isStudyMystery
          ? `Alvo ${idx + 1} de ${items.length} — ${it.topography}`
          : `${it.name} (${it.kind === 'pathway' ? 'Via' : it.topography})`;
        return `<button type="button" class="scene-a11y-item" data-a11y-kind="${it.kind}" data-a11y-key="${key}">${label}</button>`;
      })
      .join('');
    sceneA11yPanelEl.innerHTML = `
      <div class="scene-a11y-head">
        <strong>Estruturas e vias na cena (${items.length})</strong>
        <button type="button" class="mini-btn" id="btn-scene-a11y-focus-canvas">Voltar ao 3D</button>
      </div>
      <div class="scene-a11y-list">${buttonsHtml}</div>
    `;
    sceneA11yPanelEl.querySelector('#btn-scene-a11y-focus-canvas')?.addEventListener('click', () => {
      document.getElementById('viewport-canvas-target')?.focus();
    });
    sceneA11yPanelEl.querySelectorAll('.scene-a11y-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        const kind = btn.dataset.a11yKind;
        const key = btn.dataset.a11yKey;
        if (kind === 'pathway') {
          const pIdx = Number(String(key).replace('pw:', ''));
          viewer?.selectPathwayByIndex(pIdx);
        } else {
          const match = items.find((it) => it.id === key);
          if (match?.object) {
            viewer?._commitSelectedObject(match.object);
          } else {
            viewer?.focusStructureById(key, { select: true, animate: true });
          }
        }
        openInspectorForDevice();
      });
    });
  }

  function openShortcutsModal(invokerEl = null) {
    if (!shortcutsModalEl) return;
    shortcutsModalEl.innerHTML = `
      <div class="modal-card modal-card-shortcuts">
        <div class="modal-header">
          <div>
            <div class="credits-modal-kicker">Teclado &amp; Leitor de Tela</div>
            <h2 id="shortcuts-modal-title" tabindex="-1">Atalhos de Teclado e Acessibilidade</h2>
          </div>
          <button type="button" id="btn-close-shortcuts" class="mini-btn">${iconClose({ size: 13 })} Fechar</button>
        </div>
        <div class="modal-body shortcuts-grid">
          <section class="shortcuts-group">
            <h3>Navegação Geral</h3>
            <dl>
              <div><dt><kbd>Tab</kbd></dt><dd>Avança entre painéis, skip links no topo e controles</dd></div>
              <div><dt><kbd>Ctrl</kbd>+<kbd>Q</kbd> / <kbd>Ctrl</kbd>+<kbd>K</kbd></dt><dd>Abrir Busca Global do Atlas</dd></div>
              <div><dt><kbd>?</kbd></dt><dd>Abrir este guia de atalhos</dd></div>
              <div><dt><kbd>Esc</kbd></dt><dd>Fechar modais, menu móvel ou sair da aula guiada</dd></div>
            </dl>
          </section>
          <section class="shortcuts-group">
            <h3>Cérebro 3D (com o canvas focado)</h3>
            <dl>
              <div><dt><kbd>←</kbd> <kbd>→</kbd> <kbd>↑</kbd> <kbd>↓</kbd></dt><dd>Orbitar câmera (<kbd>Shift</kbd> + setas move o enquadramento)</dd></div>
              <div><dt><kbd>+</kbd> / <kbd>-</kbd></dt><dd>Aproximar ou afastar zoom</dd></div>
              <div><dt><kbd>0</kbd> ou <kbd>Home</kbd></dt><dd>Reposicionar câmera na vista 3/4 padrão</dd></div>
              <div><dt><kbd>[</kbd> / <kbd>]</kbd></dt><dd>Percorrer estruturas e vias visíveis (sem spoiler no modo Estudo)</dd></div>
              <div><dt><kbd>Enter</kbd></dt><dd>Inspecionar ou confirmar estrutura destacada</dd></div>
              <div><dt><kbd>D</kbd> / <kbd>Z</kbd></dt><dd>Dissecar estrutura selecionada / desfazer último corte</dd></div>
            </dl>
          </section>
          <section class="shortcuts-group">
            <h3>Ressonância 2D &amp; Vídeos 3D</h3>
            <dl>
              <div><dt><kbd>Setas</kbd> / <kbd>PgUp</kbd> <kbd>PgDn</kbd></dt><dd>Navegar fatias da RM 2D (com o corte focado)</dd></div>
              <div><dt><kbd>Espaço</kbd> / <kbd>←</kbd> <kbd>→</kbd></dt><dd>Reproduzir/pausar e avançar/voltar 5s nos Vídeos 3D</dd></div>
            </dl>
          </section>
          <section class="shortcuts-group">
            <h3>Simulados, Flashcards &amp; Revisão</h3>
            <dl>
              <div><dt><kbd>A</kbd>–<kbd>D</kbd> ou <kbd>1</kbd>–<kbd>4</kbd></dt><dd>Selecionar alternativa em questões objetivas</dd></div>
              <div><dt><kbd>↑</kbd> / <kbd>↓</kbd> e <kbd>X</kbd></dt><dd>Percorrer alternativas e descartar/riscar a alternativa focada</dd></div>
              <div><dt><kbd>←</kbd> / <kbd>→</kbd> ou <kbd>P</kbd> / <kbd>N</kbd></dt><dd>Questão ou flashcard anterior e próximo</dd></div>
              <div><dt><kbd>R</kbd> ou <kbd>Espaço</kbd></dt><dd>Revelar resposta em flashcards ou resposta mental</dd></div>
              <div><dt><kbd>1</kbd> / <kbd>2</kbd></dt><dd>Após revelar: marcar Dominei/Acertei (1) ou Revisar/Errei (2)</dd></div>
              <div><dt><kbd>H</kbd> / <kbd>T</kbd> / <kbd>F</kbd></dt><dd>Dica clínica (H), mostrar/ocultar miras (T) e marcar revisão (F)</dd></div>
            </dl>
          </section>
        </div>
      </div>
    `;
    const closeBtn = shortcutsModalEl.querySelector('#btn-close-shortcuts');
    closeBtn?.addEventListener('click', () => closeNativeModalDialog(shortcutsModalEl));
    openNativeModalDialog(shortcutsModalEl, { focusEl: closeBtn, invokerEl });
  }

  const guidedState = {
    active: false,
  };

  const panelState = {
    leftCollapsed: currentDeviceProfile.formFactor !== 'desktop',
    rightCollapsed: currentDeviceProfile.formFactor === 'tablet' && currentDeviceProfile.isPortrait,
    savedBeforeGuided: null,
    savedBeforeVideo: null,
  };

  const onboardingState = {
    guidedSeen: false,
    pharmaSeen: false,
  };

  function pulseSideToggleButtons() {
    if (sideTogglePulseTimer !== null) {
      window.clearTimeout(sideTogglePulseTimer);
      sideTogglePulseTimer = null;
    }
    toggleLeftPanelBtn?.classList.remove('is-reopen-pulse');
    toggleRightPanelBtn?.classList.remove('is-reopen-pulse');
    void toggleLeftPanelBtn?.offsetWidth;
    toggleLeftPanelBtn?.classList.add('is-reopen-pulse');
    toggleRightPanelBtn?.classList.add('is-reopen-pulse');
    sideTogglePulseTimer = window.setTimeout(() => {
      toggleLeftPanelBtn?.classList.remove('is-reopen-pulse');
      toggleRightPanelBtn?.classList.remove('is-reopen-pulse');
      sideTogglePulseTimer = null;
    }, 2400);
  }

  function setSheetSnap(nextSnap = 'peek') {
    const valid = nextSnap === 'half' || nextSnap === 'full' ? nextSnap : 'peek';
    sheetSnap = valid;
    if (inspectorEl) {
      inspectorEl.dataset.sheetSnap = valid;
    }
    if (sheetCycleBtnEl) {
      sheetCycleBtnEl.textContent =
        valid === 'peek' ? 'Expandir' : valid === 'half' ? 'Tela Cheia' : 'Recolher';
    }
    if (viewer && currentDeviceProfile.formFactor === 'phone' && !guidedState.active) {
      const obsPx =
        valid === 'peek'
          ? 74
          : valid === 'half'
          ? Math.round((window.innerHeight || 800) * 0.42)
          : 0;
      viewer.setBottomCardObstruction(obsPx);
    }
  }

  function closeMobileDrawerIfPhone() {
    if (currentDeviceProfile.formFactor === 'phone' && !panelState.leftCollapsed) {
      panelState.leftCollapsed = true;
      applyPanelCollapseUI();
    }
  }

  function openInspectorForDevice() {
    if (currentDeviceProfile.formFactor === 'phone') {
      if (sheetSnap === 'peek') setSheetSnap('half');
    } else if (currentDeviceProfile.formFactor === 'tablet') {
      panelState.leftCollapsed = true;
      panelState.rightCollapsed = false;
      applyPanelCollapseUI();
    }
  }

  function applyPanelCollapseUI() {
    appShellEl.classList.toggle('is-left-collapsed', panelState.leftCollapsed);
    appShellEl.classList.toggle('is-right-collapsed', panelState.rightCollapsed);
    const isPhoneDrawerOpen =
      currentDeviceProfile.formFactor === 'phone' && !panelState.leftCollapsed;
    if (viewportWrapEl) viewportWrapEl.inert = isPhoneDrawerOpen;
    if (inspectorEl) inspectorEl.inert = isPhoneDrawerOpen;
    if (mobileDrawerBackdropEl) {
      mobileDrawerBackdropEl.hidden = !isPhoneDrawerOpen;
    }
    if (currentDeviceProfile.formFactor === 'phone') {
      setSheetSnap(sheetSnap);
    } else if (viewer && !guidedState.active) {
      viewer.setBottomCardObstruction(0);
    }

    if (toggleLeftPanelBtn) {
      toggleLeftPanelBtn.innerHTML = panelState.leftCollapsed
        ? iconChevronRight({ size: 12 })
        : iconChevronLeft({ size: 12 });
      toggleLeftPanelBtn.classList.toggle('is-collapsed', panelState.leftCollapsed);
      toggleLeftPanelBtn.setAttribute('aria-expanded', String(!panelState.leftCollapsed));
      const leftLabel = panelState.leftCollapsed
        ? 'Abrir aba esquerda'
        : 'Retrair aba esquerda';
      toggleLeftPanelBtn.title = leftLabel;
      toggleLeftPanelBtn.setAttribute('aria-label', leftLabel);
    }
    if (toggleRightPanelBtn) {
      toggleRightPanelBtn.innerHTML = panelState.rightCollapsed
        ? iconChevronLeft({ size: 12 })
        : iconChevronRight({ size: 12 });
      toggleRightPanelBtn.classList.toggle('is-collapsed', panelState.rightCollapsed);
      toggleRightPanelBtn.setAttribute('aria-expanded', String(!panelState.rightCollapsed));
      const rightLabel = panelState.rightCollapsed
        ? 'Abrir aba direita'
        : 'Retrair aba direita';
      toggleRightPanelBtn.title = rightLabel;
      toggleRightPanelBtn.setAttribute('aria-label', rightLabel);
    }
  }

  function restorePanelsAfterGuided() {
    if (!panelState.savedBeforeGuided) return;
    panelState.leftCollapsed = panelState.savedBeforeGuided.leftCollapsed;
    panelState.rightCollapsed = panelState.savedBeforeGuided.rightCollapsed;
    panelState.savedBeforeGuided = null;
    applyPanelCollapseUI();
  }

  function restorePanelsAfterVideo() {
    if (!panelState.savedBeforeVideo) return;
    panelState.leftCollapsed = panelState.savedBeforeVideo.leftCollapsed;
    panelState.rightCollapsed = panelState.savedBeforeVideo.rightCollapsed;
    panelState.savedBeforeVideo = null;
    applyPanelCollapseUI();
  }

  applyPanelCollapseUI();

  toggleLeftPanelBtn?.addEventListener(
    'click',
    () => {
      soundEngine.playUiClick();
      panelState.leftCollapsed = !panelState.leftCollapsed;
      if (currentDeviceProfile.formFactor === 'tablet' && !panelState.leftCollapsed) {
        panelState.rightCollapsed = true;
      }
      applyPanelCollapseUI();
    },
    { signal }
  );

  toggleRightPanelBtn?.addEventListener(
    'click',
    () => {
      soundEngine.playUiClick();
      panelState.rightCollapsed = !panelState.rightCollapsed;
      if (currentDeviceProfile.formFactor === 'tablet' && !panelState.rightCollapsed) {
        panelState.leftCollapsed = true;
      }
      applyPanelCollapseUI();
    },
    { signal }
  );

  mobileMenuBtnEl?.addEventListener(
    'click',
    () => {
      soundEngine.playUiClick();
      panelState.leftCollapsed = !panelState.leftCollapsed;
      applyPanelCollapseUI();
    },
    { signal }
  );

  mobileDrawerBackdropEl?.addEventListener(
    'click',
    () => {
      panelState.leftCollapsed = true;
      applyPanelCollapseUI();
    },
    { signal }
  );

  sheetCycleBtnEl?.addEventListener(
    'click',
    (e) => {
      e.stopPropagation();
      const next = sheetSnap === 'peek' ? 'half' : sheetSnap === 'half' ? 'full' : 'peek';
      setSheetSnap(next);
    },
    { signal }
  );

  // Bottom sheet vertical drag gesture on phone
  let sheetDragState = null;
  sheetGrabberEl?.addEventListener(
    'pointerdown',
    (e) => {
      if (currentDeviceProfile.formFactor !== 'phone') return;
      if (e.target.closest('#btn-sheet-cycle')) return;
      sheetDragState = {
        pointerId: e.pointerId,
        startY: e.clientY,
        startHeight: inspectorEl.getBoundingClientRect().height,
        moved: false,
      };
      inspectorEl.classList.add('is-dragging');
      sheetGrabberEl.setPointerCapture?.(e.pointerId);
    },
    { signal }
  );
  sheetGrabberEl?.addEventListener(
    'pointermove',
    (e) => {
      if (!sheetDragState || sheetDragState.pointerId !== e.pointerId) return;
      const dy = sheetDragState.startY - e.clientY;
      if (Math.abs(dy) > 6) sheetDragState.moved = true;
      const vh = window.innerHeight || 800;
      const clampedH = Math.max(72, Math.min(vh * 0.9, sheetDragState.startHeight + dy));
      inspectorEl.style.height = `${Math.round(clampedH)}px`;
    },
    { signal }
  );
  const finishSheetDrag = (e) => {
    if (!sheetDragState || sheetDragState.pointerId !== e.pointerId) return;
    inspectorEl.classList.remove('is-dragging');
    const finalH = inspectorEl.getBoundingClientRect().height;
    const vh = window.innerHeight || 800;
    inspectorEl.style.height = '';
    if (!sheetDragState.moved) {
      setSheetSnap(sheetSnap === 'peek' ? 'half' : sheetSnap === 'half' ? 'full' : 'peek');
    } else if (finalH < vh * 0.25) {
      setSheetSnap('peek');
    } else if (finalH < vh * 0.67) {
      setSheetSnap('half');
    } else {
      setSheetSnap('full');
    }
    sheetDragState = null;
  };
  sheetGrabberEl?.addEventListener('pointerup', finishSheetDrag, { signal });
  sheetGrabberEl?.addEventListener('pointercancel', finishSheetDrag, { signal });

  const studyState = {
    active: false,
    savedLabelMode: 'hover',
    targetSid: null,
    revealed: false,
    studySubmode: 'recognize', // 'recognize' | 'click3d'
    click3dResult: null,
  };

  const basesState = {
    loaded: false,
    axesData: null,
    activeAxis: null,
    selectedAnxietySyndromeId: null,
    selectedMonoamineId: null,
    selectedMouseDrugId: null,
    selectedNuggetsStageId: null,
    selectedSchizoPathwayId: null,
    selectedSchizoNtId: null,
    selectedAggressionTypeId: null,
    selectedTpMirrorId: null,
    selectedBpdDomainId: null,
    selectedHpaPathologyId: null,
    renderedSubmodeKey: '',
  };

  const interventionState = {
    compareBasal: false,
    resetNotice: null,
  };

  const tusState = {
    selectedSubstanceId: null,
  };

  const clusterState = {
    selectedTpId: null,
  };

  const appState = {
    mode: 'bases', // 'bases' | 'dsm' | 'videos'
    msub: 'nb1_anatomia',
    mlayer: 'cpf_controle',
    video: 'esquizofrenia',
    sub: 'free',
    ventriclesOnly: false,
    view: 'anterolateral',
    hemi: 'both',
    labels: 'hover',
    struct: null,
    drug: null,
    mri: 'off',
    mriPlane: 'axial',
    mriMode: 'split',
    mriSlice: null,
    mriOpacity: 0.85,
    mriBrightness: 1.0,
    mriContrast: 1.0,
    mriCutStructures: true,
    mriFlipCut: false,
  };

  function getEffectiveCentroids() {
    if ((appState.mode === 'bases' || appState.mode === 'videos') && viewer.allCentroids) {
      return viewer.allCentroids;
    }
    return loadedCentroids;
  }

  function getAnatomicalDisplayName(sid) {
    const centroidsMap = getEffectiveCentroids();
    return (
      activeSubmodule?.activeStudyCards?.[sid]?.anatomicalName ||
      activeSubmodule?.structureNameOverrides?.[sid] ||
      loadedGuidedStudy?.submodules?.[activeSubmodule?.pharmacologySubmoduleId || activeSubmodule?.id]?.activeStudyCards?.[sid]?.anatomicalName ||
      centroidsMap?.[sid]?.name ||
      sid
    );
  }

  function getBasesAxesList() {
    return basesState.axesData?.axes || basesState.axesData?.roteiros || [];
  }

  function findBasesSubmoduleById(subId) {
    for (const axis of getBasesAxesList()) {
      const sub = (axis.submodules || []).find((s) => s.id === subId);
      if (sub) return { axis, submodule: sub };
    }
    return null;
  }

  function syncTopModeUI() {
    if (topModeBarEl) {
      topModeBarEl.querySelectorAll('.top-mode-btn').forEach((btn) => {
        const active = btn.dataset.appMode === appState.mode;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-selected', String(active));
      });
      wireRovingFocusGroup(topModeBarEl, '.top-mode-btn', {
        focusgroupValue: 'tablist wrap',
      });
    }
    syncAppDocumentTitle();
    const submodes = Array.isArray(activeSubmodule?.submodes) ? activeSubmodule.submodes : [];
    const showSubmodeBar = appState.mode === 'bases' && submodes.length > 0;
    if (basesSubmodeBarEl) {
      basesSubmodeBarEl.hidden = !showSubmodeBar;
      if (!showSubmodeBar && basesSubmodePillsEl) {
        basesSubmodePillsEl.hidden = true;
        basesSubmodeTriggerEl?.setAttribute('aria-expanded', 'false');
      }
      if (showSubmodeBar && basesSubmodePillsEl) {
        const subKey = `${activeSubmodule.id}:${submodes.map((s) => s.id).join(',')}`;
        if (basesState.renderedSubmodeKey !== subKey) {
          basesState.renderedSubmodeKey = subKey;
          basesSubmodePillsEl.innerHTML = submodes
            .map(
              (s) =>
                `<button type="button" class="bases-sub-btn" data-mlayer="${s.id}">${s.label}</button>`
            )
            .join('');
          basesSubmodePillsEl.hidden = true;
          basesSubmodeTriggerEl?.setAttribute('aria-expanded', 'false');
        }
        const activeIdx = Math.max(
          0,
          submodes.findIndex((s) => s.id === appState.mlayer)
        );
        const activeSub = submodes[activeIdx] || submodes[0];
        const cleanLabel = String(activeSub?.label || '').replace(/^\d+\.\s*/, '');
        if (basesSubmodeTriggerTagEl) {
          basesSubmodeTriggerTagEl.textContent = `Camada ${activeIdx + 1}/${submodes.length}`;
        }
        if (basesSubmodeTriggerLabelEl) {
          basesSubmodeTriggerLabelEl.textContent = cleanLabel || activeSub?.label || 'Camadas';
        }
      }
      basesSubmodeBarEl.querySelectorAll('.bases-sub-btn').forEach((btn) => {
        btn.classList.toggle('is-active', btn.dataset.mlayer === appState.mlayer);
      });
    }
  }

  function syncUrl() {
    writeHashState(appState);
  }

  function clearHoverTooltip() {
    hoverTooltipEl.hidden = true;
    hoverTooltipEl.textContent = '';
  }

  function findSubmoduleById(subId) {
    const chapters = loadedChaptersData?.chapters || loadedChaptersData?.problems || [];
    if (!subId || subId === 'free') return null;
    for (const chapter of chapters) {
      const sub = (chapter.submodules || []).find((s) => s.id === subId);
      if (sub) return { chapter, submodule: sub };
    }
    return null;
  }

  function getActiveStudyStructureIds() {
    if (Array.isArray(activeSubmodule?.submodes) && activeSubmodule.submodes.length > 0) {
      const submode = appState.mlayer || activeSubmodule.submodes[0]?.id;
      return activeSubmodule.submodeStructures?.[submode] || activeSubmodule.structures;
    }
    if (activeSubmodule) return activeSubmodule.studyPriorityIds || activeSubmodule.structures;
    if (appState.ventriclesOnly) return [...VENTRICULAR_IDS];
    return Object.keys(loadedCentroids || {}).filter((k) => k !== 'cortex_glass' && k !== 'brainstem_ref');
  }

  function syncOverviewBottomBar() {
    if (overviewBottomBarEl) {
      overviewBottomBarEl.hidden = true;
    }
    viewportWrapEl.classList.remove('has-overview-bar');
  }

  function toggleVentriclesOnly() {
    if (activeSubmodule) return;
    const toggleStruct = sidebarEl.querySelector('#toggle-structures');
    if (toggleStruct && !toggleStruct.checked) {
      toggleStruct.checked = true;
      viewer.setLayerVisible('structures', true);
    }

    appState.ventriclesOnly = !appState.ventriclesOnly;
    appState.struct = null;
    clearHoverTooltip();

    if (studyState.active) {
      studyState.targetSid = null;
      studyState.revealed = false;
      studyState.click3dResult = null;
      viewer.setStudyTarget(null, {
        hideAllLabels: appState.mode === 'bases' && studyState.studySubmode === 'click3d',
      });
    }

    viewer.setFreeOverview({
      animateCamera: true,
      ventriclesOnly: appState.ventriclesOnly,
    });
    syncOverviewBottomBar();
    renderInspector(null);
    if (appState.mri !== 'off' && appState.mriMode === 'split') {
      refreshMri();
    }
    syncUrl();
  }

  ventriclesOnlyBtnEl?.addEventListener(
    'click',
    () => {
      toggleVentriclesOnly();
    },
    { signal }
  );

  function getSubmoduleInterventions(subId = activeSubmodule?.id) {
    const pharmaKey = activeSubmodule?.pharmacologySubmoduleId || subId;
    if (!pharmaKey || !loadedPharmacology?.submodules?.[pharmaKey]) return [];
    return loadedPharmacology.submodules[pharmaKey].interventions || [];
  }

  function getSubmoduleDysregulation(subId = activeSubmodule?.id) {
    const pharmaKey = activeSubmodule?.pharmacologySubmoduleId || subId;
    if (!pharmaKey || !loadedPharmacology?.submodules?.[pharmaKey]) return [];
    return loadedPharmacology.submodules[pharmaKey].neurotransmitterDysregulation || [];
  }

  function getActiveIntervention() {
    if (!activeSubmodule || !appState.drug) return null;
    return getSubmoduleInterventions(activeSubmodule.id).find((item) => item.id === appState.drug) || null;
  }

  function applyInterventionState() {
    const activeDrug = getActiveIntervention();
    if (!activeDrug) {
      appState.drug = null;
      interventionState.compareBasal = false;
    }
    viewer.setIntervention(activeDrug, { compareBasal: interventionState.compareBasal });
    sidebar?.updateLegend(activeSubmodule, activeDrug, interventionState.compareBasal);
    updateViewportPathwayLegend();
  }

  function syncOnboardingHints() {
    const hasSub = Boolean(activeSubmodule);
    inspector.setOnboardingHints({
      pulseOverviewPharma: !hasSub,
      pulseGuidedBtn: hasSub && !onboardingState.guidedSeen,
      pulsePharmaBox: hasSub && !onboardingState.pharmaSeen,
    });
  }

  const PATHWAY_TYPE_SHORT_LABELS = {
    dopamine: 'Dopamina (DA)',
    serotonin: 'Serotonina (5-HT)',
    noradrenaline: 'Noradrenalina (NA)',
    glutamate_excitatory: 'Glutamato (Glu)',
    gaba_inhibitory: 'GABA (Inibitório)',
    hpa_endocrine: 'Eixo Neuroendócrino',
  };

  function openSidebarPathwaysTab() {
    if (panelState.leftCollapsed) {
      panelState.leftCollapsed = false;
      if (currentDeviceProfile.formFactor === 'tablet') {
        panelState.rightCollapsed = true;
      }
      applyPanelCollapseUI();
    }
    const legendAcc = sidebarEl.querySelector('#legend-section');
    if (legendAcc && !legendAcc.hidden) {
      legendAcc.open = true;
      legendAcc.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      legendAcc.classList.remove('is-flash-focus');
      void legendAcc.offsetWidth;
      legendAcc.classList.add('is-flash-focus');
      window.setTimeout(() => legendAcc.classList.remove('is-flash-focus'), 1400);
    }
  }

  function autoRevealPathwaysOnDrugSelect() {
    if (currentDeviceProfile.formFactor !== 'desktop' || panelState.leftCollapsed) return;
    const legendAcc = sidebarEl.querySelector('#legend-section');
    if (legendAcc && !legendAcc.hidden) {
      legendAcc.open = true;
      legendAcc.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      legendAcc.classList.remove('is-flash-focus');
      void legendAcc.offsetWidth;
      legendAcc.classList.add('is-flash-focus');
      window.setTimeout(() => legendAcc.classList.remove('is-flash-focus'), 1400);
    }
  }

  function updateViewportPathwayLegend() {
    syncDissectDockVisibility();
    if (!viewportPathwayLegendEl) return;
    if (
      studyState.active ||
      guidedState.active ||
      appState.mode === 'videos' ||
      !activeSubmodule?.pathways?.length
    ) {
      viewportPathwayLegendEl.hidden = true;
      viewportPathwayLegendEl.innerHTML = '';
      viewportWrapEl.classList.remove('has-pathway-legend');
      return;
    }

    const activeDrug = getActiveIntervention();
    const overrideMap = new Map(
      (activeDrug?.pathwayOverrides || []).map((ov) => [ov.pathwayName, ov])
    );
    const palette = loadedChaptersData?.pathwayPalette || {};
    const typesSeen = new Map();

    activeSubmodule.pathways.forEach((pw) => {
      const ov = overrideMap.get(pw.name);
      if (pw.hiddenWhenBasal && !ov) return;
      const typeKey = pw.type || 'dopamine';
      if (!typesSeen.has(typeKey)) {
        const color = pw.color || palette[typeKey] || '#00D4FF';
        const label =
          PATHWAY_TYPE_SHORT_LABELS[typeKey] ||
          PATHWAY_TYPE_LABELS[typeKey] ||
          pw.typeLabel ||
          typeKey;
        typesSeen.set(typeKey, { color, label });
      }
    });

    if (typesSeen.size === 0) {
      viewportPathwayLegendEl.hidden = true;
      viewportPathwayLegendEl.innerHTML = '';
      viewportWrapEl.classList.remove('has-pathway-legend');
      return;
    }

    viewportPathwayLegendEl.hidden = false;
    viewportWrapEl.classList.add('has-pathway-legend');
    viewportPathwayLegendEl.classList.toggle('is-expanded', viewportLegendExpanded);

    const dotsPreview = Array.from(typesSeen.values())
      .slice(0, 4)
      .map((item) => `<span class="vpl-dot" style="background:${item.color}"></span>`)
      .join('');

    const expandedHtml = viewportLegendExpanded
      ? `
        <div class="vpl-body">
          <div class="vpl-row vpl-types">
            ${Array.from(typesSeen.values())
              .map(
                (item) =>
                  `<span class="vpl-item"><span class="vpl-dot" style="background:${item.color}"></span>${item.label}</span>`
              )
              .join('')}
          </div>
          <div class="vpl-row vpl-actions">
            <button type="button" class="vpl-open-sidebar-btn" id="btn-vpl-open-sidebar">
              ${iconActivity({ size: 12 })}
              <span>Abrir Aba Lateral de Vias</span>
              ${iconChevronRight({ size: 12 })}
            </button>
          </div>
        </div>
      `
      : '';

    viewportPathwayLegendEl.innerHTML = `
      <button type="button" class="vpl-toggle" id="btn-vpl-toggle" aria-expanded="${viewportLegendExpanded}">
        <span class="vpl-preview-dots">${dotsPreview}</span>
        <span>Legenda das Vias</span>
        <span class="vpl-chevron">${viewportLegendExpanded ? '▾' : '▴'}</span>
      </button>
      ${expandedHtml}
    `;

    viewportPathwayLegendEl.querySelector('#btn-vpl-toggle')?.addEventListener('click', () => {
      viewportLegendExpanded = !viewportLegendExpanded;
      updateViewportPathwayLegend();
    });
    viewportPathwayLegendEl.querySelector('#btn-vpl-open-sidebar')?.addEventListener('click', () => {
      openSidebarPathwaysTab();
    });
  }

  function clearInterventionForExclusiveMode(modeLabel) {
    if (!appState.drug) return;
    appState.drug = null;
    interventionState.compareBasal = false;
    interventionState.resetNotice = `Simulador retornado para Basal ao ativar ${modeLabel}.`;
    applyInterventionState();
    syncUrl();
  }

  function resolveVideoContextSubmodule() {
    const subId = videoPlayer?.getCurrentContextSubmoduleId?.();
    if (!subId) return { chapter: null, submodule: null };
    const found = findSubmoduleById(subId);
    if (found) return found;
    const axesObj = viewer.neuroBases || basesState.axesData;
    if (axesObj && !basesState.axesData) {
      basesState.axesData = axesObj;
    }
    const basesFound = findBasesSubmoduleById(subId);
    if (basesFound) {
      return { chapter: basesFound.axis, submodule: basesFound.submodule };
    }
    return { chapter: null, submodule: null };
  }

  function syncBottomSheetTitle(selectionUserData = null) {
    if (!sheetTitleEl) return;
    if (studyState.active) {
      sheetTitleEl.textContent = studyState.revealed && studyState.targetSid
        ? getAnatomicalDisplayName(studyState.targetSid)
        : 'Estudo Ativo (Sem Spoiler)';
      return;
    }
    const drug = getActiveIntervention();
    if (selectionUserData?.kind === 'structure' || selectionUserData?.kind === 'tract') {
      sheetTitleEl.textContent = getAnatomicalDisplayName(selectionUserData.id) || selectionUserData.name;
    } else if (selectionUserData?.kind === 'pathway') {
      sheetTitleEl.textContent = selectionUserData.name || 'Via Neural';
    } else if (drug) {
      sheetTitleEl.textContent = drug.name;
    } else if (activeSubmodule) {
      sheetTitleEl.textContent = activeSubmodule.label;
    } else {
      sheetTitleEl.textContent = 'Exploração Livre · NeuroPsiq 3D';
    }
  }

  function renderInspector(selectionUserData = null) {
    syncBottomSheetTitle(selectionUserData);
    const centroidsMap = getEffectiveCentroids();
    const hasBasesLayers =
      appState.mode === 'bases' &&
      Array.isArray(activeSubmodule?.submodes) &&
      activeSubmodule.submodes.length > 0;
    inspector.setBasesLayerContext(
      hasBasesLayers
        ? { submodes: activeSubmodule.submodes, activeLayerId: appState.mlayer }
        : null
    );
    if (appState.mode === 'videos' && videoPlayer) {
      const ctx = resolveVideoContextSubmodule();
      const ctxSub = ctx.submodule || activeSubmodule;
      const ctxChap = ctx.chapter || activeChapter;
      const axesObj = viewer.neuroBases || basesState.axesData;
      inspector.showSelection(selectionUserData, ctxChap, ctxSub, centroidsMap, {
        isGuidedActive: false,
        isStudyActive: false,
        ventriclesOnly: false,
        guidedStudy: loadedGuidedStudy,
        interventions: ctxSub ? getSubmoduleInterventions(ctxSub.id) : [],
        neurotransmitterDysregulation: ctxSub ? getSubmoduleDysregulation(ctxSub.id) : [],
        hcpProvenance: viewer.fiberTractRenderer?.getProvenance?.() || null,
        isVideoMode: true,
        basesAxes: axesObj,
      });
      return;
    }
    if (studyState.active) {
      const hasSubmodes = Array.isArray(activeSubmodule?.submodes) && activeSubmodule.submodes.length > 0;
      inspector.showActiveStudy({
        activeProblem: activeChapter,
        activeSubmodule,
        centroids: centroidsMap,
        guidedStudy: loadedGuidedStudy,
        targetSid: studyState.targetSid,
        revealed: studyState.revealed,
        ventriclesOnly: appState.ventriclesOnly,
        appMode: appState.mode,
        studySubmode: studyState.studySubmode,
        click3dResult: studyState.click3dResult,
        overrideStructureIds: hasSubmodes ? getActiveStudyStructureIds() : null,
      });
      return;
    }
    inspector.showSelection(selectionUserData, activeChapter, activeSubmodule, centroidsMap, {
      isGuidedActive: guidedState.active,
      isStudyActive: false,
      ventriclesOnly: appState.ventriclesOnly,
      guidedStudy: loadedGuidedStudy,
      selectedSubstanceId: tusState.selectedSubstanceId,
      selectedTpId: clusterState.selectedTpId,
      interventions: activeSubmodule ? getSubmoduleInterventions(activeSubmodule.id) : [],
      neurotransmitterDysregulation: activeSubmodule
        ? getSubmoduleDysregulation(activeSubmodule.id)
        : [],
      activeIntervention: getActiveIntervention(),
      isComparingBasal: interventionState.compareBasal,
      resetNotice: interventionState.resetNotice,
      basesSubmode: appState.mlayer,
      selectedAnxietySyndromeId: basesState.selectedAnxietySyndromeId,
      selectedMonoamineId: basesState.selectedMonoamineId,
      selectedMouseDrugId: basesState.selectedMouseDrugId,
      selectedNuggetsStageId: basesState.selectedNuggetsStageId,
      selectedSchizoPathwayId: basesState.selectedSchizoPathwayId,
      selectedSchizoNtId: basesState.selectedSchizoNtId,
      selectedAggressionTypeId: basesState.selectedAggressionTypeId,
      selectedTpMirrorId: basesState.selectedTpMirrorId,
      selectedBpdDomainId: basesState.selectedBpdDomainId,
      selectedHpaPathologyId: basesState.selectedHpaPathologyId,
      hcpProvenance: viewer.fiberTractRenderer?.getProvenance?.() || null,
      basesAxes: viewer.neuroBases || basesState.axesData,
    });
  }

  function clearBasesInteractiveSelectors() {
    basesState.selectedAnxietySyndromeId = null;
    basesState.selectedMonoamineId = null;
    basesState.selectedMouseDrugId = null;
    basesState.selectedNuggetsStageId = null;
    basesState.selectedSchizoPathwayId = null;
    basesState.selectedSchizoNtId = null;
    basesState.selectedAggressionTypeId = null;
    basesState.selectedTpMirrorId = null;
    basesState.selectedBpdDomainId = null;
    basesState.selectedHpaPathologyId = null;
  }

  function applyBasesSelectorFocus(stateField, itemOrNull) {
    if (!activeSubmodule || studyState.active) return;
    if (guidedState.active) exitGuidedMode();
    if (appState.drug) {
      appState.drug = null;
      interventionState.compareBasal = false;
      interventionState.resetNotice = null;
      applyInterventionState();
      syncUrl();
    }
    clearBasesInteractiveSelectors();
    if (itemOrNull) {
      if (!viewer.layers.structures) {
        viewer.setLayerVisible('structures', true);
        const cb = sidebarEl.querySelector('#toggle-structures');
        if (cb) cb.checked = true;
      }
      if (!viewer.layers.pathways) {
        viewer.setLayerVisible('pathways', true);
        const cb = sidebarEl.querySelector('#toggle-pathways');
        if (cb) cb.checked = true;
      }
      basesState[stateField] = itemOrNull.id;
      appState.struct = null;
      viewer.selectedObject = null;
      sidebar?.setSelectedPathwayUI(null);
      viewer.setGuidedStepFocus({
        structureIds: itemOrNull.highlightStructures || [],
        pathwayNames: itemOrNull.highlightPathways || [],
        cameraPreset: null,
        animateCamera: false,
      });
    } else {
      viewer.clearGuidedStepFocus();
    }
    renderInspector(null);
    refreshMriIfSplit();
  }

  function enterStudyMode() {
    if (studyState.active) return;
    if (guidedState.active) {
      exitGuidedMode();
    }
    if (
      tusState.selectedSubstanceId ||
      clusterState.selectedTpId ||
      basesState.selectedAnxietySyndromeId ||
      basesState.selectedMonoamineId ||
      basesState.selectedMouseDrugId ||
      basesState.selectedNuggetsStageId ||
      basesState.selectedSchizoPathwayId ||
      basesState.selectedSchizoNtId ||
      basesState.selectedAggressionTypeId ||
      basesState.selectedTpMirrorId ||
      basesState.selectedBpdDomainId ||
      basesState.selectedHpaPathologyId
    ) {
      tusState.selectedSubstanceId = null;
      clusterState.selectedTpId = null;
      clearBasesInteractiveSelectors();
      viewer.clearGuidedStepFocus();
    }
    clearInterventionForExclusiveMode('Estudo Ativo (Sem Spoiler)');

    studyState.savedLabelMode = appState.labels;
    studyState.active = true;
    studyState.targetSid = null;
    studyState.revealed = false;
    studyState.click3dResult = null;
    if (appState.mode !== 'bases') {
      studyState.studySubmode = 'recognize';
    }

    const isClick3d = appState.mode === 'bases' && studyState.studySubmode === 'click3d';
    clearHoverTooltip();
    hideTouchDisambig?.();
    sidebar?.setSpoilerMask(true);
    mriSplitView.setSpoilerMask(true);
    viewer.setStudyMaskActive(true, { hideAllLabels: isClick3d });
    syncMasteryAndDailyUI();
    updateViewportPathwayLegend();
    renderInspector();
    refreshMriIfSplit();
  }

  function exitStudyMode() {
    if (!studyState.active) return;
    studyState.active = false;
    studyState.targetSid = null;
    studyState.revealed = false;
    studyState.click3dResult = null;

    clearHoverTooltip();
    sidebar?.setSpoilerMask(false);
    mriSplitView.setSpoilerMask(false);
    viewer.setStudyMaskActive(false);
    syncMasteryAndDailyUI();

    const restoredMode = studyState.savedLabelMode || appState.labels || 'hover';
    appState.labels = restoredMode;
    viewer.setLabelMode(restoredMode);
    sidebar?.setLabelModeUI(restoredMode);
    updateViewportPathwayLegend();
    renderInspector(null);
    refreshMriIfSplit();
  }

  const guidedTourBar = new GuidedTourBar(guidedBarEl, {
    onStepChange: (step) => {
      if (
        appState.mode === 'bases' &&
        Array.isArray(activeSubmodule?.submodes) &&
        activeSubmodule.submodes.length > 0 &&
        step.submode
      ) {
        applyBasesLayer(step.submode, { animateCamera: false, clearSelection: true });
      }
      viewer.setGuidedStepFocus({
        structureIds: step.highlightStructures || step.structureIds || [],
        pathwayNames: step.highlightPathways || step.pathwayNames || [],
        cameraPreset: step.cameraPreset,
        animateCamera: true,
      });
      refreshMriIfSplit();
    },
    onSubstanceHighlight: (sub) => {
      if (!sub) return;
      viewer.setGuidedStepFocus({
        structureIds: sub.highlightStructures || [],
        pathwayNames: sub.highlightPathways || [],
        cameraPreset: null,
        animateCamera: false,
      });
      refreshMriIfSplit();
    },
    onClusterTpHighlight: (tp) => {
      if (!tp) return;
      viewer.setGuidedStepFocus({
        structureIds: tp.highlightStructures || [],
        pathwayNames: tp.highlightPathways || [],
        cameraPreset: null,
        animateCamera: false,
      });
      refreshMriIfSplit();
    },
    onLayoutChange: ({ active, expanded, heightPx, adjustZoom }) => {
      viewportWrapEl.classList.toggle('has-guided-card', Boolean(active && expanded));
      viewer.setGuidedViewportObstruction(heightPx, {
        expanded: Boolean(active && expanded),
        adjustZoom: Boolean(adjustZoom),
      });
    },
    onExit: () => {
      guidedState.active = false;
      restorePanelsAfterGuided();
      viewportWrapEl.classList.remove('has-guided-card');
      viewer.setGuidedViewportObstruction(0, { expanded: false, adjustZoom: true });
      viewer.clearGuidedStepFocus();
      updateViewportPathwayLegend();
      renderInspector(viewer.selectedObject?.userData || null);
      refreshMriIfSplit();
    },
  });

  function startGuidedMode() {
    if (!activeSubmodule) return;
    if (studyState.active) {
      exitStudyMode();
    }
    clearInterventionForExclusiveMode('Aula Guiada');
    viewer.resetDissection();
    onboardingState.guidedSeen = true;
    syncOnboardingHints();

    if (!panelState.savedBeforeGuided) {
      panelState.savedBeforeGuided = {
        leftCollapsed: panelState.leftCollapsed,
        rightCollapsed: panelState.rightCollapsed,
      };
    }
    panelState.leftCollapsed = true;
    panelState.rightCollapsed = true;
    applyPanelCollapseUI();
    pulseSideToggleButtons();

    // Ensure structures & pathways layers are enabled during guided lesson
    if (!viewer.layers.structures) {
      viewer.setLayerVisible('structures', true);
      const cb = sidebarEl.querySelector('#toggle-structures');
      if (cb) cb.checked = true;
    }
    if (!viewer.layers.pathways) {
      viewer.setLayerVisible('pathways', true);
      const cb = sidebarEl.querySelector('#toggle-pathways');
      if (cb) cb.checked = true;
    }

    const isBasesSub = Boolean(appState.mode === 'bases' && activeSubmodule?.guidedSteps);
    const subGuide = isBasesSub
      ? {
          guidedSteps: activeSubmodule.guidedSteps || [],
          preparationNotice: null,
        }
      : loadedGuidedStudy?.submodules?.[activeSubmodule.id] || {
          guidedSteps: [],
          preparationNotice: 'Percurso guiado em preparação.',
        };

    tusState.selectedSubstanceId = null;
    clusterState.selectedTpId = null;
    clearBasesInteractiveSelectors();
    guidedState.active = true;
    updateViewportPathwayLegend();
    renderInspector(null);
    guidedTourBar.open({
      submoduleId: activeSubmodule.id,
      submoduleLabel: activeSubmodule.label,
      steps: subGuide.guidedSteps || [],
      preparationNotice: subGuide.preparationNotice,
      substanceComparison: subGuide.substanceComparison || null,
      clusterComparison:
        subGuide.clusterComparison ||
        (activeSubmodule.enableClusterTpSelector
          ? loadedGuidedStudy?.submodules?.outros_tp?.clusterComparison
          : null) ||
        null,
    });
  }

  function exitGuidedMode() {
    if (!guidedState.active) return;
    guidedState.active = false;
    restorePanelsAfterGuided();
    guidedTourBar.close(false);
    viewer.clearGuidedStepFocus();
    updateViewportPathwayLegend();
    renderInspector(viewer.selectedObject?.userData || null);
    refreshMriIfSplit();
  }

  const inspector = new InspectorPanel(inspectorContentEl, {
    onInspectStructure: (sid) => {
      if (appState.mode === 'videos' && videoPlayer) {
        videoPlayer.focusItemFromChip('structure', sid);
        return;
      }
      if (studyState.active) return;
      appState.struct = sid;
      syncUrl();
      viewer.selectStructureById(sid);
      refreshMriIfSplit();
    },
    onInspectPathway: (idx) => {
      if (studyState.active) return;
      appState.struct = null;
      syncUrl();
      viewer.selectPathwayByIndex(idx);
      refreshMriIfSplit();
    },
    onHoverFocus: (focusSpec) => {
      if (studyState.active) return;
      viewer.setExternalFocus(focusSpec);
    },
    onStartGuided: () => {
      soundEngine.playUiClick();
      if (guidedState.active) {
        exitGuidedMode();
      } else {
        startGuidedMode();
      }
    },
    onToggleStudy: () => {
      soundEngine.playUiClick();
      if (studyState.active) {
        exitStudyMode();
      } else {
        enterStudyMode();
      }
    },
    onSelectBasesLayer: (layerId) => {
      if (
        appState.mode !== 'bases' ||
        !Array.isArray(activeSubmodule?.submodes) ||
        activeSubmodule.submodes.length === 0
      ) {
        return;
      }
      soundEngine.playTabSwitch();
      applyBasesLayer(layerId, { animateCamera: true, clearSelection: true });
    },
    onStudyDrawNext: () => {
      if (!studyState.active) return;
      if (!viewer.layers.structures) {
        viewer.setLayerVisible('structures', true);
        const cb = sidebarEl.querySelector('#toggle-structures');
        if (cb) cb.checked = true;
      }
      const subId = activeSubmodule?.id || 'free';
      const allIds = getActiveStudyStructureIds();
      const visibleIds = allIds.filter((sid) => viewer.hasVisibleUndissectedMesh(sid));
      const candidateIds = visibleIds.length > 0 ? visibleIds : allIds;
      const nextSid = pickNextUnmasteredStructure(subId, candidateIds, studyState.targetSid);
      if (!nextSid) return;
      if (!viewer.hasVisibleUndissectedMesh(nextSid)) {
        viewer.resetDissection();
      }
      studyState.targetSid = nextSid;
      studyState.revealed = false;
      studyState.click3dResult = null;
      const isClick3d = appState.mode === 'bases' && studyState.studySubmode === 'click3d';
      viewer.setStudyTarget(nextSid, {
        revealed: false,
        pulse: !isClick3d,
        animateCamera: !isClick3d,
        hideAllLabels: isClick3d,
        selectMesh: !isClick3d,
      });
      renderInspector();
      refreshMriIfSplit();
    },
    onStudyPickChip: (sid) => {
      if (!studyState.active || !sid) return;
      const isClick3d = appState.mode === 'bases' && studyState.studySubmode === 'click3d';
      if (isClick3d) return;
      studyState.targetSid = sid;
      studyState.revealed = false;
      studyState.click3dResult = null;
      viewer.setStudyTarget(sid, { revealed: false, pulse: false, animateCamera: true });
      renderInspector();
      refreshMriIfSplit();
    },
    onStudyReveal: () => {
      if (!studyState.active || !studyState.targetSid) return;
      studyState.revealed = true;
      const anatomicalName = getAnatomicalDisplayName(studyState.targetSid);
      viewer.setStudyTarget(studyState.targetSid, {
        revealed: true,
        pulse: false,
        animateCamera: false,
        anatomicalName,
      });
      renderInspector();
      refreshMriIfSplit();
    },
    onStudyChangeMode: (nextMode) => {
      if (!studyState.active || appState.mode !== 'bases') return;
      studyState.studySubmode = nextMode === 'click3d' ? 'click3d' : 'recognize';
      studyState.targetSid = null;
      studyState.revealed = false;
      studyState.click3dResult = null;
      const isClick3d = studyState.studySubmode === 'click3d';
      viewer.setStudyMaskActive(true, { hideAllLabels: isClick3d });
      renderInspector();
      refreshMriIfSplit();
    },
    onStudyClick3dReveal: () => {
      if (!studyState.active || !studyState.targetSid) return;
      studyState.revealed = true;
      studyState.click3dResult = { status: 'revealed' };
      const anatomicalName = getAnatomicalDisplayName(studyState.targetSid);
      viewer.setStudyTarget(studyState.targetSid, {
        revealed: true,
        pulse: true,
        animateCamera: true,
        anatomicalName,
        hideAllLabels: true,
        selectMesh: true,
      });
      renderInspector();
      refreshMriIfSplit();
    },
    onStudyMarkStatus: (status) => {
      if (!studyState.active || !studyState.targetSid) return;
      if (status === 'dominei') {
        soundEngine.playAnswerCorrect();
      } else {
        soundEngine.playAnswerWrong();
      }
      const subId = activeSubmodule?.id || 'free';
      setStructureStudyStatus(subId, studyState.targetSid, status);
      syncMasteryAndDailyUI();
      renderInspector();
    },
    onStudyReset: () => {
      if (!studyState.active) return;
      const subId = activeSubmodule?.id || 'free';
      resetSubmoduleStudy(subId);
      studyState.targetSid = null;
      studyState.revealed = false;
      studyState.click3dResult = null;
      viewer.setStudyTarget(null, {
        hideAllLabels: appState.mode === 'bases' && studyState.studySubmode === 'click3d',
      });
      syncMasteryAndDailyUI();
      renderInspector();
    },
    onToggleVentriclesOnly: () => {
      toggleVentriclesOnly();
    },
    onSelectIntervention: (drugIdOrNull) => {
      if (!activeSubmodule || studyState.active) return;
      onboardingState.pharmaSeen = true;
      syncOnboardingHints();
      if (guidedState.active) {
        exitGuidedMode();
      }
      if (!viewer.layers.structures) {
        viewer.setLayerVisible('structures', true);
        const cb = sidebarEl.querySelector('#toggle-structures');
        if (cb) cb.checked = true;
      }
      if (!viewer.layers.pathways) {
        viewer.setLayerVisible('pathways', true);
        const cb = sidebarEl.querySelector('#toggle-pathways');
        if (cb) cb.checked = true;
      }

      tusState.selectedSubstanceId = null;
      clusterState.selectedTpId = null;
      clearBasesInteractiveSelectors();
      viewer.clearGuidedStepFocus();
      appState.drug = drugIdOrNull || null;
      appState.struct = null;
      interventionState.compareBasal = false;
      interventionState.resetNotice = null;
      viewer.selectedObject = null;
      applyInterventionState();
      if (appState.drug) {
        autoRevealPathwaysOnDrugSelect();
      }
      soundEngine.playPharmaModulate(Boolean(appState.drug));
      renderInspector(null);
      syncUrl();
    },
    onSelectInterventionFromPathway: (drugIdOrNull, pathwayIndex) => {
      if (!activeSubmodule || studyState.active) return;
      onboardingState.pharmaSeen = true;
      syncOnboardingHints();
      if (guidedState.active) exitGuidedMode();
      if (!viewer.layers.structures) {
        viewer.setLayerVisible('structures', true);
        const cb = sidebarEl.querySelector('#toggle-structures');
        if (cb) cb.checked = true;
      }
      if (!viewer.layers.pathways) {
        viewer.setLayerVisible('pathways', true);
        const cb = sidebarEl.querySelector('#toggle-pathways');
        if (cb) cb.checked = true;
      }
      tusState.selectedSubstanceId = null;
      clusterState.selectedTpId = null;
      clearBasesInteractiveSelectors();
      viewer.clearGuidedStepFocus();
      appState.drug = drugIdOrNull || null;
      appState.struct = null;
      interventionState.compareBasal = false;
      interventionState.resetNotice = null;
      applyInterventionState();
      if (appState.drug) {
        autoRevealPathwaysOnDrugSelect();
      }
      soundEngine.playPharmaModulate(Boolean(appState.drug));
      if (typeof pathwayIndex === 'number' && pathwayIndex >= 0) {
        viewer.selectPathwayByIndex(pathwayIndex);
        sidebar?.setSelectedPathwayUI(pathwayIndex);
      } else {
        viewer.selectedObject = null;
        renderInspector(null);
      }
      syncUrl();
    },
    onOpenSidebarPathways: () => {
      openSidebarPathwaysTab();
    },
    onSelectSubstanceCompare: (subOrNull) => {
      if (!activeSubmodule || studyState.active) return;
      if (guidedState.active) {
        exitGuidedMode();
      }
      if (appState.drug) {
        appState.drug = null;
        interventionState.compareBasal = false;
        interventionState.resetNotice = null;
        applyInterventionState();
        syncUrl();
      }
      if (subOrNull) {
        if (!viewer.layers.structures) {
          viewer.setLayerVisible('structures', true);
          const cb = sidebarEl.querySelector('#toggle-structures');
          if (cb) cb.checked = true;
        }
        if (!viewer.layers.pathways) {
          viewer.setLayerVisible('pathways', true);
          const cb = sidebarEl.querySelector('#toggle-pathways');
          if (cb) cb.checked = true;
        }
        tusState.selectedSubstanceId = subOrNull.id;
        clusterState.selectedTpId = null;
        appState.struct = null;
        viewer.selectedObject = null;
        sidebar?.setSelectedPathwayUI(null);
        viewer.setGuidedStepFocus({
          structureIds: subOrNull.highlightStructures || [],
          pathwayNames: subOrNull.highlightPathways || [],
          cameraPreset: null,
          animateCamera: false,
        });
      } else {
        tusState.selectedSubstanceId = null;
        viewer.clearGuidedStepFocus();
      }
      renderInspector(null);
      refreshMriIfSplit();
    },
    onSelectClusterTp: (tpOrNull) => {
      if (!activeSubmodule || studyState.active) return;
      if (guidedState.active) {
        exitGuidedMode();
      }
      if (appState.drug) {
        appState.drug = null;
        interventionState.compareBasal = false;
        interventionState.resetNotice = null;
        applyInterventionState();
        syncUrl();
      }
      if (tpOrNull) {
        if (!viewer.layers.structures) {
          viewer.setLayerVisible('structures', true);
          const cb = sidebarEl.querySelector('#toggle-structures');
          if (cb) cb.checked = true;
        }
        if (!viewer.layers.pathways) {
          viewer.setLayerVisible('pathways', true);
          const cb = sidebarEl.querySelector('#toggle-pathways');
          if (cb) cb.checked = true;
        }
        clusterState.selectedTpId = tpOrNull.id;
        tusState.selectedSubstanceId = null;
        appState.struct = null;
        viewer.selectedObject = null;
        sidebar?.setSelectedPathwayUI(null);
        viewer.setGuidedStepFocus({
          structureIds: tpOrNull.highlightStructures || [],
          pathwayNames: tpOrNull.highlightPathways || [],
          cameraPreset: null,
          animateCamera: false,
        });
      } else {
        clusterState.selectedTpId = null;
        viewer.clearGuidedStepFocus();
      }
      renderInspector(null);
      refreshMriIfSplit();
    },
    onToggleCompareBasal: (nextCompareBool) => {
      if (!activeSubmodule || !appState.drug || studyState.active) return;
      interventionState.compareBasal = Boolean(nextCompareBool);
      soundEngine.playPharmaModulate(!interventionState.compareBasal);
      applyInterventionState();
      renderInspector(null);
    },
    onFocusAlertStructure: (sid) => {
      if (!sid || studyState.active) return;
      if (!viewer.layers.structures) {
        viewer.setLayerVisible('structures', true);
        const cb = sidebarEl.querySelector('#toggle-structures');
        if (cb) cb.checked = true;
      }
      viewer.focusStructureById(sid, { select: false, animate: true });
    },
    onBackToDrugCard: () => {
      appState.struct = null;
      viewer.clearSelection();
      sidebar?.setSelectedPathwayUI(null);
      renderInspector(null);
      if (appState.mri !== 'off' && appState.mriMode === 'split') refreshMri();
      syncUrl();
    },
    onClearPathwaySelection: () => {
      appState.struct = null;
      viewer.clearSelection();
      sidebar?.setSelectedPathwayUI(null);
      renderInspector(null);
      if (appState.mri !== 'off' && appState.mriMode === 'split') refreshMri();
      syncUrl();
    },
    onOpenExams: () => {
      openExamsHub();
    },
    onJumpToMriPreset: (preset) => {
      if (!preset) return;
      appState.mri = preset.modality || 't1';
      appState.mriPlane = preset.plane || 'axial';
      appState.mriMode = preset.mode || 'split';
      appState.mriSlice = typeof preset.sliceMm === 'number' ? preset.sliceMm : null;
      if (Array.isArray(preset.highlightStructures) && preset.highlightStructures.length > 0) {
        viewer.setGuidedStepFocus({
          structureIds: preset.highlightStructures,
          pathwayNames: [],
          cameraPreset: null,
          animateCamera: false,
        });
      }
      refreshMri().then(syncUrl);
    },
    onSelectAnxietySyndrome: (synOrNull) => {
      applyBasesSelectorFocus('selectedAnxietySyndromeId', synOrNull);
    },
    onSelectMonoamine: (itemOrNull) => {
      applyBasesSelectorFocus('selectedMonoamineId', itemOrNull);
    },
    onSelectMousePartyDrug: (drugOrNull) => {
      applyBasesSelectorFocus('selectedMouseDrugId', drugOrNull);
    },
    onSelectNuggetsStage: (stageOrNull) => {
      applyBasesSelectorFocus('selectedNuggetsStageId', stageOrNull);
    },
    onSelectSchizoPathway: (itemOrNull) => {
      applyBasesSelectorFocus('selectedSchizoPathwayId', itemOrNull);
    },
    onSelectSchizoNeurotransmitter: (itemOrNull) => {
      applyBasesSelectorFocus('selectedSchizoNtId', itemOrNull);
    },
    onSelectAggressionType: (itemOrNull) => {
      applyBasesSelectorFocus('selectedAggressionTypeId', itemOrNull);
    },
    onSelectTpMirror: (itemOrNull) => {
      applyBasesSelectorFocus('selectedTpMirrorId', itemOrNull);
    },
    onSelectBpdDomain: (itemOrNull) => {
      applyBasesSelectorFocus('selectedBpdDomainId', itemOrNull);
    },
    onSelectHpaPathology: (itemOrNull) => {
      applyBasesSelectorFocus('selectedHpaPathologyId', itemOrNull);
    },
    onResumeVideo: () => {
      if (appState.mode === 'videos') {
        void videoPlayer?.play();
      }
    },
  });

  function syncExamsBadge() {
    if (appState.mode === 'bases') {
      sidebar?.updateExamsBadge({
        wrongCount: getBasesWrongQuestionIds().length,
        totalExams: 5,
        unitLabel: 'eixos',
        buttonLabel: 'Prática Seccional & Flashcards',
      });
    } else {
      sidebar?.updateExamsBadge({
        wrongCount: getWrongQuestionIds().length,
        totalExams: loadedExamsBank?.exams?.length || 19,
        unitLabel: 'avaliações',
        buttonLabel: 'Provas DSM-5-TR',
      });
    }
  }

  let basesPracticeLoaded = false;
  let basesPracticeLoadPromise = null;

  async function ensureBasesPracticeDataLoaded() {
    if (basesPracticeLoaded) return;
    if (!basesPracticeLoadPromise) {
      basesPracticeLoadPromise = (async () => {
        const [atlasRes, simRes] = await Promise.all([
          fetch(resolveAsset('data/icbm152_slices_atlas.json')),
          fetch(resolveAsset('data/neuro_bases_assessments.json')),
        ]);
        if (!atlasRes.ok || !simRes.ok) {
          throw new Error('Falha ao carregar os dados de prática seccional e flashcards (RM T1 MNI152).');
        }
        const [slicesAtlas, simuladosBank] = await Promise.all([
          atlasRes.json(),
          simRes.json(),
        ]);
        if (disposed) return;
        basesPracticeLoaded = true;
        loadedBasesSlicesAtlas = slicesAtlas;
        loadedBasesAssessments = simuladosBank;
        basesPracticeOverlay.setData({ slicesAtlas, simuladosBank });
        dailyReviewOverlay.setDatasets({
          basesSlicesAtlas: slicesAtlas,
          basesAssessments: simuladosBank,
        });
        syncExamsBadge();
        syncMasteryAndDailyUI();
      })().catch((err) => {
        basesPracticeLoadPromise = null;
        throw err;
      });
    }
    await basesPracticeLoadPromise;
  }

  const basesPracticeOverlay = new NeuroBasesPracticeOverlay(basesPracticeOverlayEl, {
    onProgressChanged: () => {
      syncExamsBadge();
      syncMasteryAndDailyUI();
    },
  });

  const examOverlay = new ExamOverlay(examOverlayEl, {
    onViewIn3D: async (question) => {
      if (!question) return;
      if (studyState.active) exitStudyMode();
      if (guidedState.active) exitGuidedMode();
      if (appState.mode === 'videos') exitVideosMode();
      if (appState.mode === 'bases') {
        await switchToDsmMode({ targetSub: question.focusSubmoduleId || 'free', animateCamera: false });
      }

      if (appState.drug) {
        appState.drug = null;
        interventionState.compareBasal = false;
        interventionState.resetNotice = null;
        applyInterventionState();
      }
      if (!viewer.layers.structures) {
        viewer.setLayerVisible('structures', true);
        const cb = sidebarEl.querySelector('#toggle-structures');
        if (cb) cb.checked = true;
      }
      if (!viewer.layers.pathways) {
        viewer.setLayerVisible('pathways', true);
        const cb = sidebarEl.querySelector('#toggle-pathways');
        if (cb) cb.checked = true;
      }

      const found = findSubmoduleById(question.focusSubmoduleId);
      if (found) {
        activeChapter = found.chapter;
        activeSubmodule = found.submodule;
        appState.sub = found.submodule.id;
        appState.ventriclesOnly = false;
        appState.struct = null;
        clearHoverTooltip();
        viewer.setSubmodule(found.submodule, { animateCamera: false });
        sidebar?.setActiveSubmoduleUI(found.chapter.id, found.submodule);
        syncOverviewBottomBar();
        syncOnboardingHints();
        updateViewportPathwayLegend();
        renderInspector(null);
        if (appState.mri !== 'off' && appState.mriMode === 'split') refreshMri();
      }

      let sids = Array.isArray(question.focusStructureIds) ? [...question.focusStructureIds] : [];
      const pws = question.focusPathwayName ? [question.focusPathwayName] : [];
      if (sids.length === 0 && question.focusPathwayName && found?.submodule?.pathways) {
        const matchedPw = found.submodule.pathways.find(
          (pw) => pw.name === question.focusPathwayName
        );
        if (matchedPw?.nodes?.length) {
          sids = [...matchedPw.nodes];
        }
      }
      viewer.setGuidedStepFocus({
        structureIds: sids,
        pathwayNames: pws,
        cameraPreset: null,
        animateCamera: false,
      });
      viewer.focusStructuresGroup(sids, { animate: true });
      syncUrl();
    },
    onFocusSingleStructure: (sid) => {
      if (!sid) return;
      viewer.focusStructureById(sid, { select: false, animate: true });
    },
    onProgressChanged: () => {
      syncExamsBadge();
      syncMasteryAndDailyUI();
    },
  });

  function syncMasteryAndDailyUI() {
    sidebar?.updateDailyReviewBadge(getDailyReviewSummary());
    sidebar?.setMasteryHeatmapActiveUI(masteryHeatmapEnabled);
    if (viewer) {
      const shouldShowHeatmap = masteryHeatmapEnabled && !studyState.active;
      const allIds = Object.keys(getEffectiveCentroids() || {});
      viewer.setMasteryHeatmap(
        shouldShowHeatmap,
        shouldShowHeatmap ? getGlobalStructureMasteryMap(allIds) : null
      );
    }
  }

  function syncRenderSuspension() {
    const examOpen = Boolean(examOverlayEl && !examOverlayEl.hidden);
    const examBlocking = Boolean(examOpen && !examOverlayEl.classList.contains('is-3d-peek'));
    const basesBlocking = Boolean(basesPracticeOverlayEl && !basesPracticeOverlayEl.hidden);
    const dailyOpen = Boolean(dailyReviewOverlayEl && !dailyReviewOverlayEl.hidden);
    const dailyBlocking = Boolean(dailyOpen && !dailyReviewOverlayEl.classList.contains('is-3d-peek'));
    const tutorialOpen = Boolean(welcomeTutorialEl && !welcomeTutorialEl.hidden);

    if (viewer) {
      viewer.setRenderSuspended(examBlocking || basesBlocking || dailyBlocking);
    }

    if (examOpen) {
      overlayFocus.open('exam', {
        overlayEl: examOverlayEl,
        isModal: () => examBlocking,
      });
    } else {
      overlayFocus.close('exam');
    }

    if (basesBlocking) {
      overlayFocus.open('bases', {
        overlayEl: basesPracticeOverlayEl,
        isModal: () => true,
      });
    } else {
      overlayFocus.close('bases');
    }

    if (dailyOpen) {
      overlayFocus.open('daily', {
        overlayEl: dailyReviewOverlayEl,
        isModal: () => dailyBlocking,
      });
    } else {
      overlayFocus.close('daily');
    }

    if (tutorialOpen) {
      overlayFocus.open('tutorial', {
        overlayEl: welcomeTutorialEl,
        isModal: () => true,
      });
    } else {
      overlayFocus.close('tutorial');
    }

    syncAppDocumentTitle();
  }

  const overlayObserver = new MutationObserver(() => syncRenderSuspension());
  for (const el of [examOverlayEl, basesPracticeOverlayEl, dailyReviewOverlayEl, welcomeTutorialEl]) {
    if (el) {
      overlayObserver.observe(el, { attributes: true, attributeFilter: ['hidden', 'class'] });
    }
  }

  function hideTouchDisambig() {
    if (!touchDisambigEl) return;
    touchDisambigEl.hidden = true;
    touchDisambigEl.innerHTML = '';
  }

  function showTouchDisambig({ clientX, clientY, candidates = [] } = {}) {
    if (!touchDisambigEl || studyState.active || !candidates.length) {
      hideTouchDisambig();
      return;
    }
    const rect = viewportEl.getBoundingClientRect();
    const relX = Math.max(12, Math.min(rect.width - 230, clientX - rect.left - 90));
    const relY = Math.max(56, Math.min(rect.height - 170, clientY - rect.top - 24));
    touchDisambigEl.style.left = `${Math.round(relX)}px`;
    touchDisambigEl.style.top = `${Math.round(relY)}px`;

    const itemsHtml = candidates
      .slice(0, 3)
      .map((c, idx) => {
        const ud = c.userData;
        const label =
          ud.kind === 'pathway'
            ? ud.name
            : getAnatomicalDisplayName(ud.id) || ud.name || ud.id;
        return `
          <button type="button" class="touch-disambig-btn" data-disambig-idx="${idx}">
            <span class="touch-disambig-dot" style="background:${c.colorHex || '#38bdf8'}"></span>
            <span>${label}</span>
          </button>`;
      })
      .join('');

    touchDisambigEl.innerHTML = `
      <div class="touch-disambig-title">Qual estrutura você tocou?</div>
      ${itemsHtml}
    `;
    touchDisambigEl.hidden = false;

    touchDisambigEl.querySelectorAll('.touch-disambig-btn').forEach((btn) => {
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const chosen = candidates[Number(btn.dataset.disambigIdx)];
        hideTouchDisambig();
        if (chosen) {
          viewer.selectTouchCandidate(chosen.userData);
        }
      });
    });
  }

  let dailyPrevModeState = null;
  const dailyReviewOverlay = new DailyReviewOverlay(dailyReviewOverlayEl, {
    onActivate3dTarget: async (item, { revealed = false } = {}) => {
      if (!item?.sid) return;
      if (!dailyPrevModeState) {
        dailyPrevModeState = {
          mode: appState.mode,
          msub: appState.msub,
          mlayer: appState.mlayer,
          sub: appState.sub,
          labels: appState.labels,
        };
      }
      if (item.context?.mode === 'bases' && item.context.submodule) {
        if (appState.mode !== 'bases' || activeSubmodule?.id !== item.context.submodule.id) {
          await switchToBasesMode({
            targetMsub: item.context.submodule.id,
            animateCamera: false,
          });
        }
      } else if (item.context?.mode === 'dsm' && item.context.submodule) {
        if (appState.mode !== 'dsm' || activeSubmodule?.id !== item.context.submodule.id) {
          await switchToDsmMode({
            targetSub: item.context.submodule.id,
            animateCamera: false,
          });
        }
      }
      viewer.setStudyMaskActive(true, { hideAllLabels: true });
      viewer.setStudyTarget(item.sid, {
        revealed: Boolean(revealed),
        pulse: true,
        animateCamera: !revealed,
        anatomicalName: revealed ? getAnatomicalDisplayName(item.sid) : null,
        hideAllLabels: true,
        selectMesh: true,
      });
    },
    onClear3dTarget: () => {
      if (!dailyPrevModeState) return;
      viewer.setStudyMaskActive(false);
      viewer.setLabelMode(dailyPrevModeState.labels || appState.labels || 'hover');
      dailyPrevModeState = null;
      syncMasteryAndDailyUI();
    },
    onViewDsmIn3D: (q) => {
      void examOverlay.onViewIn3D?.(q);
    },
    onProgressChanged: () => {
      syncExamsBadge();
      syncMasteryAndDailyUI();
    },
    onOpenChange: () => {
      syncRenderSuspension();
    },
    getMasteryHeatmapEnabled: () => masteryHeatmapEnabled,
    onToggleMasteryHeatmap: (enabled, { ensureStructures = false } = {}) => {
      masteryHeatmapEnabled = Boolean(enabled);
      if (ensureStructures && viewer && !viewer.layers.structures) {
        viewer.setLayerVisible('structures', true);
        const cb = sidebarEl.querySelector('#toggle-structures');
        if (cb) cb.checked = true;
      }
      syncMasteryAndDailyUI();
    },
  });

  async function openDailyReviewHub() {
    if (studyState.active) exitStudyMode();
    if (guidedState.active) exitGuidedMode();
    if (appState.mode === 'videos' && videoPlayer?.state === 'playing') {
      videoPlayer.pause({ reason: 'exams' });
    }
    closeMobileDrawerIfPhone();
    try {
      await Promise.all([
        viewer.ensureBasesLoaded().catch(() => null),
        ensureBasesPracticeDataLoaded().catch(() => null),
      ]);
    } catch {
      // Proceed cleanly with available datasets
    }
    if (disposed) return;
    dailyReviewOverlay.setDatasets({
      chaptersData: loadedChaptersData,
      neuroBases: viewer.neuroBases || basesState.axesData,
      centroids: getEffectiveCentroids(),
      examsBank: loadedExamsBank,
      basesAssessments: loadedBasesAssessments,
      basesSlicesAtlas: loadedBasesSlicesAtlas,
    });
    dailyReviewOverlay.open();
  }

  async function openExamsHub() {
    if (studyState.active) exitStudyMode();
    if (guidedState.active) exitGuidedMode();
    if (appState.mode === 'videos') {
      if (videoPlayer?.state === 'playing') {
        videoPlayer.pause({ reason: 'exams' });
      }
      basesPracticeOverlay.close();
      examOverlay.openHub({
        activeChapterId:
          videoPlayer?.currentMeta?.chapterId ||
          videoPlayer?.currentMeta?.problemId ||
          activeChapter?.id ||
          null,
      });
      return;
    }
    if (appState.mode === 'bases') {
      examOverlay.close();
      try {
        await ensureBasesPracticeDataLoaded();
      } catch (err) {
        console.error(err);
      }
      if (disposed) return;
      basesPracticeOverlay.open({
        activeAxisId: basesState.activeAxis?.id || null,
      });
      return;
    }
    basesPracticeOverlay.close();
    examOverlay.openHub({ activeChapterId: activeChapter?.id || null });
  }

  viewer = new AtlasViewer(viewportEl, {
    onA11yAnnounce: (msg) => {
      announcePolite(msg);
    },
    onSceneItemsChange: (items) => {
      renderSceneA11yPanel(items);
    },
    onDisambiguateTap: (info) => {
      showTouchDisambig(info);
    },
    onDissectStateChange: (state) => {
      if (state.cutPerformed) {
        soundEngine.playDissectCut();
      }
      syncDissectHudUI(state);
      if (appState.mri !== 'off' && appState.mriMode === 'split') refreshMri();
      if (state.cutPerformed && hoverTooltipEl) {
        if (studyState.active) {
          const msg =
            state.lastKind === 'pathway'
              ? 'Dissecado: Via ocultada'
              : 'Dissecado: Estrutura ocultada';
          hoverTooltipEl.hidden = false;
          hoverTooltipEl.textContent = msg;
          announcePolite(msg);
          window.setTimeout(() => clearHoverTooltip(), 1900);
        } else if (state.lastLabel) {
          const msg = `Dissecado: ${state.lastLabel}`;
          hoverTooltipEl.hidden = false;
          hoverTooltipEl.textContent = msg;
          announcePolite(msg);
          window.setTimeout(() => clearHoverTooltip(), 1900);
        }
      } else if (!state.cutPerformed && state.lastLabel) {
        announcePolite(`Restaurado: ${state.lastLabel}`);
      }
    },
    onSelect: (userData) => {
      hideTouchDisambig();
      if (userData) {
        openInspectorForDevice();
      }
      if (appState.mode === 'videos' && videoPlayer) {
        if (videoPlayer.state === 'playing') {
          videoPlayer.pause({ reason: 'select' });
        }
        if (userData) {
          panelState.rightCollapsed = false;
          applyPanelCollapseUI();
        }
        renderInspector(userData);
        return;
      }
      if (studyState.active) {
        const isPickableHit =
          userData && (userData.kind === 'structure' || userData.kind === 'tract');
        const isClick3d = appState.mode === 'bases' && studyState.studySubmode === 'click3d';

        if (isClick3d) {
          if (!studyState.targetSid) {
            viewer.clearSelection();
            return;
          }
          if (studyState.revealed) {
            viewer.setStudyTarget(studyState.targetSid, {
              revealed: true,
              pulse: false,
              animateCamera: false,
              anatomicalName: getAnatomicalDisplayName(studyState.targetSid),
              hideAllLabels: true,
              selectMesh: true,
            });
            return;
          }
          if (!isPickableHit) {
            viewer.clearSelection();
            return;
          }
          if (userData.id === studyState.targetSid) {
            soundEngine.playAnswerCorrect();
            studyState.revealed = true;
            studyState.click3dResult = { status: 'correct' };
            const subId = activeSubmodule?.id || 'free';
            setStructureStudyStatus(subId, studyState.targetSid, 'dominei');
            viewer.setStudyTarget(studyState.targetSid, {
              revealed: true,
              pulse: true,
              animateCamera: false,
              anatomicalName: getAnatomicalDisplayName(studyState.targetSid),
              hideAllLabels: true,
              selectMesh: true,
            });
          } else {
            soundEngine.playAnswerWrong();
            const clickedName = getEffectiveCentroids()?.[userData.id]?.name || userData.name || userData.id;
            studyState.click3dResult = {
              status: 'wrong',
              clickedId: userData.id,
              clickedName,
            };
            viewer.clearSelection();
          }
          renderInspector();
          return;
        }

        if (!isPickableHit) {
          if (studyState.targetSid) {
            viewer.setStudyTarget(studyState.targetSid, {
              revealed: studyState.revealed,
              pulse: false,
              animateCamera: false,
            });
          }
          return;
        }
        studyState.targetSid = userData.id;
        studyState.revealed = false;
        viewer.setStudyTarget(userData.id, { revealed: false, pulse: false, animateCamera: false });
        renderInspector();
        return;
      }

      if (
        (tusState.selectedSubstanceId || clusterState.selectedTpId || basesState.selectedAnxietySyndromeId) &&
        (!userData || userData.kind === 'pathway')
      ) {
        tusState.selectedSubstanceId = null;
        clusterState.selectedTpId = null;
        basesState.selectedAnxietySyndromeId = null;
        viewer.clearGuidedStepFocus();
      }
      if (userData?.kind === 'structure' || userData?.kind === 'tract') {
        appState.struct = userData.id;
        soundEngine.playSelectStructure();
      } else if (userData?.kind === 'pathway') {
        appState.struct = null;
        soundEngine.playSelectPathway();
      } else {
        appState.struct = null;
      }
      sidebar?.setSelectedPathwayUI(
        userData?.kind === 'pathway' ? userData.pathwayIndex : null
      );
      if (appState.mri !== 'off' && appState.mriMode === 'split') refreshMri();
      syncUrl();
      renderInspector(userData);
    },
    onHover: (userData) => {
      if (!userData) {
        clearHoverTooltip();
        return;
      }
      hoverTooltipEl.hidden = false;
      if (studyState.active) {
        if (userData.kind === 'pathway') {
          hoverTooltipEl.textContent = 'Via Neural ••••••••';
        } else if (userData.id === studyState.targetSid && studyState.revealed) {
          hoverTooltipEl.textContent = getAnatomicalDisplayName(userData.id);
        } else {
          hoverTooltipEl.textContent =
            appState.mode === 'bases' && studyState.studySubmode === 'click3d'
              ? 'Estrutura ??? · Clique para responder'
              : 'Estrutura ??? · Clique para testar';
        }
        return;
      }
      if (userData.kind === 'pathway') {
        const act = ACTIVITY_META[userData.activity || 'normal']?.short || '';
        const hemi =
          userData.hemisphere === 'left' ? 'Esq.' : userData.hemisphere === 'right' ? 'Dir.' : 'Bilateral';
        const modSuffix = userData.effectLabel ? ` · ${userData.effectLabel}` : '';
        hoverTooltipEl.textContent = `${userData.name} (${hemi})${act ? ' · ' + act : ''}${modSuffix}`;
      } else {
        const displayName = getAnatomicalDisplayName(userData.id) || userData.name;
        const hemi =
          userData.hemisphere === 'left'
            ? 'Esquerdo'
            : userData.hemisphere === 'right'
            ? 'Direito'
            : 'Mediano / Bilateral';
        hoverTooltipEl.textContent = `${displayName} · ${hemi}`;
      }
    },
  });

  const mriSplitView = new MriSplitView(mriSplitPaneEl, {
    onWheelSlice: (delta) => {
      if (appState.mri === 'off' || appState.mriSlice === null) return;
      appState.mriSlice += delta;
      soundEngine.playSliderTick(`mri:${appState.mriSlice}`);
      refreshMri().then(syncUrl);
    },
    onSetSlice: (nextMm) => {
      if (appState.mri === 'off') return;
      appState.mriSlice = Number(nextMm);
      soundEngine.playSliderTick(`mri:${appState.mriSlice}`);
      refreshMri().then(syncUrl);
    },
    onCloseMri: () => {
      appState.mri = 'off';
      refreshMri().then(syncUrl);
    },
    onSelectStructure: (sid) => {
      if (appState.mode === 'videos' && videoPlayer) {
        videoPlayer.focusItemFromChip('structure', sid);
        return;
      }
      if (studyState.active) {
        if (appState.mode === 'bases' && studyState.studySubmode === 'click3d') {
          return;
        }
        studyState.targetSid = sid;
        studyState.revealed = false;
        viewer.setStudyTarget(sid, { revealed: false, pulse: false, animateCamera: true });
        renderInspector();
        return;
      }
      appState.struct = sid;
      syncUrl();
      viewer.selectStructureById(sid);
    },
  });

  const mri3dOverlayDisclaimerEl = document.createElement('div');
  mri3dOverlayDisclaimerEl.id = 'mri-3d-overlay-disclaimer';
  mri3dOverlayDisclaimerEl.className = 'mri-3d-overlay-disclaimer';
  mri3dOverlayDisclaimerEl.setAttribute('role', 'note');
  mri3dOverlayDisclaimerEl.hidden = true;
  mri3dOverlayDisclaimerEl.innerHTML = `
    <span class="mri-disclaimer-icon" aria-hidden="true">${iconAlert({ size: 14 })}</span>
    <span class="mri-disclaimer-strong">${MRI_DISCLAIMER_SHORT}</span>
    <span class="mri-disclaimer-sep" aria-hidden="true">·</span>
    <span class="mri-disclaimer-sub">RM 3D anatômica (MNI152)</span>
    <button type="button" class="mri-disclaimer-dismiss-btn" data-mri-dismiss-session>Não mostrar novamente</button>
    <button type="button" class="mri-disclaimer-dismiss-btn mri-close-3d-btn" data-mri-close-3d>Fechar RM</button>
  `;
  viewportWrapEl.appendChild(mri3dOverlayDisclaimerEl);
  let mri3dOverlayVisible = false;
  const mri3dSubEl = mri3dOverlayDisclaimerEl.querySelector('.mri-disclaimer-sub');
  function syncMri3dOverlayDisclaimer(visible) {
    mri3dOverlayVisible = Boolean(visible);
    if (mri3dSubEl) {
      mri3dSubEl.textContent =
        appState.mri === 'postmortem'
          ? 'Post-Mortem 3D sintético (IA / Multi-Tecido MNI152 · uso didático)'
          : 'RM 3D anatômica (MNI152)';
    }
    mri3dOverlayDisclaimerEl.hidden = !mri3dOverlayVisible || isNormalMriDisclaimerDismissed();
  }
  mri3dOverlayDisclaimerEl
    .querySelector('[data-mri-dismiss-session]')
    ?.addEventListener('click', (e) => {
      e.stopPropagation();
      dismissNormalMriDisclaimerForSession();
    });
  mri3dOverlayDisclaimerEl
    .querySelector('[data-mri-close-3d]')
    ?.addEventListener('click', (e) => {
      e.stopPropagation();
      appState.mri = 'off';
      refreshMri().then(syncUrl);
    });
  subscribeMriDisclaimerState(() => {
    syncMri3dOverlayDisclaimer(mri3dOverlayVisible);
  });

  const welcomeTutorial = new WelcomeTutorialOverlay(welcomeTutorialEl, {
    getHidePreference: () => getHideWelcomeTutorialPreference(),
    onChangeHidePreference: (hide) => {
      setHideWelcomeTutorialPreference(hide);
    },
    onMarkSessionSeen: () => {
      markWelcomeTutorialSeenThisSession(user.uid);
    },
    onCaptureLayout: async () => {
      const saved = {
        leftCollapsed: panelState.leftCollapsed,
        rightCollapsed: panelState.rightCollapsed,
        sheetSnap,
        openAccordionIds: [...sidebarEl.querySelectorAll('details.section-accordion[open]')]
          .map((d) => d.id)
          .filter(Boolean),
      };
      if (guidedState.active) exitGuidedMode();
      if (studyState.active) exitStudyMode();
      if (appState.mode === 'videos') {
        if (videoPlayer?.state === 'playing') {
          videoPlayer.pause({ reason: 'tutorial' });
        }
        await switchToBasesMode({ animateCamera: false });
      }
      return saved;
    },
    onPrepareStep: (stepId) => {
      const formFactor = currentDeviceProfile.formFactor;
      if (stepId === 'modes' || stepId === 'viewport3d') {
        if (formFactor === 'phone') {
          panelState.leftCollapsed = true;
          setSheetSnap('peek');
        } else if (formFactor === 'tablet') {
          panelState.leftCollapsed = true;
          panelState.rightCollapsed = stepId === 'viewport3d';
        } else {
          panelState.leftCollapsed = false;
          panelState.rightCollapsed = false;
        }
        applyPanelCollapseUI();
        syncDissectDockVisibility();
        return;
      }
      if (stepId === 'modules_controls' || stepId === 'mri' || stepId === 'practice_review') {
        panelState.leftCollapsed = false;
        if (formFactor === 'tablet') {
          panelState.rightCollapsed = true;
        } else if (formFactor === 'phone') {
          setSheetSnap('peek');
        }
        sidebarEl.querySelectorAll('details.section-accordion[open]').forEach((d) => {
          d.open = false;
        });
        applyPanelCollapseUI();
        const sidebarScrollEl = sidebarEl.querySelector('.sidebar-scroll');
        if (sidebarScrollEl) {
          sidebarScrollEl.scrollTop = 0;
          if (stepId === 'mri') {
            const mriAcc = sidebarEl.querySelector('#acc-mri');
            if (mriAcc) {
              const mriRect = mriAcc.getBoundingClientRect();
              const scrollRect = sidebarScrollEl.getBoundingClientRect();
              if (mriRect.bottom > scrollRect.bottom - 4 || mriRect.top < scrollRect.top + 4) {
                sidebarScrollEl.scrollTop = Math.max(0, mriAcc.offsetTop - sidebarScrollEl.offsetTop - 6);
              }
            }
          }
        }
        return;
      }
      if (stepId === 'inspector') {
        if (formFactor === 'phone') {
          panelState.leftCollapsed = true;
          setSheetSnap('half');
        } else if (formFactor === 'tablet') {
          panelState.leftCollapsed = true;
          panelState.rightCollapsed = false;
        } else {
          panelState.rightCollapsed = false;
        }
        applyPanelCollapseUI();
      }
    },
    onRestoreLayout: (saved) => {
      if (!saved) return;
      panelState.leftCollapsed = Boolean(saved.leftCollapsed);
      panelState.rightCollapsed = Boolean(saved.rightCollapsed);
      if (Array.isArray(saved.openAccordionIds)) {
        const openSet = new Set(saved.openAccordionIds);
        sidebarEl.querySelectorAll('details.section-accordion').forEach((d) => {
          if (d.id) d.open = openSet.has(d.id);
        });
      }
      if (saved.sheetSnap) {
        setSheetSnap(saved.sheetSnap);
      }
      applyPanelCollapseUI();
    },
  });

  videoPlayer = new InteractiveVideoPlayer({
    viewer,
    mriSplitView,
    viewportWrapEl,
    mriSplitPaneEl,
    sceneHudEl: videoSceneHudEl,
    playerDockEl: videoPlayerDockEl,
    endOverlayEl: videoEndOverlayEl,
    callbacks: {
      isModalOpen: () =>
        examOverlay.isOpen ||
        basesPracticeOverlay.isOpen ||
        welcomeTutorial.isOpen ||
        !creditsModalEl.hidden ||
        (termsModalEl ? !termsModalEl.hidden : false),
      onEpisodeLoaded: (meta) => {
        appState.video = meta.id;
        sidebar?.setActiveVideoUI(meta.id, videoPlayer.watchedSet);
        renderInspector(null);
        syncUrl();
      },
      onPlayStateChange: (nextState) => {
        if (nextState === 'playing') {
          if (!panelState.savedBeforeVideo) {
            panelState.savedBeforeVideo = {
              leftCollapsed: panelState.leftCollapsed,
              rightCollapsed: panelState.rightCollapsed,
            };
          }
          panelState.leftCollapsed = true;
          panelState.rightCollapsed = true;
          applyPanelCollapseUI();
          pulseSideToggleButtons();
        }
      },
      onInspectItem: (userData) => {
        panelState.rightCollapsed = false;
        applyPanelCollapseUI();
        renderInspector(userData);
      },
      onWatchedChanged: (watchedSet) => {
        sidebar?.setActiveVideoUI(appState.video, watchedSet);
      },
      onOpenInDsm: (meta) => {
        if (!meta) return;
        void switchToDsmMode({
          targetSub: meta.primarySubmoduleId || 'free',
          animateCamera: true,
        });
      },
      onOpenChapterExams: (meta) => {
        if (!meta) return;
        basesPracticeOverlay.close();
        examOverlay.openHub({ activeChapterId: meta.chapterId || meta.problemId || null });
      },
    },
  });

  function refreshMriIfSplit() {
    if (appState.mri !== 'off' && appState.mriMode === 'split') {
      void refreshMri();
    }
  }

  async function refreshMri() {
    const seq = ++mriUpdateSeq;

    if (appState.mri === 'off') {
      viewportWrapEl.classList.remove('is-mri-split');
      mriSplitView.setVisible(false);
      syncMri3dOverlayDisclaimer(false);
      viewer.setMriState({ modality: 'off' });
      sidebar?.setMriUI({
        modality: 'off',
        plane: appState.mriPlane,
        mode: appState.mriMode,
        cutStructures: appState.mriCutStructures,
        flipCut: appState.mriFlipCut,
      });
      return;
    }

    const meta = await mriDataLoader.getMeta();
    if (seq !== mriUpdateSeq) return;

    if (appState.mri === 'postmortem' && !meta.planes[appState.mriPlane]?.files?.postmortem) {
      appState.mriPlane = 'axial';
      appState.mriSlice = null;
    }

    const planeMeta = meta.planes[appState.mriPlane];
    if (!planeMeta) return;

    if (appState.mriSlice === null || appState.mriSlice < planeMeta.min_mm || appState.mriSlice > planeMeta.max_mm) {
      appState.mriSlice = planeMeta.default_mm;
    }
    const clampedMm = Math.min(planeMeta.max_mm, Math.max(planeMeta.min_mm, Math.round(appState.mriSlice)));
    appState.mriSlice = clampedMm;
    const sliceIndex = clampedMm - planeMeta.min_mm;
    const { pageIndex, localIndex } = mriDataLoader.getPageAndLocalIndex(planeMeta, sliceIndex);

    sidebar?.setMriUI({
      modality: appState.mri,
      plane: appState.mriPlane,
      mode: appState.mriMode,
      sliceMm: clampedMm,
      minMm: planeMeta.min_mm,
      maxMm: planeMeta.max_mm,
      cutStructures: appState.mriCutStructures,
      flipCut: appState.mriFlipCut,
    });

    const isSplit = appState.mriMode === 'split';
    viewportWrapEl.classList.toggle('is-mri-split', isSplit);
    mriSplitView.setVisible(isSplit);
    syncMri3dOverlayDisclaimer(!isSplit);

    const [sheetImage, texture, segSheets] = await Promise.all([
      isSplit ? mriDataLoader.getSheetImage(appState.mri, appState.mriPlane, pageIndex) : Promise.resolve(null),
      !isSplit ? mriDataLoader.getTexture(appState.mri, appState.mriPlane, pageIndex) : Promise.resolve(null),
      isSplit ? mriDataLoader.getSegmentationSheets(appState.mriPlane) : Promise.resolve(null),
    ]);
    if (seq !== mriUpdateSeq) return;

    viewer.setMriState({
      modality: appState.mri,
      plane: appState.mriPlane,
      mode: appState.mriMode,
      planeMeta,
      sliceIndex,
      localIndex,
      sliceMm: clampedMm,
      texture,
      sliceOpacity: appState.mriOpacity,
      brightness: appState.mriBrightness,
      contrast: appState.mriContrast,
      cutStructures: appState.mriCutStructures,
      flipCut: appState.mriFlipCut,
    });

    if (isSplit) {
      mriSplitView.render({
        modality: appState.mri,
        plane: appState.mriPlane,
        planeMeta,
        sliceIndex,
        localIndex,
        sliceMm: clampedMm,
        sheetImage,
        segData: segSheets?.seg || null,
        segIds: meta.seg_ids,
        segSheets,
        segLayers: meta.seg_layers || null,
        activeStructureIds: viewer.getMriActiveStructureIds(),
        focusedStructureIds: viewer.getMriFocusedStructureIds(),
        selectedStructureId: appState.struct,
        structureNameOverrides: activeSubmodule?.structureNameOverrides || null,
        centroids: getEffectiveCentroids(),
        brightness: appState.mriBrightness,
        contrast: appState.mriContrast,
      });
    }
  }

  function resolveSubmodePathways(submodule, nextLayer) {
    if (!submodule) return [];
    if (!submodule._basePathways) {
      submodule._basePathways = Array.isArray(submodule.pathways) ? [...submodule.pathways] : [];
    }
    if (nextLayer === 'papez') return submodule.papezPathways || submodule._basePathways;
    if (nextLayer === 'circuito_cpf_amigdala') return submodule.cpfAmygdalaPathways || submodule._basePathways;
    if (nextLayer === 'vias_5ht_da') return submodule.monoamineR4Pathways || submodule._basePathways;
    if (nextLayer === 'eixo_hpa') return submodule.hpaPathways || submodule._basePathways;
    if (nextLayer === 'alcas_cstc') return submodule.cstcPathways || submodule._basePathways;
    return [];
  }

  function applyBasesLayer(mlayer, { animateCamera = true, clearSelection = true } = {}) {
    viewer.resetDissection();
    const submodes = Array.isArray(activeSubmodule?.submodes) ? activeSubmodule.submodes : [];
    const valid = new Set(submodes.map((s) => s.id));
    const fallbackLayer = submodes[0]?.id || 'cpf_controle';
    const nextLayer = valid.has(mlayer) ? mlayer : fallbackLayer;
    appState.mlayer = nextLayer;

    if (clearSelection) {
      appState.struct = null;
      viewer.clearSelection();
    }

    if (activeSubmodule && submodes.length > 0) {
      activeSubmodule.pathways = resolveSubmodePathways(activeSubmodule, nextLayer);
      viewer.pathwayRenderer.setSubmodule(
        activeSubmodule,
        viewer.allCentroids || loadedCentroids,
        loadedChaptersData?.pathwayPalette
      );
      viewer.pathwayRenderer.setHemisphereFilter(appState.hemi);
      sidebar?.updateLegend(activeSubmodule, null, false);
      updateViewportPathwayLegend();
    }

    viewer.setBasesConfig({
      active: true,
      submoduleId: activeSubmodule?.id || 'nb1_anatomia',
      submode: nextLayer,
      hasSubmodes: submodes.length > 0,
      submodeStructures: activeSubmodule?.submodeStructures?.[nextLayer] || null,
    });
    syncTopModeUI();

    if (animateCamera) {
      const camPreset =
        nextLayer === 'giros_ft'
          ? 'left'
          : nextLayer === 'limbico' ||
            nextLayer === 'papez' ||
            nextLayer === 'ventriculos' ||
            nextLayer === 'temporal_limbico' ||
            nextLayer === 'circuito_cpf_amigdala' ||
            nextLayer === 'nucleos_base' ||
            nextLayer === 'alcas_cstc' ||
            nextLayer === 'vias_5ht_da' ||
            nextLayer === 'eixo_hpa'
          ? 'deep'
          : 'anterolateral';
      appState.view = camPreset;
      viewer.setCameraPreset(camPreset, true);
      sidebar?.setCameraPresetUI(camPreset);
    }

    if (studyState.active) {
      studyState.targetSid = null;
      studyState.revealed = false;
      studyState.click3dResult = null;
      const isClick3d = studyState.studySubmode === 'click3d';
      viewer.setStudyTarget(null, { hideAllLabels: isClick3d });
    }
    renderInspector(null);
    refreshMriIfSplit();
    syncUrl();
  }

  function selectBasesSubmodule(axis, submodule, { mlayer = null, animateCamera = true } = {}) {
    viewer.resetDissection();
    if (guidedState.active) {
      guidedState.active = false;
      restorePanelsAfterGuided();
      guidedTourBar.close(false);
    }
    if (
      tusState.selectedSubstanceId ||
      clusterState.selectedTpId ||
      basesState.selectedAnxietySyndromeId ||
      basesState.selectedMonoamineId ||
      basesState.selectedMouseDrugId ||
      basesState.selectedNuggetsStageId ||
      basesState.selectedSchizoPathwayId ||
      basesState.selectedSchizoNtId ||
      basesState.selectedAggressionTypeId ||
      basesState.selectedTpMirrorId ||
      basesState.selectedBpdDomainId ||
      basesState.selectedHpaPathologyId
    ) {
      tusState.selectedSubstanceId = null;
      clusterState.selectedTpId = null;
      clearBasesInteractiveSelectors();
      viewer.clearGuidedStepFocus();
    }

    basesState.activeAxis = axis;
    activeChapter = axis;
    activeSubmodule = submodule;
    appState.mode = 'bases';
    appState.msub = submodule ? submodule.id : 'free';
    appState.sub = 'free';
    appState.drug = null;
    interventionState.compareBasal = false;
    interventionState.resetNotice = null;
    appState.ventriclesOnly = false;
    appState.struct = null;
    clearHoverTooltip();

    if (!submodule) {
      viewer.setBasesConfig({ active: true, submoduleId: 'free', hasSubmodes: false });
      viewer.setFreeOverview({ animateCamera, ventriclesOnly: false });
      sidebar?.setActiveSubmoduleUI(null, null);
      syncTopModeUI();
      syncOverviewBottomBar();
      syncOnboardingHints();
      updateViewportPathwayLegend();
      renderInspector(null);
      refreshMriIfSplit();
      syncUrl();
      return;
    }

    sidebar?.setActiveSubmoduleUI(axis?.id || null, submodule);
    syncOnboardingHints();

    if (Array.isArray(submodule.submodes) && submodule.submodes.length > 0) {
      viewer.setSubmodule(submodule, { animateCamera: false });
      applyBasesLayer(mlayer || appState.mlayer || submodule.submodes[0].id, {
        animateCamera,
        clearSelection: true,
      });
    } else {
      viewer.setBasesConfig({ active: true, submoduleId: submodule.id, hasSubmodes: false });
      viewer.setSubmodule(submodule, { animateCamera });
      syncTopModeUI();
      if (studyState.active) {
        studyState.targetSid = null;
        studyState.revealed = false;
        studyState.click3dResult = null;
        viewer.setStudyTarget(null, { hideAllLabels: studyState.studySubmode === 'click3d' });
      }
      renderInspector(null);
      if (appState.mri !== 'off' && appState.mriMode === 'split') refreshMri();
      syncUrl();
    }
    updateViewportPathwayLegend();
    syncOverviewBottomBar();
  }

  function exitVideosMode() {
    if (!videoPlayer?.active) return;
    videoPlayer.deactivate();
    restorePanelsAfterVideo();
  }

  async function switchToVideosMode({ targetVideoId = null, autoPlay = false } = {}) {
    if (studyState.active) exitStudyMode();
    if (guidedState.active) exitGuidedMode();
    viewer.resetDissection();

    clearBasesInteractiveSelectors();
    viewer.setBasesConfig({ active: false, submoduleId: null, hasSubmodes: false });
    appState.mode = 'videos';
    appState.drug = null;
    appState.mri = 'off';
    syncTopModeUI();
    syncOverviewBottomBar();
    updateViewportPathwayLegend();
    syncExamsBadge();

    const manifest = await videoPlayer.loadManifest();
    if (disposed) return;
    loadedVideosManifest = manifest;
    rebuildGlobalSearchIndex();

    const desiredId = targetVideoId || appState.video || manifest[0]?.id || 'esquizofrenia';
    appState.video = desiredId;

    sidebar?.setAppMode('videos', null, loadedCentroids);
    sidebar?.setVideosCatalog(manifest, videoPlayer.watchedSet, desiredId);

    await videoPlayer.loadEpisode(desiredId, { autoPlay });
  }

  async function switchToBasesMode({
    targetMsub = null,
    targetMlayer = null,
    animateCamera = true,
  } = {}) {
    if (studyState.active) exitStudyMode();
    if (guidedState.active) exitGuidedMode();
    if (appState.mode === 'videos') exitVideosMode();

    const { neuroBases, allCentroids } = await viewer.ensureBasesLoaded();
    if (disposed) return;

    basesState.loaded = true;
    basesState.axesData = neuroBases;
    appState.mode = 'bases';
    sidebar?.setAppMode('bases', neuroBases, allCentroids);
    rebuildGlobalSearchIndex();
    syncExamsBadge();
    void ensureBasesPracticeDataLoaded().catch(() => {});

    const firstAxis = getBasesAxesList()[0];
    const defaultSubId = firstAxis?.submodules?.[0]?.id || 'nb1_anatomia';
    const desiredMsub = targetMsub || appState.msub || defaultSubId;
    if (desiredMsub === 'free') {
      selectBasesSubmodule(null, null, { animateCamera });
      return;
    }
    const found = findBasesSubmoduleById(desiredMsub) || findBasesSubmoduleById(defaultSubId);
    if (found) {
      selectBasesSubmodule(found.axis, found.submodule, {
        mlayer: targetMlayer || appState.mlayer || found.submodule?.submodes?.[0]?.id || 'cpf_controle',
        animateCamera,
      });
    }
  }

  async function switchToDsmMode({ targetSub = null, animateCamera = true } = {}) {
    if (studyState.active) exitStudyMode();
    if (guidedState.active) exitGuidedMode();
    if (appState.mode === 'videos') exitVideosMode();

    appState.mode = 'dsm';
    viewer.resetDissection();
    clearBasesInteractiveSelectors();
    viewer.setBasesConfig({ active: false, submoduleId: null, hasSubmodes: false });
    sidebar?.setAppMode('dsm', null, loadedCentroids);
    syncTopModeUI();
    syncExamsBadge();

    const desiredSub = targetSub !== null ? targetSub : appState.sub;
    const found = findSubmoduleById(desiredSub);
    if (found) {
      activeChapter = found.chapter;
      activeSubmodule = found.submodule;
      appState.sub = found.submodule.id;
      appState.ventriclesOnly = false;
      viewer.setSubmodule(found.submodule, { animateCamera });
      sidebar?.setActiveSubmoduleUI(found.chapter.id, found.submodule);
    } else {
      activeChapter = null;
      activeSubmodule = null;
      appState.sub = 'free';
      viewer.setFreeOverview({ animateCamera, ventriclesOnly: appState.ventriclesOnly });
      sidebar?.setActiveSubmoduleUI(null, null);
    }
    syncOverviewBottomBar();
    syncOnboardingHints();
    updateViewportPathwayLegend();
    renderInspector(null);
    if (appState.mri !== 'off' && appState.mriMode === 'split') refreshMri();
    syncUrl();
  }

  soundEngine.setNarrationCheck(() =>
    Boolean(videoPlayer?.state === 'playing' || isMriDisclaimerPlaying())
  );

  function toggleUiSound() {
    const next = !soundEngine.isEnabled();
    setUiSoundEnabledPreference(next);
    soundEngine.setEnabled(next, { playConfirm: next });
    sidebar?.setSoundEnabledUI(next);
  }

  // Top center Mode Switcher + Bases Submode Bar listeners
  topModeBarEl?.querySelectorAll('.top-mode-btn[data-app-mode]').forEach((btn) => {
    btn.addEventListener(
      'click',
      () => {
        const nextMode = btn.dataset.appMode;
        if (nextMode === appState.mode) return;
        soundEngine.playTabSwitch();
        if (nextMode === 'videos') {
          void switchToVideosMode({
            targetVideoId: appState.video || 'esquizofrenia',
            autoPlay: false,
          });
        } else if (nextMode === 'bases') {
          void switchToBasesMode({
            targetMsub: appState.msub || 'nb1_anatomia',
            targetMlayer: appState.mlayer || 'cpf_controle',
            animateCamera: true,
          });
        } else {
          void switchToDsmMode({ targetSub: appState.sub || 'free', animateCamera: true });
        }
      },
      { signal }
    );
  });

  basesSubmodeTriggerEl?.addEventListener(
    'click',
    (e) => {
      e.stopPropagation();
      if (!basesSubmodePillsEl) return;
      const nextOpen = basesSubmodePillsEl.hidden;
      basesSubmodePillsEl.hidden = !nextOpen;
      basesSubmodeTriggerEl.setAttribute('aria-expanded', nextOpen ? 'true' : 'false');
    },
    { signal }
  );

  document.addEventListener(
    'pointerdown',
    (e) => {
      if (!basesSubmodePillsEl || basesSubmodePillsEl.hidden) return;
      if (basesSubmodeBarEl?.contains(e.target)) return;
      basesSubmodePillsEl.hidden = true;
      basesSubmodeTriggerEl?.setAttribute('aria-expanded', 'false');
    },
    { signal }
  );

  basesSubmodePillsEl?.addEventListener(
    'click',
    (e) => {
      const btn = e.target.closest('.bases-sub-btn[data-mlayer]');
      if (!btn) return;
      if (
        appState.mode !== 'bases' ||
        !Array.isArray(activeSubmodule?.submodes) ||
        activeSubmodule.submodes.length === 0
      ) {
        return;
      }
      basesSubmodePillsEl.hidden = true;
      basesSubmodeTriggerEl?.setAttribute('aria-expanded', 'false');
      soundEngine.playTabSwitch();
      applyBasesLayer(btn.dataset.mlayer, { animateCamera: true, clearSelection: true });
    },
    { signal }
  );

  async function applyStateFromHash({ animateCamera = false } = {}) {
    const parsed = parseHashState();

    if (guidedState.active) {
      guidedState.active = false;
      restorePanelsAfterGuided();
      guidedTourBar.close(false);
    }
    if (
      tusState.selectedSubstanceId ||
      clusterState.selectedTpId ||
      basesState.selectedAnxietySyndromeId ||
      basesState.selectedMonoamineId ||
      basesState.selectedMouseDrugId ||
      basesState.selectedNuggetsStageId ||
      basesState.selectedSchizoPathwayId ||
      basesState.selectedSchizoNtId ||
      basesState.selectedAggressionTypeId ||
      basesState.selectedTpMirrorId ||
      basesState.selectedBpdDomainId ||
      basesState.selectedHpaPathologyId
    ) {
      tusState.selectedSubstanceId = null;
      clusterState.selectedTpId = null;
      clearBasesInteractiveSelectors();
      viewer.clearGuidedStepFocus();
    }

    const hemi = parsed.hemi || 'both';
    appState.hemi = hemi;
    viewer.setHemisphere(hemi);
    sidebar?.setHemisphereUI(hemi);

    const labelMode = parsed.labels || 'hover';
    appState.labels = labelMode;
    if (!studyState.active) {
      viewer.setLabelMode(labelMode);
      sidebar?.setLabelModeUI(labelMode);
    }

    if (parsed.mode === 'videos') {
      await switchToVideosMode({
        targetVideoId: parsed.video || 'esquizofrenia',
        autoPlay: false,
      });
      return;
    }

    if (parsed.mode !== 'dsm') {
      await switchToBasesMode({
        targetMsub: parsed.msub || 'nb1_anatomia',
        targetMlayer: parsed.mlayer || 'cpf_controle',
        animateCamera,
      });
      if (parsed.drug && activeSubmodule?.pharmacologySubmoduleId) {
        const validDrug = getSubmoduleInterventions(activeSubmodule.id).some(
          (item) => item.id === parsed.drug
        )
          ? parsed.drug
          : null;
        appState.drug = validDrug;
        applyInterventionState();
        autoRevealPathwaysOnDrugSelect();
        renderInspector(null);
      }
      if (parsed.view) {
        appState.view = parsed.view;
        viewer.setCameraPreset(parsed.view, animateCamera);
        sidebar?.setCameraPresetUI(parsed.view);
      }
      const normalizedStruct = parsed.struct === 'vmpfc_ofc' ? 'vmpfc' : parsed.struct;
      if (!studyState.active && normalizedStruct && getEffectiveCentroids()?.[normalizedStruct]) {
        appState.struct = normalizedStruct;
        viewer.focusStructureById(normalizedStruct, { select: true, animate: animateCamera });
      }
      appState.mri = parsed.mri || 'off';
      appState.mriPlane = parsed.mriPlane || 'axial';
      appState.mriMode = parsed.mriMode || 'split';
      appState.mriSlice = typeof parsed.mriSlice === 'number' ? parsed.mriSlice : null;
      refreshMri();
      syncUrl();
      return;
    }

    appState.mode = 'dsm';
    viewer.setBasesConfig({ active: false, submoduleId: null, hasSubmodes: false });
    sidebar?.setAppMode('dsm', null, loadedCentroids);
    syncTopModeUI();
    syncExamsBadge();

    const found = findSubmoduleById(parsed.sub);
    if (found) {
      activeChapter = found.chapter;
      activeSubmodule = found.submodule;
      appState.sub = found.submodule.id;
      appState.ventriclesOnly = false;
      interventionState.compareBasal = false;
      interventionState.resetNotice = null;
      clearHoverTooltip();
      viewer.setSubmodule(found.submodule, { animateCamera });
      const validDrug =
        !studyState.active &&
        !guidedState.active &&
        parsed.drug &&
        getSubmoduleInterventions(found.submodule.id).some((item) => item.id === parsed.drug)
          ? parsed.drug
          : null;
      appState.drug = validDrug;
      sidebar?.setActiveSubmoduleUI(found.chapter.id, found.submodule);
      applyInterventionState();
      if (
        found.submodule.id === 'outros_tp' &&
        parsed.tp &&
        !studyState.active &&
        !guidedState.active &&
        !validDrug
      ) {
        const clusters = loadedGuidedStudy?.submodules?.outros_tp?.clusterComparison?.clusters || [];
        let matchedTp = null;
        for (const cl of clusters) {
          matchedTp = (cl.disorders || []).find((d) => d.id === parsed.tp) || null;
          if (matchedTp) break;
        }
        if (matchedTp) {
          clusterState.selectedTpId = matchedTp.id;
          viewer.setGuidedStepFocus({
            structureIds: matchedTp.highlightStructures || [],
            pathwayNames: matchedTp.highlightPathways || [],
            cameraPreset: null,
            animateCamera: false,
          });
        }
      }
    } else {
      activeChapter = null;
      activeSubmodule = null;
      appState.sub = 'free';
      appState.drug = null;
      interventionState.compareBasal = false;
      interventionState.resetNotice = null;
      appState.ventriclesOnly = false;
      clearHoverTooltip();
      viewer.setFreeOverview({ animateCamera, ventriclesOnly: false });
      sidebar?.setActiveSubmoduleUI(null, null);
    }
    syncOverviewBottomBar();
    syncOnboardingHints();
    updateViewportPathwayLegend();

    studyState.targetSid = null;
    studyState.revealed = false;
    studyState.click3dResult = null;
    if (studyState.active) {
      viewer.setStudyTarget(null, {
        hideAllLabels: appState.mode === 'bases' && studyState.studySubmode === 'click3d',
      });
    }
    renderInspector(null);

    const view = parsed.view || 'anterolateral';
    appState.view = view;
    if (!parsed.view && appState.sub === 'free' && appState.ventriclesOnly) {
      viewer.flyToCameraSpec({ pos: [-152, 38, -132], target: [0, -8, 10] }, animateCamera);
    } else {
      viewer.setCameraPreset(view, animateCamera);
    }
    sidebar?.setCameraPresetUI(view);

    const normalizedStruct = parsed.struct === 'vmpfc_ofc' ? 'vmpfc' : parsed.struct;
    if (!studyState.active && normalizedStruct && loadedCentroids?.[normalizedStruct]) {
      appState.struct = normalizedStruct;
      if (normalizedStruct !== 'cortex_glass' && normalizedStruct !== 'brainstem_ref') {
        viewer.focusStructureById(normalizedStruct, { select: true, animate: animateCamera });
      }
    } else {
      appState.struct = null;
    }

    appState.mri = parsed.mri || 'off';
    appState.mriPlane = parsed.mriPlane || 'axial';
    appState.mriMode = parsed.mriMode || 'split';
    appState.mriSlice = typeof parsed.mriSlice === 'number' ? parsed.mriSlice : null;
    refreshMri();

    syncUrl();
  }

  function openQrClassroomModal() {
    if (!qrClassroomModalEl) return;
    syncUrl();
    const shareUrl = window.location.href;
    const drug = getActiveIntervention();
    const structName = appState.struct ? getAnatomicalDisplayName(appState.struct) : '';
    const title = activeSubmodule?.label || (appState.mode === 'videos' ? 'Vídeos 3D Interativos' : 'Exploração Livre · NeuroPsiq 3D');
    const detailParts = [];
    if (drug) detailParts.push(`Fármaco: ${drug.name}`);
    if (structName) detailParts.push(`Estrutura: ${structName}`);
    if (appState.mri !== 'off') {
      detailParts.push(`RM ${appState.mri.toUpperCase()} (${appState.mriPlane}, ${appState.mriSlice ?? 0} mm)`);
    }
    const detailText = detailParts.join(' · ') || 'Aponte a câmera do celular ou tablet para abrir exatamente esta cena.';
    const svgHtml = renderQrCodeSvg(shareUrl);

    qrClassroomModalEl.innerHTML = `
      <div class="modal-card modal-card-qr">
        <div class="modal-header">
          <div>
            <div class="credits-modal-kicker">Modo Sala de Aula · Link Direto</div>
            <h2 id="qr-modal-title" tabindex="-1">QR Code desta Visão 3D</h2>
          </div>
          <button type="button" id="btn-close-qr-modal" class="mini-btn">${iconClose({ size: 13 })} Fechar</button>
        </div>
        <div class="qr-stage-box">
          <div class="qr-svg-frame" role="img" aria-label="Código QR para abrir esta visualização 3D">${svgHtml}</div>
          <div class="qr-context-meta">
            <strong>${title}</strong>
            <span>${detailText}</span>
          </div>
          <div class="qr-url-preview">${shareUrl}</div>
        </div>
        <div class="qr-modal-actions">
          <button type="button" id="btn-qr-copy-link" class="copy-link-btn" style="margin-top:0;width:auto;">
            ${iconLink({ size: 14 })} Copiar Link
          </button>
        </div>
      </div>
    `;
    const closeQrBtn = qrClassroomModalEl.querySelector('#btn-close-qr-modal');
    closeQrBtn?.addEventListener('click', () => {
      closeNativeModalDialog(qrClassroomModalEl);
    });
    qrClassroomModalEl.querySelector('#btn-qr-copy-link')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      try {
        await navigator.clipboard.writeText(shareUrl);
        btn.innerHTML = `${iconCheck({ size: 14 })} Link copiado!`;
        announcePolite('Link do QR Code copiado.');
        setTimeout(() => {
          btn.innerHTML = `${iconLink({ size: 14 })} Copiar Link`;
        }, 1600);
      } catch {
        announcePolite('Não foi possível copiar o link automaticamente.');
      }
    });
    openNativeModalDialog(qrClassroomModalEl, { focusEl: closeQrBtn });
  }

  function handleExportPlate() {
    if (studyState.active) {
      const msg = 'Exportação de Prancha PNG 2K bloqueada no Estudo Ativo (Sem Spoiler).';
      hoverTooltipEl.hidden = false;
      hoverTooltipEl.textContent = msg;
      announcePolite(msg);
      window.setTimeout(() => clearHoverTooltip(), 2600);
      return;
    }

    const drug = getActiveIntervention();
    const structName = appState.struct ? getAnatomicalDisplayName(appState.struct) : '';
    const palette = loadedChaptersData?.pathwayPalette || {};
    const overrideMap = new Map((drug?.pathwayEffects || []).map((pe) => [pe.pathwayName, pe]));

    const pathwayLegend =
      viewer.layers.pathways && Array.isArray(activeSubmodule?.pathways)
        ? activeSubmodule.pathways
            .filter((pw) => !(pw.hiddenWhenBasal && !overrideMap.get(pw.name)))
            .map((pw) => {
              const ov = overrideMap.get(pw.name);
              const actKey = ov?.newActivity || pw.activity || 'normal';
              const hasDirectionInName = /\([↑↓]/.test(pw.name || '');
              const badge =
                ov?.effectLabel || (hasDirectionInName ? '' : ACTIVITY_META[actKey]?.short || '');
              return {
                name: pw.name,
                color: pw.color || palette[pw.type] || '#38bdf8',
                badge,
              };
            })
        : [];

    const res = exportAcademicPlatePng({
      viewer,
      isStudyActive: studyState.active,
      title: activeChapter?.shortTitle || activeChapter?.title || 'Bases Neuroanatômicas',
      subtitle: activeSubmodule?.label || 'Exploração Livre',
      focusLabel: drug ? drug.name : structName,
      pathwayLegend,
      isMriSplit: appState.mri !== 'off' && appState.mriMode === 'split',
      mriCanvas: mriSplitPaneEl?.querySelector('#mri-2d-canvas') || null,
      mriMeta: {
        modality: appState.mri,
        plane: appState.mriPlane,
        sliceMm: appState.mriSlice ?? 0,
      },
    });

    if (res?.ok) {
      const msg = `Prancha 2K salva: ${res.filename}`;
      hoverTooltipEl.hidden = false;
      hoverTooltipEl.textContent = msg;
      announcePolite(msg);
      window.setTimeout(() => clearHoverTooltip(), 2400);
    }
  }

  let globalSearchIndex = { items: [] };
  function rebuildGlobalSearchIndex() {
    globalSearchIndex = buildGlobalSearchIndex({
      centroids: getEffectiveCentroids(),
      chaptersData: loadedChaptersData,
      neuroBases: viewer.neuroBases || basesState.axesData,
      pharmacology: loadedPharmacology,
      guidedStudy: loadedGuidedStudy,
      videosManifest: loadedVideosManifest,
    });
    sidebar?.setGlobalSearchIndex(globalSearchIndex);
    globalSearchModal.setIndex(globalSearchIndex);
  }

  async function handleGlobalSearchSelection(item) {
    if (!item?.payload || studyState.active) return;
    if (guidedState.active) exitGuidedMode();
    closeMobileDrawerIfPhone();

    const p = item.payload;
    if (p.kind === 'toggle_sound') {
      toggleUiSound();
      return;
    }

    if (p.kind === 'open_tutorial') {
      welcomeTutorial.open({ startStage: 'welcome', manual: true });
      return;
    }

    if (p.kind === 'video') {
      await switchToVideosMode({ targetVideoId: p.videoId, autoPlay: false });
      openInspectorForDevice();
      return;
    }

    if (p.kind === 'dsm_submodule') {
      await switchToDsmMode({ targetSub: p.submoduleId, animateCamera: true });
      openInspectorForDevice();
      return;
    }

    if (p.kind === 'bases_submodule') {
      await switchToBasesMode({
        targetMsub: p.submoduleId,
        targetMlayer: p.mlayer,
        animateCamera: true,
      });
      openInspectorForDevice();
      return;
    }

    if (p.kind === 'pathway') {
      if (p.mode === 'bases') {
        await switchToBasesMode({
          targetMsub: p.submoduleId,
          targetMlayer: p.mlayer,
          animateCamera: false,
        });
      } else {
        await switchToDsmMode({ targetSub: p.submoduleId, animateCamera: false });
      }
      if (!viewer.layers.pathways) {
        viewer.setLayerVisible('pathways', true);
        const cb = sidebarEl.querySelector('#toggle-pathways');
        if (cb) cb.checked = true;
      }
      const pwIdx =
        activeSubmodule?.pathways?.findIndex((pw) => pw.name === p.pathwayName) ?? p.pathwayIndex;
      if (pwIdx >= 0) {
        appState.struct = null;
        viewer.selectPathwayByIndex(pwIdx);
        sidebar?.setSelectedPathwayUI(pwIdx);
        syncUrl();
      }
      openInspectorForDevice();
      return;
    }

    if (p.kind === 'drug') {
      const currentSharesPharma =
        appState.mode === 'bases' &&
        (activeSubmodule?.pharmacologySubmoduleId === p.pharmaSubId ||
          activeSubmodule?.id === p.pharmaSubId);

      if (!currentSharesPharma) {
        if (p.dsmSubmoduleId) {
          await switchToDsmMode({ targetSub: p.dsmSubmoduleId, animateCamera: true });
        } else if (p.basesSubmoduleId) {
          await switchToBasesMode({ targetMsub: p.basesSubmoduleId, animateCamera: true });
        }
      }

      const drugList = activeSubmodule
        ? getSubmoduleInterventions(activeSubmodule.id)
        : getSubmoduleInterventions(p.pharmaSubId);
      if (activeSubmodule && drugList.some((d) => d.id === p.drugId)) {
        onboardingState.pharmaSeen = true;
        syncOnboardingHints();
        if (!viewer.layers.structures) {
          viewer.setLayerVisible('structures', true);
          const cb = sidebarEl.querySelector('#toggle-structures');
          if (cb) cb.checked = true;
        }
        if (!viewer.layers.pathways) {
          viewer.setLayerVisible('pathways', true);
          const cb = sidebarEl.querySelector('#toggle-pathways');
          if (cb) cb.checked = true;
        }
        tusState.selectedSubstanceId = null;
        clusterState.selectedTpId = null;
        clearBasesInteractiveSelectors();
        viewer.clearGuidedStepFocus();
        appState.drug = p.drugId;
        appState.struct = null;
        interventionState.compareBasal = false;
        interventionState.resetNotice = null;
        viewer.selectedObject = null;
        applyInterventionState();
        autoRevealPathwaysOnDrugSelect();
        renderInspector(null);
        syncUrl();
        openInspectorForDevice();
        window.requestAnimationFrame(() => {
          inspectorContentEl
            ?.querySelector('.pharma-simulator-box')
            ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        });
        return;
      }
      openInspectorForDevice();
      return;
    }

    if (p.kind === 'structure' && p.structureId) {
      sidebar?.callbacks?.onSearchStructure?.(p.structureId);
      openInspectorForDevice();
    }
  }

  const globalSearchModal = new GlobalSearchModal(globalSearchModalEl, {
    isBlocked: () => studyState.active || examOverlay.isOpen || basesPracticeOverlay.isOpen || dailyReviewOverlay.isOpen,
    onSelectItem: (item) => {
      void handleGlobalSearchSelection(item);
    },
  });

  // Skip Links com abertura automática de painel retraído
  document.querySelectorAll('.skip-link[data-skip-target]').forEach((link) => {
    link.addEventListener(
      'click',
      (e) => {
        const dest = link.dataset.skipTarget;
        if (dest === 'sidebar') {
          e.preventDefault();
          if (panelState.leftCollapsed) {
            panelState.leftCollapsed = false;
            if (currentDeviceProfile.formFactor === 'tablet') {
              panelState.rightCollapsed = true;
            }
            applyPanelCollapseUI();
          }
          sidebarEl?.focus();
        } else if (dest === 'inspector') {
          e.preventDefault();
          if (currentDeviceProfile.formFactor === 'phone') {
            if (sheetSnap === 'peek') setSheetSnap('half');
          } else if (panelState.rightCollapsed) {
            panelState.rightCollapsed = false;
            if (currentDeviceProfile.formFactor === 'tablet') {
              panelState.leftCollapsed = true;
            }
            applyPanelCollapseUI();
          }
          inspectorContentEl?.focus();
        } else if (dest === 'viewport') {
          e.preventDefault();
          document.getElementById('viewport-canvas-target')?.focus();
        }
      },
      { signal }
    );
  });

  // Atalho global "?" para abrir guia de atalhos + Esc para fechar gaveta mobile
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape' && currentDeviceProfile.formFactor === 'phone' && !panelState.leftCollapsed) {
        if (!isAnyNativeDialogOpen() && !overlayFocus.hasActiveModal()) {
          e.preventDefault();
          panelState.leftCollapsed = true;
          applyPanelCollapseUI();
          mobileMenuBtnEl?.focus();
          return;
        }
      }
      if (e.key === '?' && !shouldIgnoreGlobalShortcut(e)) {
        if (isAnyNativeDialogOpen()) return;
        e.preventDefault();
        openShortcutsModal();
      }
    },
    { signal }
  );

  globalSearchBtnEl?.addEventListener(
    'click',
    () => {
      if (studyState.active) {
        const msg = 'Busca bloqueada durante o Estudo Ativo (Sem Spoiler).';
        hoverTooltipEl.hidden = false;
        hoverTooltipEl.textContent = msg;
        announcePolite(msg);
        window.setTimeout(() => clearHoverTooltip(), 2200);
        return;
      }
      soundEngine.playUiClick();
      globalSearchModal.open();
    },
    { signal }
  );

  const unsubDeviceProfile = subscribeDeviceProfile((profile) => {
    const prevForm = currentDeviceProfile.formFactor;
    currentDeviceProfile = profile;
    viewer.setDeviceProfile(profile);
    sidebar?.setTouchLabelsHint(profile.isTouch);
    if (prevForm !== profile.formFactor) {
      if (profile.formFactor === 'phone') {
        panelState.leftCollapsed = true;
        setSheetSnap('peek');
      } else if (profile.formFactor === 'tablet') {
        panelState.leftCollapsed = true;
        panelState.rightCollapsed = profile.isPortrait;
      } else {
        panelState.leftCollapsed = false;
        panelState.rightCollapsed = false;
      }
      applyPanelCollapseUI();
    }
    if (welcomeTutorial.isOpen && welcomeTutorial.stage === 'tour') {
      welcomeTutorial.refreshStep();
    }
  });

  // Native dialogs handle Escape/light-dismiss automatically.

  async function start() {
    try {
      const [{ chaptersData, centroids, guidedStudy, pharmacology, examsBank }] = await Promise.all([
        viewer.load(),
        initUserProgress(user.uid, {
          onRemoteUpdate: () => {
            if (!disposed) {
              if (studyState.active) renderInspector();
              const snd = getUiSoundEnabledPreference();
              soundEngine.setEnabled(snd);
              sidebar?.setSoundEnabledUI(snd);
              syncExamsBadge();
              syncMasteryAndDailyUI();
              examOverlay.refreshIfOpen();
              basesPracticeOverlay.refreshIfOpen();
            }
          },
        }),
      ]);
      if (disposed) return;

      loadedChaptersData = chaptersData;
      loadedCentroids = centroids;
      loadedGuidedStudy = guidedStudy;
      loadedPharmacology = pharmacology;
      loadedExamsBank = examsBank;

      examOverlay.setData({ examsBank, chaptersData, centroids });
      dailyReviewOverlay.setDatasets({
        chaptersData,
        centroids,
        examsBank,
      });

      fetch(resolveAsset('videos/videos_manifest.json'))
        .then((r) => (r.ok ? r.json() : null))
        .then((manifestData) => {
          if (!disposed && manifestData) {
            loadedVideosManifest = manifestData;
            rebuildGlobalSearchIndex();
          }
        })
        .catch(() => {});

      sidebar = new Sidebar(sidebarEl, chaptersData, centroids, {
        userEmail: user.email || '',
        onLogout,
        onToggleSound: () => {
          toggleUiSound();
        },
        onOpenShortcuts: () => {
          closeMobileDrawerIfPhone();
          openShortcutsModal(sidebarEl.querySelector('#btn-sidebar-shortcuts'));
        },
        onOpenTutorial: () => {
          soundEngine.playUiClick();
          closeMobileDrawerIfPhone();
          welcomeTutorial.open({ startStage: 'welcome', manual: true });
        },
        onCloseMobileDrawer: () => closeMobileDrawerIfPhone(),
        onOpenExams: () => {
          soundEngine.playUiClick();
          closeMobileDrawerIfPhone();
          void openExamsHub();
        },
        onOpenDailyReview: () => {
          soundEngine.playUiClick();
          void openDailyReviewHub();
        },
        onToggleMasteryHeatmap: (enabled) => {
          masteryHeatmapEnabled = Boolean(enabled);
          syncMasteryAndDailyUI();
        },
        onOpenGlobalSearch: (initialQuery = '') => {
          if (studyState.active) return;
          soundEngine.playUiClick();
          closeMobileDrawerIfPhone();
          globalSearchModal.open(initialQuery);
        },
        onOpenQrModal: () => {
          closeMobileDrawerIfPhone();
          openQrClassroomModal();
        },
        onExportPlate: () => {
          closeMobileDrawerIfPhone();
          handleExportPlate();
        },
        onSelectGlobalSearchItem: (item) => {
          void handleGlobalSearchSelection(item);
        },
        onSelectFreeOverview: () => {
          viewer.resetDissection();
          if (appState.mode === 'bases') {
            selectBasesSubmodule(null, null, { animateCamera: true });
            return;
          }
          if (guidedState.active) {
            guidedState.active = false;
            restorePanelsAfterGuided();
            guidedTourBar.close(false);
          }
          if (tusState.selectedSubstanceId || clusterState.selectedTpId) {
            tusState.selectedSubstanceId = null;
            clusterState.selectedTpId = null;
            viewer.clearGuidedStepFocus();
          }
          activeChapter = null;
          activeSubmodule = null;
          appState.sub = 'free';
          appState.drug = null;
          interventionState.compareBasal = false;
          interventionState.resetNotice = null;
          appState.ventriclesOnly = false;
          appState.struct = null;
          clearHoverTooltip();
          viewer.setFreeOverview({ animateCamera: true, ventriclesOnly: false });
          syncOverviewBottomBar();
          syncOnboardingHints();
          updateViewportPathwayLegend();
          studyState.targetSid = null;
          studyState.revealed = false;
          studyState.click3dResult = null;
          if (studyState.active) {
            viewer.setStudyTarget(null, {
              hideAllLabels: appState.mode === 'bases' && studyState.studySubmode === 'click3d',
            });
          }
          renderInspector(null);
          if (appState.mri !== 'off' && appState.mriMode === 'split') refreshMri();
          syncUrl();
        },
        onSelectBasesSubmodule: (axis, submodule) => {
          selectBasesSubmodule(axis, submodule, { animateCamera: true });
          closeMobileDrawerIfPhone();
        },
        onSelectVideo: (videoId) => {
          closeMobileDrawerIfPhone();
          void switchToVideosMode({ targetVideoId: videoId, autoPlay: true });
        },
      onSelectSubmodule: (chapter, submodule) => {
        closeMobileDrawerIfPhone();
        viewer.resetDissection();
        if (guidedState.active) {
          guidedState.active = false;
          restorePanelsAfterGuided();
          guidedTourBar.close(false);
        }
        if (tusState.selectedSubstanceId || clusterState.selectedTpId) {
          tusState.selectedSubstanceId = null;
          clusterState.selectedTpId = null;
          viewer.clearGuidedStepFocus();
        }
        activeChapter = chapter;
        activeSubmodule = submodule;
        appState.sub = submodule.id;
        appState.drug = null;
        interventionState.compareBasal = false;
        interventionState.resetNotice = null;
        appState.ventriclesOnly = false;
        appState.struct = null;
        clearHoverTooltip();
        viewer.setSubmodule(submodule, { animateCamera: true });
        syncOverviewBottomBar();
        syncOnboardingHints();
        updateViewportPathwayLegend();
        studyState.targetSid = null;
        studyState.revealed = false;
        studyState.click3dResult = null;
        if (studyState.active) {
          viewer.setStudyTarget(null, {
            hideAllLabels: appState.mode === 'bases' && studyState.studySubmode === 'click3d',
          });
        }
        renderInspector(null);
        if (appState.mri !== 'off' && appState.mriMode === 'split') refreshMri();
        syncUrl();
      },
      onSearchStructure: (sid) => {
        if (appState.mode === 'videos' && videoPlayer) {
          videoPlayer.focusItemFromChip('structure', sid);
          return;
        }
        if (studyState.active) return;
        if (guidedState.active) exitGuidedMode();

        if (appState.mode === 'bases') {
          const currentVisible =
            activeSubmodule && Array.isArray(activeSubmodule.submodes) && activeSubmodule.submodes.length > 0
              ? activeSubmodule.submodeStructures?.[appState.mlayer] || activeSubmodule.structures || []
              : activeSubmodule?.structures || [];
          if (!activeSubmodule || !currentVisible.includes(sid)) {
            let matched = null;
            for (const ax of getBasesAxesList()) {
              for (const sub of ax.submodules || []) {
                if (sub.submodeStructures) {
                  const hitLayer = Object.entries(sub.submodeStructures).find(
                    ([, list]) => Array.isArray(list) && list.includes(sid)
                  );
                  if (hitLayer) {
                    matched = { axis: ax, submodule: sub, layer: hitLayer[0] };
                    break;
                  }
                }
                if (Array.isArray(sub.structures) && sub.structures.includes(sid)) {
                  matched = { axis: ax, submodule: sub, layer: null };
                  break;
                }
              }
              if (matched) break;
            }
            if (matched) {
              if (activeSubmodule?.id !== matched.submodule.id) {
                selectBasesSubmodule(matched.axis, matched.submodule, {
                  mlayer: matched.layer,
                  animateCamera: false,
                });
              } else if (matched.layer && appState.mlayer !== matched.layer) {
                applyBasesLayer(matched.layer, { animateCamera: false, clearSelection: true });
              }
            } else if (activeSubmodule) {
              selectBasesSubmodule(null, null, { animateCamera: false });
            }
          }
          appState.struct = sid;
          viewer.focusStructureById(sid, { select: true, animate: true });
          closeMobileDrawerIfPhone();
          openInspectorForDevice();
          syncUrl();
          return;
        }

        if (sid === 'cortex_glass' || sid === 'brainstem_ref') {
          viewer.setLayerVisible('cortex', true);
          const toggleCortex = sidebarEl.querySelector('#toggle-cortex');
          if (toggleCortex) toggleCortex.checked = true;
          viewer.setCameraPreset('anterolateral', true);
          appState.struct = sid;
          renderInspector({
            kind: 'structure',
            id: sid,
            name: centroids[sid]?.name || sid,
            atlas: centroids[sid]?.atlas || 'CerebrA',
            hemisphere: 'bilateral',
          });
          syncUrl();
          return;
        }

        if (activeSubmodule && !activeSubmodule.structures.includes(sid)) {
          activeChapter = null;
          activeSubmodule = null;
          appState.sub = 'free';
          appState.drug = null;
          interventionState.compareBasal = false;
          interventionState.resetNotice = null;
          appState.ventriclesOnly = false;
          sidebar.setActiveSubmoduleUI(null, null);
          viewer.setFreeOverview({ animateCamera: false, ventriclesOnly: false });
          syncOverviewBottomBar();
          if (appState.mri !== 'off' && appState.mriMode === 'split') refreshMri();
        } else if (!activeSubmodule && appState.ventriclesOnly && !VENTRICULAR_IDS.includes(sid)) {
          appState.ventriclesOnly = false;
          viewer.setFreeOverview({ animateCamera: false, ventriclesOnly: false });
          syncOverviewBottomBar();
          if (appState.mri !== 'off' && appState.mriMode === 'split') refreshMri();
        }
        const toggleStruct = sidebarEl.querySelector('#toggle-structures');
        if (toggleStruct && !toggleStruct.checked) {
          toggleStruct.checked = true;
          viewer.setLayerVisible('structures', true);
        }

        appState.struct = sid;
        viewer.focusStructureById(sid, { select: true, animate: true });
        closeMobileDrawerIfPhone();
        openInspectorForDevice();
        syncUrl();
      },
      onHemisphereChange: (hemi) => {
        appState.hemi = hemi;
        clearHoverTooltip();
        viewer.setHemisphere(hemi);
        syncUrl();
      },
      onLabelModeChange: (mode) => {
        if (studyState.active) return;
        appState.labels = mode;
        viewer.setLabelMode(mode);
        syncUrl();
      },
      onToggleLayer: (layerName, visible) => {
        viewer.setLayerVisible(layerName, visible);
      },
      onCortexOpacity: (opacity01) => {
        viewer.setCortexOpacity(opacity01);
      },
      onClippingChange: (axis, config) => {
        viewer.setClippingPlane(axis, config);
      },
      onResetClips: () => {
        viewer.resetClippingPlanes();
      },
      onCameraPreset: (presetKey) => {
        appState.view = presetKey;
        viewer.setCameraPreset(presetKey, true);
        syncUrl();
      },
      onSelectPathway: (idx) => {
        if (studyState.active) return;
        appState.struct = null;
        if (
          viewer.selectedObject?.userData?.kind === 'pathway' &&
          viewer.selectedObject.userData.pathwayIndex === idx
        ) {
          viewer.clearSelection();
          sidebar.setSelectedPathwayUI(null);
          renderInspector(null);
          if (appState.mri !== 'off' && appState.mriMode === 'split') refreshMri();
        } else {
          viewer.selectPathwayByIndex(idx);
          sidebar.setSelectedPathwayUI(idx);
        }
        syncUrl();
      },
      onHoverFocus: (focusSpec) => {
        if (studyState.active) return;
        viewer.setExternalFocus(focusSpec);
      },
      onOpenCredits: () => {
        openNativeModalDialog(creditsModalEl, {
          focusEl: document.getElementById('btn-close-credits'),
        });
      },
      onOpenTerms: () => {
        openNativeModalDialog(termsModalEl, {
          focusEl: document.getElementById('btn-close-terms'),
        });
      },
      // MRI Callbacks
      onMriModalityChange: (mod) => {
        appState.mri = mod;
        refreshMri().then(syncUrl);
      },
      onMriPlaneChange: (plane) => {
        appState.mriPlane = plane;
        appState.mriSlice = null;
        refreshMri().then(syncUrl);
      },
      onMriModeChange: (mode) => {
        appState.mriMode = mode;
        refreshMri().then(syncUrl);
      },
      onMriSliceChange: (sliceMm) => {
        appState.mriSlice = sliceMm;
        refreshMri().then(syncUrl);
      },
      onMriCutChange: (cutStructures) => {
        appState.mriCutStructures = cutStructures;
        refreshMri();
      },
      onMriFlipChange: (flipCut) => {
        appState.mriFlipCut = flipCut;
        refreshMri();
      },
      onMriOpacityChange: (opacity01) => {
        appState.mriOpacity = opacity01;
        refreshMri();
      },
      onMriBrightnessChange: (b) => {
        appState.mriBrightness = b;
        refreshMri();
      },
        onMriContrastChange: (c) => {
          appState.mriContrast = c;
          refreshMri();
        },
      });

      const initialSound = getUiSoundEnabledPreference();
      soundEngine.setEnabled(initialSound);
      sidebar.setSoundEnabledUI(initialSound);
      void applyStateFromHash({ animateCamera: false });
      sidebar.setTouchLabelsHint(currentDeviceProfile.isTouch);
      rebuildGlobalSearchIndex();
      syncExamsBadge();
      syncMasteryAndDailyUI();

      window.addEventListener(
        'hashchange',
        () => {
          void applyStateFromHash({ animateCamera: true });
        },
        { signal }
      );

      loadingEl.classList.add('fade-out');
      soundEngine.setBootReady(true);
      fadeOutTimer = window.setTimeout(() => {
        if (disposed) return;
        loadingEl.hidden = true;
        if (
          !getHideWelcomeTutorialPreference() &&
          !hasSeenWelcomeTutorialThisSession(user.uid) &&
          !examOverlay.isOpen &&
          !basesPracticeOverlay.isOpen &&
          !dailyReviewOverlay.isOpen &&
          !creditsModalEl?.open &&
          !termsModalEl?.open
        ) {
          welcomeTutorial.open({ startStage: 'welcome', manual: false });
        }
      }, 350);
    } catch (err) {
      if (disposed) return;
      console.error('Erro ao inicializar o NeuroPsiq 3D:', err);
      loadingEl.innerHTML = `
        ${renderCircuitWatermarkHtml({ variant: 'loading' })}
        <div class="loading-box">
          <h2>Falha ao carregar o NeuroPsiq 3D</h2>
          <p>${err.message}</p>
        </div>
      `;
    }
  }

  void start();

  return function unmountAtlasApp() {
    if (disposed) return;
    disposed = true;
    soundEngine.setBootReady(false);
    if (fadeOutTimer !== null) {
      window.clearTimeout(fadeOutTimer);
      fadeOutTimer = null;
    }
    if (sideTogglePulseTimer !== null) {
      window.clearTimeout(sideTogglePulseTimer);
      sideTogglePulseTimer = null;
    }
    if (viewportPathwayLegendEl) {
      viewportPathwayLegendEl.innerHTML = '';
      viewportPathwayLegendEl.hidden = true;
    }
    uiAbort.abort();
    unsubDeviceProfile();
    overlayObserver.disconnect();
    videoPlayer?.deactivate();
    examOverlay.dispose();
    basesPracticeOverlay.dispose();
    dailyReviewOverlay.dispose();
    welcomeTutorial.dispose();
    globalSearchModal.dispose();
    guidedTourBar.dispose();
    mriSplitView.dispose();
    sidebar?.dispose();
    viewer.dispose();
    mriDataLoader.disposeTextures();

    inspectorContentEl.innerHTML = '';
    if (touchDisambigEl) {
      touchDisambigEl.innerHTML = '';
      touchDisambigEl.hidden = true;
    }
    if (mobileDrawerBackdropEl) {
      mobileDrawerBackdropEl.hidden = true;
    }
    overlayFocus.reset();
    if (viewportWrapEl) viewportWrapEl.inert = false;
    if (inspectorEl) inspectorEl.inert = false;
    closeNativeModalDialog(qrClassroomModalEl);
    closeNativeModalDialog(shortcutsModalEl);
    closeNativeModalDialog(globalSearchModalEl);
    if (qrClassroomModalEl) {
      qrClassroomModalEl.innerHTML = '';
    }
    if (globalSearchModalEl) {
      globalSearchModalEl.innerHTML = '';
    }
    if (dailyReviewOverlayEl) {
      dailyReviewOverlayEl.innerHTML = '';
      dailyReviewOverlayEl.hidden = true;
      dailyReviewOverlayEl.classList.remove('is-3d-peek');
    }
    if (welcomeTutorialEl) {
      welcomeTutorialEl.innerHTML = '';
      welcomeTutorialEl.hidden = true;
      welcomeTutorialEl.classList.remove('is-tour-stage');
    }
    if (examOverlayEl) {
      examOverlayEl.innerHTML = '';
      examOverlayEl.hidden = true;
      examOverlayEl.classList.remove('is-3d-peek');
    }
    if (basesPracticeOverlayEl) {
      basesPracticeOverlayEl.innerHTML = '';
      basesPracticeOverlayEl.hidden = true;
    }
    guidedBarEl.innerHTML = '';
    guidedBarEl.hidden = true;
    mriSplitPaneEl.innerHTML = '';
    mriSplitPaneEl.hidden = true;
    hoverTooltipEl.hidden = true;
    hoverTooltipEl.textContent = '';
    closeNativeModalDialog(creditsModalEl);
    closeNativeModalDialog(termsModalEl);
    viewportWrapEl.classList.remove('is-mri-split', 'has-guided-card', 'has-overview-bar', 'has-pathway-legend');
    appShellEl.classList.remove('is-left-collapsed', 'is-right-collapsed');
    loadingEl.classList.remove('fade-out');
    loadingEl.hidden = true;
    appShellEl.hidden = true;
  };
}

function initApp() {
  const authScreenEl = document.getElementById('auth-screen');
  const creditsModalEl = document.getElementById('credits-modal');
  const closeCreditsBtn = document.getElementById('btn-close-credits');
  const termsModalEl = document.getElementById('terms-modal');
  const closeTermsBtn = document.getElementById('btn-close-terms');
  const openTermsPageLink = document.getElementById('link-open-terms-page');
  if (openTermsPageLink) {
    openTermsPageLink.href = resolveAsset('termos.html');
  }
  let unmountCurrent = null;
  let authController = null;

  installDialogLightDismissFallback(creditsModalEl);
  installDialogLightDismissFallback(termsModalEl);
  installDialogLightDismissFallback(document.getElementById('qr-classroom-modal'));
  installDialogLightDismissFallback(document.getElementById('shortcuts-modal'));
  initLiveAnnouncer();
  updateDocumentTitle('Entrar');

  closeCreditsBtn?.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    closeNativeModalDialog(creditsModalEl);
  });
  closeTermsBtn?.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    closeNativeModalDialog(termsModalEl);
  });

  const loginView = new LoginView(authScreenEl, {
    onSubmit: async (email, password) => {
      try {
        await loginWithSingleSession(email, password);
      } catch (err) {
        err.friendlyMessage = formatAuthError(err);
        throw err;
      }
    },
    onOpenCredits: () => {
      openNativeModalDialog(creditsModalEl, { focusEl: closeCreditsBtn });
    },
    onOpenTerms: () => {
      openNativeModalDialog(termsModalEl, { focusEl: closeTermsBtn });
    },
  });

  authController = initAuthController({
    onCheckingChange: (checking) => {
      loginView.setCheckingSession(checking);
    },
    onAuthenticated: (user) => {
      loginView.hide();
      if (unmountCurrent) {
        unmountCurrent();
        unmountCurrent = null;
      }
      unmountCurrent = mountAtlasApp({
        user,
        onLogout: () => authController?.logout(),
      });
    },
    onUnauthenticated: ({ notice }) => {
      if (unmountCurrent) {
        unmountCurrent();
        unmountCurrent = null;
      }
      clearUserProgressSession();
      clearWelcomeTutorialSessionSeen();
      loginView.show({ notice });
    },
  });
}

initApp();
