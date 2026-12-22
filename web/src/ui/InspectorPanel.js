import {
  ACTIVITY_META,
  SUBMODULE_KNOWLEDGE,
  getPathwayInspectionData,
  getStructureInspectionData,
} from '../data/clinicalKnowledge.js';
import {
  getStructureStudyStatus,
  getSubmoduleStudyStats,
} from '../utils/studyProgress.js';
import { VENTRICULAR_IDS } from '../viewer/materials.js';
import {
  bindSubstanceComparisonEvents,
  renderMousePartyCompactBtn,
  renderSubstanceComparisonHtml,
} from './substanceCompareWidget.js';
import {
  bindClusterTpEvents,
  findClusterTpById,
  renderClusterTpSelectorHtml,
} from './clusterTpWidget.js';
import {
  iconActivity,
  iconAlert,
  iconArrowLeft,
  iconChecklist,
  iconChevronRight,
  iconPause,
  iconPlay,
  iconRotateCcw,
} from './icons.js';
import {
  describeRasTopography,
  wireRovingFocusGroup,
} from '../utils/a11y.js';

const VENTRICULAR_FALLBACK_NAMES = {
  lateral_ventricles: 'Ventrículos Laterais',
  third_ventricle: 'Terceiro Ventrículo',
  fourth_ventricle: 'Quarto Ventrículo e Aqueduto',
};

const STATUS_TYPE_LABELS = {
  first_line: '1ª Linha',
  second_line: '2ª Linha',
  adjunct: 'Adjuvante',
  emergency: 'Emergência',
  caution_avoid: 'Evitar / Risco',
};

const SHORT_DISORDER_TITLE = {
  tag: 'TAG',
  toc: 'TOC',
  tdm: 'TDM',
  tab: 'TAB',
  recompensa_craving: 'TUS (Adicção)',
  esquizofrenia: 'Esquizofrenia',
  catatonia: 'Catatonia',
  tei_tod: 'TOD e TEI',
  tc: 'Transtorno de Conduta',
  borderline: 'TP Borderline',
  outros_tp: 'Demais TP (Clusters A, B e C)',
  nb1_anatomia: 'Eixo 1 — CPF & Giros',
  nb1_tag: 'TAG (Eixo 1)',
  nb1_toc: 'TOC (Eixo 1)',
  nb2_anatomia: 'Eixo 2 — Sistema Límbico',
  nb2_tdm: 'Depressão (Eixo 2)',
  nb2_adiccao: 'Adicção (Eixo 2)',
  nb3_anatomia: 'Eixo 3 — Núcleos da Base',
  nb3_esquizofrenia: 'Esquizofrenia (Eixo 3)',
  nb4_anatomia: 'Eixo 4 — Tronco & HPA',
  nb4_disruptivos: 'TOD e TEI (Eixo 4)',
  nb4_conduta: 'Transtorno de Conduta (Eixo 4)',
  nb5_anatomia: 'Eixo 5 — Tratos HCP1065',
  nb5_borderline: 'TP Borderline (Eixo 5)',
  nb5_clusters: 'Clusters A, B e C (Eixo 5)',
};

const DISORDER_ROLE_HEADING = {
  tag: 'Papel no TAG',
  toc: 'Papel no TOC',
  tdm: 'Papel no TDM',
  tab: 'Papel no TAB',
  recompensa_craving: 'Papel no TUS (Adicção)',
  esquizofrenia: 'Papel na Esquizofrenia',
  catatonia: 'Papel na Catatonia',
  tei_tod: 'Papel no TOD e TEI',
  tc: 'Papel no Transtorno de Conduta',
  borderline: 'Papel no TP Borderline',
  outros_tp: 'Papel Compartilhado entre os Demais TP',
  nb1_tag: 'Papel no TAG (Eixo 1)',
  nb1_toc: 'Papel no TOC (Eixo 1)',
  nb2_tdm: 'Papel na Depressão (Eixo 2)',
  nb2_adiccao: 'Papel na Adicção (Eixo 2)',
  nb3_esquizofrenia: 'Papel na Esquizofrenia (Eixo 3)',
  nb4_disruptivos: 'Papel no TOD e TEI (Eixo 4)',
  nb4_conduta: 'Papel no Transtorno de Conduta (Eixo 4)',
  nb5_borderline: 'Papel no TP Borderline (Eixo 5)',
  nb5_clusters: 'Papel nos Clusters A, B e C (Eixo 5)',
};

const DISORDER_EXAMPLE_SUBLABEL = {
  tag: 'Normal vs. no TAG (Exemplo)',
  toc: 'Normal vs. no TOC (Exemplo)',
  tdm: 'Normal vs. no TDM (Exemplo)',
  tab: 'Normal vs. no TAB (Exemplo)',
  recompensa_craving: 'Normal vs. no TUS (Exemplo)',
  esquizofrenia: 'Normal vs. na Esquizofrenia (Exemplo)',
  catatonia: 'Normal vs. na Catatonia (Exemplo)',
  tei_tod: 'Normal vs. no TOD/TEI (Exemplo)',
  tc: 'Normal vs. no TC (Exemplo)',
  borderline: 'Normal vs. no TPB (Exemplo)',
  outros_tp: 'Como Varia por Cluster (Exemplo Comparativo)',
  nb1_tag: 'Normal vs. no TAG (Exemplo)',
  nb1_toc: 'Normal vs. no TOC (Exemplo)',
  nb2_tdm: 'Normal vs. no TDM (Exemplo)',
  nb2_adiccao: 'Normal vs. na Adicção (Exemplo)',
  nb3_esquizofrenia: 'Normal vs. na Esquizofrenia (Exemplo)',
  nb4_disruptivos: 'Normal vs. no TOD/TEI (Exemplo)',
  nb4_conduta: 'Normal vs. no TC (Exemplo)',
  nb5_borderline: 'Normal vs. no TP Borderline (Exemplo)',
  nb5_clusters: 'Normal vs. nos TPs (Exemplo)',
};

function getShortDisorderTitle(submodule) {
  if (!submodule) return 'Transtorno';
  return SHORT_DISORDER_TITLE[submodule.id] || submodule.label;
}

function getDisorderRoleHeading(submodule) {
  if (!submodule) return 'Papel no Transtorno';
  return DISORDER_ROLE_HEADING[submodule.id] || `Papel em ${getShortDisorderTitle(submodule)}`;
}

function getDisorderExampleSublabel(submodule) {
  if (!submodule) return 'Normal vs. no Transtorno (Exemplo)';
  return DISORDER_EXAMPLE_SUBLABEL[submodule.id] || 'Normal vs. no Transtorno (Exemplo)';
}

export class InspectorPanel {
  constructor(
    rootEl,
    {
      onInspectStructure,
      onInspectPathway,
      onHoverFocus,
      onStartGuided,
      onToggleStudy,
      onStudyDrawNext,
      onStudyReveal,
      onStudyMarkStatus,
      onStudyReset,
      onStudyPickChip,
      onToggleVentriclesOnly,
      onSelectIntervention,
      onSelectInterventionFromPathway,
      onOpenSidebarPathways,
      onToggleCompareBasal,
      onFocusAlertStructure,
      onBackToDrugCard,
      onClearPathwaySelection,
      onSelectSubstanceCompare,
      onSelectClusterTp,
      onOpenExams,
      onJumpToMriPreset,
      onSelectAnxietySyndrome,
      onSelectMonoamine,
      onSelectMousePartyDrug,
      onSelectNuggetsStage,
      onSelectSchizoPathway,
      onSelectSchizoNeurotransmitter,
      onSelectAggressionType,
      onSelectTpMirror,
      onSelectBpdDomain,
      onSelectHpaPathology,
      onSetBasesSubmode,
      onSelectBasesLayer,
      onStudyChangeMode,
      onStudyClick3dReveal,
      onResumeVideo,
    } = {}
  ) {
    this.rootEl = rootEl;
    this.onInspectStructure = onInspectStructure;
    this.onInspectPathway = onInspectPathway;
    this.onHoverFocus = onHoverFocus;
    this.onStartGuided = onStartGuided;
    this.onToggleStudy = onToggleStudy;
    this.onStudyDrawNext = onStudyDrawNext;
    this.onStudyReveal = onStudyReveal;
    this.onStudyMarkStatus = onStudyMarkStatus;
    this.onStudyReset = onStudyReset;
    this.onStudyPickChip = onStudyPickChip;
    this.onToggleVentriclesOnly = onToggleVentriclesOnly;
    this.onSelectIntervention = onSelectIntervention;
    this.onSelectInterventionFromPathway = onSelectInterventionFromPathway;
    this.onOpenSidebarPathways = onOpenSidebarPathways;
    this.onToggleCompareBasal = onToggleCompareBasal;
    this.onFocusAlertStructure = onFocusAlertStructure;
    this.onBackToDrugCard = onBackToDrugCard;
    this.onClearPathwaySelection = onClearPathwaySelection;
    this.onSelectSubstanceCompare = onSelectSubstanceCompare;
    this.onSelectClusterTp = onSelectClusterTp;
    this.onOpenExams = onOpenExams;
    this.onJumpToMriPreset = onJumpToMriPreset;
    this.onSelectAnxietySyndrome = onSelectAnxietySyndrome;
    this.onSelectMonoamine = onSelectMonoamine;
    this.onSelectMousePartyDrug = onSelectMousePartyDrug;
    this.onSelectNuggetsStage = onSelectNuggetsStage;
    this.onSelectSchizoPathway = onSelectSchizoPathway;
    this.onSelectSchizoNeurotransmitter = onSelectSchizoNeurotransmitter;
    this.onSelectAggressionType = onSelectAggressionType;
    this.onSelectTpMirror = onSelectTpMirror;
    this.onSelectBpdDomain = onSelectBpdDomain;
    this.onSelectHpaPathology = onSelectHpaPathology;
    this.onResumeVideo = onResumeVideo;
    this._activeVideoMode = false;
    this.onSetBasesSubmode = onSetBasesSubmode;
    this.onSelectBasesLayer = onSelectBasesLayer;
    this._basesLayerContext = null;
    this.onStudyChangeMode = onStudyChangeMode;
    this.onStudyClick3dReveal = onStudyClick3dReveal;
    this._isDysregOpen = false;
    this._lastContextKey = null;
    this.onboardingHints = {
      pulseGuidedBtn: false,
      pulsePharmaBox: true,
      pulseOverviewPharma: true,
    };

    this.showFreeOverview(null);
  }

  _applyContextTransition(contextKey) {
    if (this._lastContextKey === contextKey) return;
    this._lastContextKey = contextKey;
    this.rootEl.scrollTop = 0;
    this.rootEl.classList.remove('is-entering');
    void this.rootEl.offsetWidth;
    this.rootEl.classList.add('is-entering');
  }

  setOnboardingHints(hints = {}) {
    this.onboardingHints = { ...this.onboardingHints, ...hints };
  }

  setBasesLayerContext(ctx = null) {
    this._basesLayerContext =
      ctx && Array.isArray(ctx.submodes) && ctx.submodes.length > 0 ? ctx : null;
  }

  _renderModeBar({ hasSubmodule = false, isGuidedActive = false, isStudyActive = false } = {}) {
    if (this._activeVideoMode) {
      return `
        <div class="inspector-video-banner">
          <div class="inspector-video-status">
            <strong>${iconPause({ size: 13 })} Vídeo pausado</strong>
            <span>Explore o 3D livremente ou clique em outro núcleo.</span>
          </div>
          <button type="button" id="btn-inspector-resume-video" class="mode-btn mode-btn-guided is-active">
            ${iconPlay({ size: 13 })} Retomar rota
          </button>
        </div>
      `;
    }
    const layersCtx = this._basesLayerContext;
    const layersStripHtml = layersCtx
      ? `
      <div class="inspector-layers-strip">
        <span class="inspector-layers-kicker" id="lbl-inspector-layers">Camadas 3D</span>
        <div class="inspector-layers-pills" role="tablist" focusgroup="tablist wrap" aria-labelledby="lbl-inspector-layers">
          ${layersCtx.submodes
            .map(
              (s) => `
            <button
              type="button"
              class="inspector-layer-btn ${s.id === layersCtx.activeLayerId ? 'is-active' : ''}"
              data-inspector-mlayer="${s.id}"
              role="tab"
              aria-selected="${s.id === layersCtx.activeLayerId}"
            >${s.label}</button>`
            )
            .join('')}
        </div>
      </div>`
      : '';
    return `
      <div class="inspector-mode-bar">
        <button
          type="button"
          id="btn-start-guided"
          aria-pressed="${isGuidedActive}"
          class="mode-btn mode-btn-guided ${isGuidedActive ? 'is-active' : ''} ${
            hasSubmodule && !isGuidedActive && !isStudyActive && this.onboardingHints.pulseGuidedBtn
              ? 'onboarding-pulse-glow'
              : ''
          }"
          ${hasSubmodule ? '' : 'disabled title="Selecione um módulo ou capítulo para iniciar a Aula Guiada"'}
        >
          ${isGuidedActive ? `${iconPause({ size: 13 })} Em Aula Guiada` : `${iconPlay({ size: 13 })} Aula Guiada`}
        </button>
        <button
          type="button"
          id="btn-toggle-study"
          aria-pressed="${isStudyActive}"
          class="mode-btn mode-btn-study ${isStudyActive ? 'is-active' : ''}"
          title="${isStudyActive ? 'Voltar ao modo de leitura normal' : 'Ocultar rótulos e testar conhecimento sem spoilers'}"
        >
          ${isStudyActive ? 'Estudo Ativo: Ligado' : 'Estudo Ativo (Sem Spoiler)'}
        </button>
        <button
          type="button"
          id="btn-open-exams"
          class="mode-btn mode-btn-exams"
          title="Abrir questões comentadas deste módulo"
        >
          ${iconChecklist({ size: 13 })} Questões deste Módulo
        </button>
      </div>
      ${layersStripHtml}
    `;
  }

  _bindModeBar() {
    this.rootEl.querySelector('#btn-inspector-resume-video')?.addEventListener('click', () => {
      this.onResumeVideo?.();
    });
    this.rootEl.querySelector('#btn-start-guided')?.addEventListener('click', () => {
      this.onStartGuided?.();
    });
    this.rootEl.querySelector('#btn-toggle-study')?.addEventListener('click', () => {
      this.onToggleStudy?.();
    });
    this.rootEl.querySelector('#btn-open-exams')?.addEventListener('click', () => {
      this.onOpenExams?.();
    });
    this.rootEl.querySelectorAll('.inspector-layer-btn[data-inspector-mlayer]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.onSelectBasesLayer?.(btn.dataset.inspectorMlayer);
      });
    });
    wireRovingFocusGroup(this.rootEl.querySelector('.inspector-layers-pills'), '.inspector-layer-btn', {
      focusgroupValue: 'tablist wrap',
    });
  }

  _bindInteractiveChips() {
    this.rootEl.querySelectorAll('.chip-btn[data-sid]').forEach((btn) => {
      const sid = btn.dataset.sid;
      btn.addEventListener('click', () => {
        this.onInspectStructure?.(sid);
      });
      btn.addEventListener('mouseenter', () => {
        this.onHoverFocus?.({ kind: 'structure', id: sid });
      });
      btn.addEventListener('mouseleave', () => {
        this.onHoverFocus?.(null);
      });
    });

    this.rootEl.querySelectorAll('.chip-btn[data-pidx]').forEach((btn) => {
      const pidx = Number(btn.dataset.pidx);
      btn.addEventListener('click', () => {
        this.onInspectPathway?.(pidx);
      });
      btn.addEventListener('mouseenter', () => {
        this.onHoverFocus?.({ kind: 'pathway', pathwayIndex: pidx });
      });
      btn.addEventListener('mouseleave', () => {
        this.onHoverFocus?.(null);
      });
    });
  }

  _renderVentricularToggleBtn() {
    return '';
  }

  _bindVentricularToggle() {
    this.rootEl.querySelector('#btn-inspector-ventricles')?.addEventListener('click', () => {
      this.onToggleVentriclesOnly?.();
    });
  }

  showFreeOverview(
    centroids,
    { isGuidedActive = false, isStudyActive = false, ventriclesOnly = false } = {}
  ) {
    this._activeVideoMode = false;
    const count = centroids ? Math.max(0, Object.keys(centroids).length - 2) : 28;
    const ventricularChips = VENTRICULAR_IDS.map((sid) => {
      const name = centroids?.[sid]?.name || VENTRICULAR_FALLBACK_NAMES[sid] || sid;
      return `<button type="button" class="chip-btn" data-sid="${sid}">${name}</button>`;
    }).join('');

    if (ventriclesOnly) {
      this.rootEl.innerHTML = `
        ${this._renderModeBar({ hasSubmodule: false, isGuidedActive, isStudyActive })}
        <div class="inspector-header">
          <div>
            <span class="pill pill-accent">Sistema Ventricular Isolado</span>
            <h2>Sistema Ventricular e Circulação Liquórica</h2>
          </div>
        </div>
        <div class="inspector-body">
          <p class="inspector-lead">
            Visualizando exclusivamente as <strong>3 divisões do Sistema Ventricular</strong> em espaço <strong>MNI152 2009c</strong> dentro da casca cortical em vidro e tronco translúcido.
          </p>
          <div class="info-block info-highlight">
            <h3>Circulação Liquórica (LCR)</h3>
            <p>
              <strong>Plexos Coroides</strong> → <strong>Ventrículos Laterais</strong> (cornos frontal, temporal e occipital) → <strong>Forames de Monro</strong> → <strong>3º Ventrículo</strong> → <strong>Aqueduto Cerebral</strong> → <strong>4º Ventrículo</strong> → <strong>Aberturas de Luschka/Magendie</strong> → Espaço Subaracnóideo.
            </p>
          </div>
          <div class="info-block">
            <h3>Relevância em Saúde Mental</h3>
            <p>
              A ventriculomegalia lateral e do terceiro ventrículo é um dos marcadores estruturais mais replicados pelo consórcio <strong>ENIGMA</strong> na esquizofrenia e em transtornos graves do humor, refletindo redução volumétrica periventricular e frontotemporal, além de sinal cardinal nas hidrocefalias.
            </p>
          </div>
          <div class="info-block">
            <h3>Câmaras Ventriculares (${VENTRICULAR_IDS.length})</h3>
            <div class="chip-list">${ventricularChips}</div>
          </div>
          ${this._renderVentricularToggleBtn(true)}
        </div>
      `;
      this._bindModeBar();
      this._bindInteractiveChips();
      this._bindVentricularToggle();
      this._applyContextTransition('free:ventricles');
      return;
    }

    this.rootEl.innerHTML = `
      ${this._renderModeBar({ hasSubmodule: false, isGuidedActive, isStudyActive })}
      <div class="inspector-header">
        <div>
          <span class="pill pill-neutral">Exploração Livre</span>
          <h2>Visão Geral do Encéfalo</h2>
        </div>
      </div>
      <div class="inspector-body">
        <div class="info-block onboarding-pharma-invite ${
          this.onboardingHints.pulseOverviewPharma ? 'onboarding-pulse-glow' : ''
        }">
          <div class="pharma-kicker">Simulador de Psicofármacos</div>
          <h3>Explore Fármacos e Circuitos no 3D</h3>
          <p>
            Abra um transtorno na aba lateral esquerda para testar psicofármacos em tempo real no 3D e iniciar a <strong>Aula Guiada</strong>.
          </p>
        </div>
        <p class="inspector-lead">
          Visualizando <strong>${count} estruturas</strong> corticais, límbicas, subcorticais, do tronco encefálico e todo o <strong>Sistema Ventricular</strong> alinhadas no espaço estereotáxico <strong>MNI152 2009c</strong>.
        </p>
        <div class="info-block">
          <h3>Sistema Ventricular (LCR)</h3>
          <div class="chip-list">${ventricularChips}</div>
        </div>
        <div class="info-block">
          <h3>Como explorar</h3>
          <ul>
            <li><strong>Arrastar</strong> para orbitar, <strong>Scroll</strong> para zoom e <strong>Botão direito</strong> para mover.</li>
            <li>Use a <strong>Busca Rápida</strong> no topo esquerdo, clique em um chip acima ou diretamente nos núcleos e ventrículos no modelo 3D.</li>
            <li>Selecione um submódulo à esquerda para liberar o modo <strong>Aula Guiada</strong> ou ative o <strong>Estudo Ativo (Sem Spoiler)</strong> acima.</li>
          </ul>
        </div>
        ${this._renderVentricularToggleBtn(false)}
      </div>
    `;
    this._bindModeBar();
    this._bindInteractiveChips();
    this._bindVentricularToggle();
    this._bindSimulatorControls();
    this._applyContextTransition('free:overview');
  }

  _renderNeurotransmitterDysregulation(dysregulationList = []) {
    if (!Array.isArray(dysregulationList) || dysregulationList.length === 0) return '';

    const dirMeta = {
      hyper: { arrow: '↑', cls: 'nt-dir-hyper' },
      hypo: { arrow: '↓', cls: 'nt-dir-hypo' },
      dysregulated: { arrow: '⇅', cls: 'nt-dir-dysregulated' },
    };

    const itemsHtml = dysregulationList
      .map((item) => {
        const meta = dirMeta[item.direction] || dirMeta.dysregulated;
        return `
          <div class="nt-dysreg-item ${meta.cls}">
            <div class="nt-dysreg-top">
              <span class="nt-code-badge">${item.code}</span>
              <strong class="nt-name">${item.nt}</strong>
              <span class="nt-dir-badge ${meta.cls}">${meta.arrow} ${item.directionLabel}</span>
            </div>
            <p class="nt-circuit-role"><strong>Circuito:</strong> ${item.circuitAndRole}</p>
            <p class="nt-clinical-manifest"><strong>Clínica:</strong> ${item.clinicalManifestation}</p>
          </div>
        `;
      })
      .join('');

    return `
      <details class="nt-dysreg-details" ${this._isDysregOpen ? 'open' : ''}>
        <summary class="nt-dysreg-summary">
          <span>Desregulação Neuroquímica no Transtorno</span>
          <span class="nt-dysreg-count">${dysregulationList.length} NT</span>
        </summary>
        <div class="nt-dysreg-list">${itemsHtml}</div>
      </details>
    `;
  }

  _renderInterventionSimulator({
    interventions = [],
    neurotransmitterDysregulation = [],
    activeIntervention = null,
    isComparingBasal = false,
    resetNotice = null,
    isStudyActive = false,
  }) {
    if (isStudyActive || !Array.isArray(interventions) || interventions.length === 0) return '';

    const dysregHtml = this._renderNeurotransmitterDysregulation(neurotransmitterDysregulation);

    const drugPills = interventions
      .map((item) => {
        const isActive = activeIntervention?.id === item.id;
        return `
          <button
            type="button"
            class="drug-pill status-${item.statusType} ${isActive ? 'is-active' : ''}"
            data-drug-id="${item.id}"
            aria-pressed="${isActive}"
            title="${item.classLabel}"
          >
            ${item.name}
          </button>`;
      })
      .join('');

    const compareBar = activeIntervention
      ? `
        <div class="pharma-compare-row">
          <span class="pharma-compare-label" id="lbl-pharma-compare">Comparar no 3D:</span>
          <div class="segmented-group pharma-compare-seg" role="toolbar" focusgroup="toolbar wrap" aria-labelledby="lbl-pharma-compare">
            <button
              type="button"
              id="btn-compare-drug"
              aria-pressed="${!isComparingBasal}"
              class="seg-btn ${!isComparingBasal ? 'active' : ''}"
            >
              Fármaco Ativo
            </button>
            <button
              type="button"
              id="btn-compare-basal"
              aria-pressed="${isComparingBasal}"
              class="seg-btn ${isComparingBasal ? 'active' : ''}"
            >
              Ver Basal
            </button>
          </div>
        </div>`
      : '';

    const modCount = Array.isArray(activeIntervention?.pathwayEffects)
      ? activeIntervention.pathwayEffects.length
      : 0;
    const sidebarPathwaysCtaHtml =
      activeIntervention && modCount > 0
        ? `
          <button type="button" id="btn-pharma-open-sidebar-pathways" class="pharma-sidebar-pathways-btn">
            <span class="pharma-spw-indicator" aria-hidden="true"></span>
            <span class="pharma-spw-text">
              <strong>${modCount} via${modCount > 1 ? 's' : ''} modificada${modCount > 1 ? 's' : ''} na Barra Lateral</strong>
              <small>Ver antes → depois nas Vias Neurais</small>
            </span>
            ${iconChevronRight({ size: 14 })}
          </button>`
        : '';

    const noticeHtml = resetNotice
      ? `<div class="pharma-reset-notice">${resetNotice}</div>`
      : '';

    return `
      <section class="pharma-simulator-box ${
        this.onboardingHints.pulsePharmaBox ? 'onboarding-pulse-glow' : ''
      }" aria-label="Simulador de Psicofármacos">
        <div class="pharma-header-row">
          <div>
            <span class="pharma-kicker">Modo Intervenção</span>
            <h3>Simulador de Psicofármacos</h3>
          </div>
          ${
            activeIntervention
              ? `<span class="pharma-status-tag status-${activeIntervention.statusType}">${STATUS_TYPE_LABELS[activeIntervention.statusType] || 'Fármaco'}</span>`
              : '<span class="pharma-status-tag status-basal">Estado Basal</span>'
          }
        </div>
        ${dysregHtml}
        <div class="drug-pill-list" role="toolbar" focusgroup="toolbar wrap" aria-label="Selecionar fármaco para simulação">
          <button
            type="button"
            id="btn-drug-basal"
            aria-pressed="${!activeIntervention}"
            class="drug-pill status-basal ${!activeIntervention ? 'is-active' : ''}"
            data-drug-id=""
          >
            Basal (Sem Medicação)
          </button>
          ${drugPills}
        </div>
        ${compareBar}
        ${sidebarPathwaysCtaHtml}
        ${noticeHtml}
      </section>
    `;
  }

  _renderInterventionClinicalCard(
    intervention,
    submodule,
    centroids,
    isComparingBasal,
    { isStudyActive = false } = {}
  ) {
    if (!intervention || isStudyActive) return '';

    const pathwayEffectsHtml = (intervention.pathwayEffects || [])
      .map((pe) => {
        const idx = submodule.pathways.findIndex((p) => p.name === pe.pathwayName);
        const basalPw = idx >= 0 ? submodule.pathways[idx] : null;
        const basalMeta = ACTIVITY_META[basalPw?.activity || 'normal'] || ACTIVITY_META.normal;
        const newMeta = ACTIVITY_META[pe.newActivity || 'normal'] || ACTIVITY_META.normal;

        return `
          <button
            type="button"
            class="pathway-effect-item"
            ${idx >= 0 ? `data-pidx="${idx}"` : ''}
          >
            <div class="pathway-effect-top">
              <span class="pathway-effect-name">${pe.pathwayName}</span>
              <span class="pathway-transition-pill ${newMeta.cssClass}">
                ${basalMeta.short} → ${newMeta.short}
              </span>
            </div>
            <div class="pathway-effect-desc">${pe.effectLabel}</div>
          </button>`;
      })
      .join('');

    const targetChipsHtml = (intervention.primaryTargets || [])
      .map((sid) => {
        const name = centroids?.[sid]?.name || sid;
        return `<button type="button" class="chip-btn" data-sid="${sid}">${name}</button>`;
      })
      .join('');

    const alertsHtml = (intervention.adverseAlerts || [])
      .map((al) => {
        const structName = centroids?.[al.structureId]?.name || al.structureId;
        const sevCls = al.severity === 'danger' ? 'is-danger' : 'is-warning';
        return `
          <button
            type="button"
            class="adverse-alert-card ${sevCls}"
            data-alert-sid="${al.structureId}"
            title="Clique para focar em ${structName} no 3D"
          >
            <div class="adverse-alert-head">
              <span class="adverse-alert-icon">${iconAlert({ size: 14 })}</span>
              <span class="adverse-alert-struct">${structName}</span>
              <span class="adverse-alert-focus">Focar no 3D →</span>
            </div>
            <div class="adverse-alert-title">${al.title}</div>
            <div class="adverse-alert-detail">${al.detail}</div>
          </button>`;
      })
      .join('');

    return `
      <div class="pharma-card status-border-${intervention.statusType}">
        ${
          isComparingBasal
            ? '<div class="pharma-compare-banner">Comparação ativa: visualizando o circuito <strong>Basal</strong> sem medicação no 3D.</div>'
            : ''
        }
        <div class="pharma-card-header">
          <span class="pharma-class-badge status-${intervention.statusType}">${intervention.classLabel}</span>
          <h3>${intervention.name}</h3>
        </div>

        <div class="pharma-didactic-track" aria-label="Raciocínio Terapêutico em 4 Etapas">
          <div class="pharma-step-item">
            <div class="pharma-step-label">1 · Neurotransmissores Modulados</div>
            <div class="pharma-step-val">${intervention.neurotransmittersModulated || '—'}</div>
          </div>
          <div class="pharma-step-item">
            <div class="pharma-step-label">2 · Receptor / Transportador-Alvo</div>
            <div class="pharma-step-val">${intervention.targetReceptors || '—'}</div>
          </div>
          <div class="pharma-step-item ${
            intervention.statusType === 'caution_avoid'
              ? 'is-caution-function'
              : 'is-clinical-function'
          }">
            <div class="pharma-step-label">${
              intervention.statusType === 'caution_avoid'
                ? '3 · Por que Evitar neste Transtorno'
                : '3 · Função de Tomar neste Transtorno'
            }</div>
            <div class="pharma-step-val">${intervention.clinicalFunctionInDisorder || '—'}</div>
          </div>
          <div class="pharma-step-item">
            <div class="pharma-step-label">4 · Janela de Resposta e Remissão</div>
            <div class="pharma-step-val">${intervention.remissionWindow || '—'}</div>
          </div>
        </div>

        <div class="info-block">
          <h3>Mecanismo &amp; Ação nos Circuitos</h3>
          <p>${intervention.mechanism}</p>
          ${
            pathwayEffectsHtml
              ? `<div class="pathway-effects-list">${pathwayEffectsHtml}</div>`
              : ''
          }
        </div>

        ${
          targetChipsHtml
            ? `
          <div class="info-block">
            <h3>Alvos Terapêuticos Primários (${intervention.primaryTargets.length})</h3>
            <div class="chip-list">${targetChipsHtml}</div>
          </div>`
            : ''
        }

        <div class="info-block">
          <h3>Posologia, Janela &amp; Latência</h3>
          <p>${intervention.dosingAndLatency}</p>
        </div>

        <div class="info-block info-safety">
          <h3>Alertas de Segurança &amp; Monitorização</h3>
          ${alertsHtml ? `<div class="adverse-alerts-list">${alertsHtml}</div>` : ''}
          <p>${intervention.monitoringAndInteractions}</p>
        </div>

        ${
          intervention.susRenameNote
            ? `
          <div class="info-block info-sus">
            <h3>Nota SUS / RENAME 2024</h3>
            <p>${intervention.susRenameNote}</p>
          </div>`
            : ''
        }
      </div>
    `;
  }

  _bindSimulatorControls() {
    const dysregEl = this.rootEl.querySelector('.nt-dysreg-details');
    if (dysregEl) {
      dysregEl.addEventListener('toggle', () => {
        this._isDysregOpen = dysregEl.open;
      });
    }

    this.rootEl.querySelectorAll('.drug-pill[data-drug-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const drugId = btn.dataset.drugId || null;
        this.onSelectIntervention?.(drugId);
      });
    });
    wireRovingFocusGroup(this.rootEl.querySelector('.drug-pill-list'), '.drug-pill');
    wireRovingFocusGroup(this.rootEl.querySelector('.pharma-compare-seg'), '.seg-btn');

    this.rootEl.querySelector('#btn-compare-drug')?.addEventListener('click', () => {
      this.onToggleCompareBasal?.(false);
    });
    this.rootEl.querySelector('#btn-compare-basal')?.addEventListener('click', () => {
      this.onToggleCompareBasal?.(true);
    });

    this.rootEl.querySelector('#btn-back-to-drug')?.addEventListener('click', () => {
      this.onBackToDrugCard?.();
    });

    this.rootEl.querySelector('#btn-pharma-open-sidebar-pathways')?.addEventListener('click', () => {
      this.onOpenSidebarPathways?.();
    });

    this.rootEl.querySelectorAll('.pathway-effect-item[data-pidx]').forEach((btn) => {
      const pidx = Number(btn.dataset.pidx);
      btn.addEventListener('click', () => {
        this.onInspectPathway?.(pidx);
      });
      btn.addEventListener('mouseenter', () => {
        this.onHoverFocus?.({ kind: 'pathway', pathwayIndex: pidx });
      });
      btn.addEventListener('mouseleave', () => {
        this.onHoverFocus?.(null);
      });
    });

    this.rootEl.querySelectorAll('.adverse-alert-card[data-alert-sid]').forEach((btn) => {
      const sid = btn.dataset.alertSid;
      btn.addEventListener('click', () => {
        this.onFocusAlertStructure?.(sid);
      });
      btn.addEventListener('mouseenter', () => {
        this.onHoverFocus?.({ kind: 'structure', id: sid });
      });
      btn.addEventListener('mouseleave', () => {
        this.onHoverFocus?.(null);
      });
    });
  }

  _getDisplayName(submodule, sid, centroids) {
    return (
      submodule?.structureNameOverrides?.[sid] ||
      centroids?.[sid]?.name ||
      sid
    );
  }

  _findBasesCatalogItem(submodule, sid) {
    if (!submodule) return null;
    const lists = [
      submodule.structureCatalog || [],
      submodule.catalog || [],
      submodule.macroscopiaCatalog || [],
      submodule.limbicoCatalog || [],
      submodule.girosCatalog || [],
      submodule.ventriculosCatalog || [],
      submodule.nucleosCatalog || [],
      submodule.cstcCatalog || [],
      submodule.r4Catalog || [],
      submodule.r5Catalog || [],
    ];
    for (const list of lists) {
      if (!Array.isArray(list)) continue;
      const hit = list.find((item) => item.id === sid);
      if (hit) return hit;
    }
    return null;
  }

  _renderGlossaryDetails() {
    const terms = [
      ['CSTC', 'Alças Córtico-Estriado-Tálamo-Corticais (seleção de ações, hábitos e pensamentos).'],
      ['COF / OFC', 'Córtex Orbitofrontal (avaliação de valor esperado, contingências/risco e aprendizagem reversa).'],
      ['CCA / ACC', 'Córtex Cingulado Anterior (detecção de conflito, dor emocional e saliência).'],
      ['DLPFC', 'Córtex Pré-Frontal Dorsolateral (memória de trabalho e controle executivo).'],
      ['vmPFC / CPFvm', 'Córtex Pré-Frontal Ventromedial (extinção do medo e freio sobre a amígdala).'],
      ['VTA', 'Área Tegmentar Ventral (origem da dopamina mesolímbica e mesocortical).'],
      ['NAc', 'Núcleo Accumbens / Estriado Ventral (recompensa, motivação e saliência).'],
      ['BNST', 'Núcleo do Leito da Estria Terminal / Amígdala Estendida (ansiedade sustentada).'],
      ['SEP', 'Sintomas Extrapiramidais (parkinsonismo, acatisia, distonia por bloqueio D2 nigroestriatal).'],
      ['SNM', 'Síndrome Neuroléptica Maligna (emergência: rigidez, febre, disautonomia, ↑ CPK).'],
      ['LPE / CU', 'Emoções Pró-Sociais Limitadas / Traços Callous-Unemotional no Transtorno de Conduta.'],
      ['COWS', 'Clinical Opiate Withdrawal Scale (escala clínica de abstinência de opioides).'],
    ];
    return `
      <details class="glossary-details">
        <summary class="glossary-summary">Glossário de Siglas (${terms.length})</summary>
        <div class="glossary-list">
          ${terms
            .map(
              ([abbr, desc]) =>
                `<div class="glossary-item" title="${desc}"><span class="glossary-abbr">${abbr}</span><span>${desc}</span></div>`
            )
            .join('')}
        </div>
      </details>
    `;
  }

  _renderDifferentialNoteBlock(diffNote) {
    if (!diffNote) return '';
    const items = Array.isArray(diffNote.items) ? diffNote.items : [];
    const rowsHtml = items
      .map(
        (row) => `
        <div class="diff-note-row">
          <div class="diff-note-aspect">${row.aspect || ''}</div>
          <div class="diff-note-cols">
            <div class="diff-note-cell is-cat">
              <span class="diff-note-col-tag">Catatonia</span>
              <p>${row.catatonia || ''}</p>
            </div>
            <div class="diff-note-cell is-del">
              <span class="diff-note-col-tag">Delirium</span>
              <p>${row.delirium || ''}</p>
            </div>
          </div>
        </div>`
      )
      .join('');

    return `
      <div class="info-block differential-note-card" id="inspector-differential-note">
        <div class="diff-note-kicker">Diagnóstico Diferencial Crítico</div>
        <h3>${diffNote.title || 'Catatonia vs. Delirium'}</h3>
        ${diffNote.summary ? `<p class="diff-note-summary">${diffNote.summary}</p>` : ''}
        ${rowsHtml ? `<div class="diff-note-table">${rowsHtml}</div>` : ''}
      </div>
    `;
  }

  _renderMriPresetsBlock(mriPresets = []) {
    if (!Array.isArray(mriPresets) || mriPresets.length === 0) return '';
    const btnsHtml = mriPresets
      .map(
        (preset) => `
        <button type="button" class="bases-mri-preset-btn" data-mri-preset-id="${preset.id}">
          <div class="bases-mri-preset-title">${iconActivity({ size: 13 })} ${preset.label}</div>
          <div class="bases-mri-preset-desc">${preset.description}</div>
        </button>`
      )
      .join('');
    return `
      <div class="info-block bases-mri-presets-box">
        <h3>Exames Neurorradiológicos (Atalhos de RM)</h3>
        <div class="bases-mri-presets-list">${btnsHtml}</div>
      </div>
    `;
  }

  _bindMriPresetsEvents(mriPresets = []) {
    if (!Array.isArray(mriPresets) || mriPresets.length === 0) return;
    this.rootEl.querySelectorAll('.bases-mri-preset-btn[data-mri-preset-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pid = btn.dataset.mriPresetId;
        const preset = mriPresets.find((p) => p.id === pid);
        if (preset) this.onJumpToMriPreset?.(preset);
      });
    });
  }

  _renderAnxietyComparisonBlock(comparison, selectedSyndromeId = null) {
    if (!comparison || !Array.isArray(comparison.syndromes)) return '';
    const activeSyn =
      comparison.syndromes.find((s) => s.id === selectedSyndromeId) || null;
    const pillsHtml = comparison.syndromes
      .map(
        (s) => `
        <button
          type="button"
          class="bases-syndrome-btn ${activeSyn?.id === s.id ? 'is-active' : ''}"
          data-syndrome-id="${s.id}"
        >
          ${s.label}
        </button>`
      )
      .join('');
    return `
      <div class="info-block bases-anxiety-compare" id="inspector-anxiety-compare">
        <div class="bases-compare-head">
          <h3>${comparison.title}</h3>
          ${
            activeSyn
              ? '<button type="button" id="btn-clear-anxiety-syn" class="mini-btn">Limpar</button>'
              : ''
          }
        </div>
        <div class="bases-syndrome-pills">${pillsHtml}</div>
        ${
          activeSyn
            ? `
          <div class="bases-syndrome-detail">
            <p><strong>Clínica:</strong> ${activeSyn.clinicalPattern}</p>
            <p><strong>Circuito:</strong> ${activeSyn.keyMechanism}</p>
          </div>`
            : '<p class="inspector-hint">Selecione um quadro acima para destacar no 3D o circuito específico (ex.: BNST no TAG vs. Amígdala/PAG/LC no Pânico).</p>'
        }
      </div>
    `;
  }

  _bindAnxietyComparisonEvents(comparison, selectedSyndromeId) {
    if (!comparison) return;
    this.rootEl.querySelectorAll('.bases-syndrome-btn[data-syndrome-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const synId = btn.dataset.syndromeId;
        if (selectedSyndromeId === synId) {
          this.onSelectAnxietySyndrome?.(null);
          return;
        }
        const syn = comparison.syndromes.find((s) => s.id === synId) || null;
        this.onSelectAnxietySyndrome?.(syn);
      });
    });
    this.rootEl.querySelector('#btn-clear-anxiety-syn')?.addEventListener('click', () => {
      this.onSelectAnxietySyndrome?.(null);
    });
  }

  _renderMonoamineComparisonBlock(comparison, selectedMonoamineId = null) {
    if (!comparison || !Array.isArray(comparison.items)) return '';
    const activeItem =
      comparison.items.find((item) => item.id === selectedMonoamineId) || null;
    const pillsHtml = comparison.items
      .map(
        (item) => `
        <button
          type="button"
          class="bases-syndrome-btn bases-monoamine-btn ${activeItem?.id === item.id ? 'is-active' : ''}"
          data-monoamine-id="${item.id}"
        >
          ${item.label}
        </button>`
      )
      .join('');
    return `
      <div class="info-block bases-monoamine-panel" id="inspector-monoamine-panel">
        <div class="bases-compare-head">
          <h3>${comparison.title}</h3>
          ${
            activeItem
              ? '<button type="button" id="btn-clear-monoamine" class="mini-btn">Limpar</button>'
              : ''
          }
        </div>
        <div class="bases-syndrome-pills bases-monoamine-pills">${pillsHtml}</div>
        ${
          activeItem
            ? `
          <div class="bases-syndrome-detail">
            <p><strong>Origem:</strong> ${activeItem.originNucleus}</p>
            <p><strong>Alvos Límbicos:</strong> ${activeItem.limbicTargets}</p>
            <p><strong>Quadro na Depressão:</strong> ${activeItem.clinicalDeficit}</p>
          </div>`
            : '<p class="inspector-hint">Selecione uma monoamina (5-HT, NA ou DA) para destacar o núcleo de origem, alvos límbicos e a via correspondente no 3D.</p>'
        }
      </div>
    `;
  }

  _bindMonoamineComparisonEvents(comparison, selectedMonoamineId) {
    if (!comparison) return;
    this.rootEl.querySelectorAll('.bases-monoamine-btn[data-monoamine-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mid = btn.dataset.monoamineId;
        if (selectedMonoamineId === mid) {
          this.onSelectMonoamine?.(null);
          return;
        }
        const item = comparison.items.find((i) => i.id === mid) || null;
        this.onSelectMonoamine?.(item);
      });
    });
    this.rootEl.querySelector('#btn-clear-monoamine')?.addEventListener('click', () => {
      this.onSelectMonoamine?.(null);
    });
  }

  _renderRewardVsLimbicBlock(note) {
    if (!note) return '';
    return `
      <div class="info-block info-highlight bases-reward-limbic-box">
        <h3>${note.title}</h3>
        <p><strong>Circuito de Recompensa:</strong> ${note.rewardSummary}</p>
        <p style="margin-top:6px;"><strong>Integração Límbica:</strong> ${note.limbicBridge}</p>
        <p style="margin-top:6px;"><strong>Mesolímbica vs. Mesocortical:</strong> ${note.mesolimbicVsMesocortical}</p>
      </div>
    `;
  }

  _renderMousePartyTableBlock(table, selectedMouseDrugId = null) {
    if (!table || !Array.isArray(table.drugs)) return '';
    const activeDrug = table.drugs.find((d) => d.id === selectedMouseDrugId) || null;
    const rowsHtml = table.drugs
      .map(
        (d) => `
        <button
          type="button"
          class="mouse-drug-row ${activeDrug?.id === d.id ? 'is-active' : ''}"
          data-mouse-drug-id="${d.id}"
        >
          <div class="mouse-drug-row-head">
            <span class="mouse-drug-name">${d.label}</span>
            <span class="mouse-drug-nt">${d.neurotransmitter}</span>
          </div>
          ${
            activeDrug?.id === d.id
              ? `<p class="mouse-drug-mech">${d.mechanism}</p>`
              : ''
          }
        </button>`
      )
      .join('');
    return `
      <div class="info-block bases-mouse-party-box" id="inspector-mouse-party">
        <div class="bases-compare-head">
          <h3>${table.title}</h3>
          ${
            activeDrug
              ? '<button type="button" id="btn-clear-mouse-drug" class="mini-btn">Limpar</button>'
              : ''
          }
        </div>
        <p class="inspector-hint" style="margin-bottom:8px;">${table.source}. Clique em uma das 7 substâncias para destacar seu alvo no 3D.</p>
        <div class="bases-mouse-party-table">${rowsHtml}</div>
      </div>
    `;
  }

  _bindMousePartyTableEvents(table, selectedMouseDrugId) {
    if (!table) return;
    this.rootEl.querySelectorAll('.mouse-drug-row[data-mouse-drug-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const did = btn.dataset.mouseDrugId;
        if (selectedMouseDrugId === did) {
          this.onSelectMousePartyDrug?.(null);
          return;
        }
        const drug = table.drugs.find((d) => d.id === did) || null;
        this.onSelectMousePartyDrug?.(drug);
      });
    });
    this.rootEl.querySelector('#btn-clear-mouse-drug')?.addEventListener('click', () => {
      this.onSelectMousePartyDrug?.(null);
    });
  }

  _renderNuggetsTimelineBlock(timeline, selectedNuggetsStageId = null) {
    if (!timeline || !Array.isArray(timeline.stages)) return '';
    const activeStage = timeline.stages.find((s) => s.id === selectedNuggetsStageId) || null;
    const stagesHtml = timeline.stages
      .map(
        (s) => `
        <button
          type="button"
          class="nuggets-stage-btn ${activeStage?.id === s.id ? 'is-active' : ''}"
          data-nugget-id="${s.id}"
        >
          <div class="nuggets-stage-title">${s.stepLabel}</div>
          <p class="nuggets-stage-desc">${s.neurobiology}</p>
        </button>`
      )
      .join('');
    return `
      <div class="info-block bases-nuggets-box" id="inspector-nuggets-timeline">
        <div class="bases-compare-head">
          <h3>${timeline.title}</h3>
          ${
            activeStage
              ? '<button type="button" id="btn-clear-nugget" class="mini-btn">Limpar</button>'
              : ''
          }
        </div>
        <p class="inspector-hint" style="margin-bottom:8px;">${timeline.source}. Clique em um estágio para visualizar a transição anatômica no 3D.</p>
        <div class="bases-nuggets-timeline">${stagesHtml}</div>
      </div>
    `;
  }

  _bindNuggetsTimelineEvents(timeline, selectedNuggetsStageId) {
    if (!timeline) return;
    this.rootEl.querySelectorAll('.nuggets-stage-btn[data-nugget-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nid = btn.dataset.nuggetId;
        if (selectedNuggetsStageId === nid) {
          this.onSelectNuggetsStage?.(null);
          return;
        }
        const stage = timeline.stages.find((s) => s.id === nid) || null;
        this.onSelectNuggetsStage?.(stage);
      });
    });
    this.rootEl.querySelector('#btn-clear-nugget')?.addEventListener('click', () => {
      this.onSelectNuggetsStage?.(null);
    });
  }

  _renderSelectorPillsBlock(
    data,
    selectedId,
    { panelId, btnClass, dataAttr, clearBtnId, detailFields, emptyHint }
  ) {
    if (!data || !Array.isArray(data.items)) return '';
    const activeItem = data.items.find((item) => item.id === selectedId) || null;
    const pillsHtml = data.items
      .map(
        (item) => `
        <button
          type="button"
          class="bases-syndrome-btn ${btnClass} ${activeItem?.id === item.id ? 'is-active' : ''}"
          ${dataAttr}="${item.id}"
        >
          ${item.label}
        </button>`
      )
      .join('');
    const detailHtml = activeItem
      ? `
        <div class="bases-syndrome-detail">
          ${detailFields
            .map(([label, key]) => `<p><strong>${label}:</strong> ${activeItem[key]}</p>`)
            .join('')}
        </div>`
      : `<p class="inspector-hint">${emptyHint}</p>`;
    return `
      <div class="info-block bases-monoamine-panel" id="${panelId}">
        <div class="bases-compare-head">
          <h3>${data.title}</h3>
          ${activeItem ? `<button type="button" id="${clearBtnId}" class="mini-btn">Limpar</button>` : ''}
        </div>
        <div class="bases-syndrome-pills bases-monoamine-pills">${pillsHtml}</div>
        ${detailHtml}
      </div>
    `;
  }

  _bindSelectorPillsEvents(data, selectedId, { btnClass, dataAttr, clearBtnId, callback }) {
    if (!data) return;
    this.rootEl.querySelectorAll(`.${btnClass}[${dataAttr}]`).forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute(dataAttr);
        if (selectedId === id) {
          callback?.(null);
          return;
        }
        const item = data.items.find((entry) => entry.id === id) || null;
        callback?.(item);
      });
    });
    this.rootEl.querySelector(`#${clearBtnId}`)?.addEventListener('click', () => {
      callback?.(null);
    });
  }

  _renderClinicalDimensionsBlock(summary) {
    if (!summary || !Array.isArray(summary.dimensions)) return '';
    const cardsHtml = summary.dimensions
      .map(
        (d) => `
        <div class="bases-dim-card">
          <strong>${d.label}</strong>
          <p>${d.correlate}</p>
        </div>`
      )
      .join('');
    return `
      <div class="info-block bases-clinical-triad">
        <h3>${summary.title}</h3>
        <div class="bases-triad-list">${cardsHtml}</div>
      </div>
    `;
  }

  _renderAuditorySimulationBlock(linkSpec) {
    if (!linkSpec?.url) return '';
    return `
      <div class="info-block info-highlight bases-youtube-card">
        <h3>${linkSpec.title}</h3>
        <p>${linkSpec.description}</p>
        <div class="bases-youtube-actions">
          <a
            href="${linkSpec.url}"
            target="_blank"
            rel="noopener noreferrer"
            class="bases-youtube-btn"
          >
            ${linkSpec.buttonLabel}
          </a>
          <button type="button" class="mini-btn" data-sid="r3_stg">Ver STG / Heschl no 3D</button>
        </div>
      </div>
    `;
  }

  _renderHcp1065ProvenanceBox() {
    return '';
  }

  _renderBasesSpecificSummary(
    axis,
    submodule,
    centroids,
    {
      isGuidedActive = false,
      isStudyActive = false,
      basesSubmode = null,
      hcpProvenance = null,
    } = {}
  ) {
    const activeSubMeta =
      (submodule.submodes || []).find((m) => m.id === basesSubmode) || submodule.submodes?.[0];
    const submodeId = activeSubMeta?.id || '';
    const subIds = submodule.submodeStructures?.[submodeId] || submodule.structures || [];
    const renderChips = (ids) =>
      (ids || [])
        .map(
          (sid) =>
            `<button type="button" class="chip-btn" data-sid="${sid}">${this._getDisplayName(
              submodule,
              sid,
              centroids
            )}</button>`
        )
        .join('');

    let bodyHtml = '';
    if (submodeId === 'macroscopia') {
      const groups = [
        {
          title: 'Telencéfalo — Lobos & Giros Principais',
          ids: ['r2_lobe_frontal', 'r2_gyrus_precentral', 'r2_gyrus_postcentral', 'r2_lobe_temporal', 'insula'],
        },
        {
          title: 'Tronco Encefálico & Cerebelo',
          ids: ['r2_mesencefalo', 'r2_ponte', 'r2_bulbo', 'r2_cerebelo'],
        },
      ];
      const groupsHtml = groups
        .map((g) => `<div class="info-block"><h3>${g.title}</h3><div class="chip-list">${renderChips(g.ids)}</div></div>`)
        .join('');
      bodyHtml = `
        <div class="info-block info-highlight">
          <h3>Anatomia Macroscópica &amp; Topografia Encefálica</h3>
          <p>Explore no 3D os marcos macroscópicos: lobos frontal e temporal, giros pré-central (motor) e pós-central (somestésico), ínsula profunda, tronco encefálico (mesencéfalo, ponte, bulbo) e cerebelo.</p>
        </div>
        ${groupsHtml}
      `;
    } else if (submodeId === 'giros_ft') {
      const frontalChips = renderChips(['r3_sfg', 'r3_mfg', 'r3_ifg', 'r3_ofc_gyri', 'r2_gyrus_precentral']);
      const temporalChips = renderChips(['r3_stg', 'r3_heschl', 'r3_mtg', 'r3_itg_fusiform']);
      bodyHtml = `
        <div class="info-block info-highlight">
          <h3>Morfologia Frontotemporal — Giros Frontais &amp; Temporais</h3>
          <p>Explore os giros frontais (especialmente o Giro Frontal Médio / DLPFC e área de Broca) e os giros temporais — com destaque para o <strong>Giro Temporal Superior (STG)</strong> e o <strong>Giro de Heschl (A1)</strong> oculto em sua face dorsal.</p>
        </div>
        <div class="info-block">
          <h3>Giros do Lobo Frontal (5)</h3>
          <div class="chip-list">${frontalChips}</div>
        </div>
        <div class="info-block">
          <h3>Giros do Lobo Temporal (4)</h3>
          <div class="chip-list">${temporalChips}</div>
        </div>
      `;
    } else if (submodeId === 'cpf_controle') {
      const gage = !isStudyActive ? submodule.phineasGageBox : null;
      const gageHtml = gage
        ? `
          <div class="info-block" style="border-left:3px solid rgba(245, 158, 11, 0.78); padding-left:11px;">
            <h3>${gage.title}</h3>
            <p>${gage.summary}</p>
            <div class="chip-list" style="margin-top:8px;">${renderChips(gage.highlightStructures || [])}</div>
          </div>`
        : '';
      bodyHtml = `
        <div class="info-block info-highlight">
          <h3>Córtex Pré-Frontal e Controle Inibitório</h3>
          <p>Explore as subdivisões do córtex pré-frontal envolvidas na modulação executiva e emocional: <strong>CPFvm / Giro Reto</strong>, <strong>OFC Lateral</strong>, <strong>IFG Parte Orbital (VLPFC)</strong>, <strong>DLPFC</strong>, <strong>SFG</strong>, <strong>ACC</strong> e <strong>Ínsula</strong>.</p>
        </div>
        <div class="info-block">
          <h3>Subdivisões do CPF &amp; Ínsula (${subIds.length})</h3>
          <div class="chip-list">${renderChips(subIds)}</div>
        </div>
        ${gageHtml}
      `;
    } else if (submodeId === 'limbico') {
      bodyHtml = `
        <div class="info-block info-highlight">
          <h3>Componentes do Sistema Límbico</h3>
          <p>O lobo límbico em anel (giro do cíngulo + giro para-hipocampal) articula-se a estruturas subcorticais profundas: hipocampo, amígdala, corpos mamilares, tálamo anterior, hipotálamo e núcleo accumbens/área septal.</p>
        </div>
        <div class="info-block">
          <h3>Estruturas Límbicas (${subIds.length})</h3>
          <div class="chip-list">${renderChips(subIds)}</div>
        </div>
        <p class="inspector-hint">Clique em qualquer estrutura acima ou diretamente no cérebro 3D para abrir limites, conexões e correlação clínica.</p>
      `;
    } else if (submodeId === 'papez') {
      const tractsHtml = (submodule.papezPathways || submodule.pathways || [])
        .map((pw, idx) => `<button type="button" class="chip-btn papez-tract-btn" data-pw-idx="${idx}">${pw.name}</button>`)
        .join('');
      bodyHtml = `
        <div class="info-block info-highlight">
          <h3>${submodule.papezOverview?.title || 'Circuito de Papez'}</h3>
          <p>${submodule.papezOverview?.summary || 'Anel hipocampo-mamilo-tálamo-cingular central para consolidação de memória episódica e regulação afetiva.'}</p>
          ${submodule.papezOverview?.sequence ? `<p style="margin-top:8px; font-size:12px; color:#bae6fd;"><strong>Sequência:</strong> ${submodule.papezOverview.sequence}</p>` : ''}
        </div>
        <div class="info-block">
          <h3>Estações Cinzentas (${subIds.length})</h3>
          <div class="chip-list">${renderChips(subIds)}</div>
        </div>
        ${tractsHtml ? `<div class="info-block"><h3>Tratos do Circuito (Anel Animado 3D)</h3><div class="chip-list">${tractsHtml}</div></div>` : ''}
      `;
    } else if (submodeId === 'temporal_limbico') {
      bodyHtml = `
        <div class="info-block info-highlight">
          <h3>Amígdala, Região Temporal Medial e PAG</h3>
          <p>Identifique a <strong>Amígdala</strong>, sua extensão pela <strong>Amígdala Estendida (BNST)</strong>, o bloco temporal medial (<strong>Polo Temporal</strong>, <strong>Córtex Entorrinal</strong>, <strong>Giro Para-hipocampal</strong> e <strong>Hipocampo</strong>), o <strong>Accumbens</strong>, o <strong>Hipotálamo</strong> e a <strong>PAG</strong>.</p>
        </div>
        <div class="info-block">
          <h3>Estruturas Límbicas &amp; Efetoras (${subIds.length})</h3>
          <div class="chip-list">${renderChips(subIds)}</div>
        </div>
      `;
    } else if (submodeId === 'circuito_cpf_amigdala') {
      const tractsHtml = (submodule.cpfAmygdalaPathways || submodule.pathways || [])
        .map((pw, idx) => `<button type="button" class="chip-btn papez-tract-btn" data-pw-idx="${idx}">${pw.name}</button>`)
        .join('');
      bodyHtml = `
        <div class="info-block info-highlight">
          <h3>${submodule.cpfAmygdalaOverview?.title || 'Circuito CPF–Amígdala'}</h3>
          <p>${submodule.cpfAmygdalaOverview?.summary || 'Regulação top-down do córtex pré-frontal ventromedial/orbitofrontal sobre a reatividade amigdaliana.'}</p>
          ${submodule.cpfAmygdalaOverview?.sequence ? `<p style="margin-top:8px; font-size:12px; color:#bae6fd;"><strong>Sequência Fisiológica:</strong> ${submodule.cpfAmygdalaOverview.sequence}</p>` : ''}
        </div>
        ${tractsHtml ? `<div class="info-block"><h3>Feixes do Circuito (Clique para Isolar no 3D)</h3><div class="chip-list">${tractsHtml}</div></div>` : ''}
        <div class="info-block">
          <h3>Estações do Circuito (${subIds.length})</h3>
          <div class="chip-list">${renderChips(subIds)}</div>
        </div>
      `;
    } else if (submodeId === 'nucleos_base' || submodeId === 'alcas_cstc') {
      const tractsHtml = (submodule.cstcPathways || submodule.pathways || [])
        .map((pw, idx) => `<button type="button" class="chip-btn papez-tract-btn" data-pw-idx="${idx}">${pw.name}</button>`)
        .join('');
      bodyHtml = `
        <div class="info-block info-highlight">
          <h3>${activeSubMeta?.title || (submodeId === 'alcas_cstc' ? 'Alças Córtico-Estriado-Tálamo-Corticais (CSTC)' : 'Núcleos da Base & Estriado')}</h3>
          <p>${activeSubMeta?.description || 'Núcleos subcorticais do atlas CIT168 (Caudado, Putâmen, Accumbens, GPe, GPi, STN, SNc/SNr e Tálamo) integrados em alças paralelas motoras, associativas e límbicas.'}</p>
        </div>
        ${tractsHtml ? `<div class="info-block"><h3>Alças &amp; Vias Ativas (Clique para Isolar no 3D)</h3><div class="chip-list">${tractsHtml}</div></div>` : ''}
        <div class="info-block">
          <h3>Estruturas Ativas (${subIds.length})</h3>
          <div class="chip-list">${renderChips(subIds)}</div>
        </div>
      `;
    } else if (submodeId === 'vias_5ht_da') {
      const tractsHtml = (submodule.monoamineR4Pathways || submodule.pathways || [])
        .map((pw, idx) => `<button type="button" class="chip-btn papez-tract-btn" data-pw-idx="${idx}">${pw.name}</button>`)
        .join('');
      bodyHtml = `
        <div class="info-block info-highlight">
          <h3>${submodule.monoamineR4Overview?.title || 'Sistemas Monoaminérgicos (5-HT, DA e NA)'}</h3>
          <p>${submodule.monoamineR4Overview?.summary || 'Projeções ascendentes dos Núcleos da Rafe (5-HT), VTA/SNc (DA) e Locus Coeruleus (NA) para o córtex pré-frontal e sistema límbico.'}</p>
          ${submodule.monoamineR4Overview?.contrast ? `<p style="margin-top:8px; font-size:12px; color:#fde68a;"><strong>Contraste Funcional:</strong> ${submodule.monoamineR4Overview.contrast}</p>` : ''}
        </div>
        ${tractsHtml ? `<div class="info-block"><h3>Vias Monoaminérgicas</h3><div class="chip-list">${tractsHtml}</div></div>` : ''}
        <div class="info-block">
          <h3>Núcleos de Origem &amp; Alvos (${subIds.length})</h3>
          <div class="chip-list">${renderChips(subIds)}</div>
        </div>
      `;
    } else if (submodeId === 'eixo_hpa') {
      const tractsHtml = (submodule.hpaPathways || submodule.pathways || [])
        .map((pw, idx) => `<button type="button" class="chip-btn papez-tract-btn" data-pw-idx="${idx}">${pw.name}</button>`)
        .join('');
      bodyHtml = `
        <div class="info-block info-highlight">
          <h3>${submodule.hpaOverview?.title || 'Fisiologia do Eixo HPA'}</h3>
          <p>${submodule.hpaOverview?.summary || 'Integração neuroendócrina do estresse: Amígdala e Hipocampo modulam o Hipotálamo (CRH) → Hipófise (ACTH) → Cortisol, com retroalimentação negativa hipocampal.'}</p>
          ${submodule.hpaOverview?.sequence ? `<p style="margin-top:8px; font-size:12px; color:#bae6fd;"><strong>Sequência Fisiológica:</strong> ${submodule.hpaOverview.sequence}</p>` : ''}
        </div>
        ${tractsHtml ? `<div class="info-block"><h3>Etapas do Eixo HPA (Clique para Isolar no 3D)</h3><div class="chip-list">${tractsHtml}</div></div>` : ''}
        <div class="info-block">
          <h3>Estações Neuroendócrinas &amp; Límbicas (${subIds.length})</h3>
          <div class="chip-list">${renderChips(subIds)}</div>
        </div>
      `;
    } else if (submodeId === 'conectividade_hcp1065') {
      const provHtml = this._renderHcp1065ProvenanceBox(hcpProvenance, isStudyActive);
      bodyHtml = `
        <div class="info-block info-highlight">
          <h3>Conectividade Cerebral — Tractografia Real HCP1065 (DTI-RGB)</h3>
          <p>Fibras populacionais reais do atlas <strong>HCP1065</strong> registradas no espaço estereotáxico <strong>MNI152 2009c</strong> e renderizadas com codificação direcional <strong>DTI DEC-RGB</strong> pelo vetor tangente local:</p>
          <ul style="margin:8px 0 0 18px; padding:0; font-size:12px;">
            <li><strong style="color:#f87171;">Vermelho (|tx|):</strong> Esquerda ↔ Direita (ex.: <em>Forceps Minor / Joelho do Corpo Caloso</em>)</li>
            <li><strong style="color:#4ade80;">Verde (|ty|):</strong> Anterior ↔ Posterior (ex.: <em>Feixe do Cíngulo</em>, <em>Fascículo Uncinado</em>)</li>
            <li><strong style="color:#60a5fa;">Azul (|tz|):</strong> Superior ↔ Inferior (ex.: colunas do <em>Fórnix</em>, <em>Radiação Talâmica Anterior</em>)</li>
          </ul>
        </div>
        <div class="info-block">
          <h3>Feixes Tractográficos (${subIds.length} — Clique no 3D ou no Chip)</h3>
          <div class="chip-list">${renderChips(subIds)}</div>
        </div>
        ${provHtml}
      `;
    } else if (submodeId === 'substratos_tp') {
      bodyHtml = `
        <div class="info-block info-highlight">
          <h3>Substratos Pré-Frontais, Límbicos &amp; DMN</h3>
          <p>Explore o marcador topográfico central — o <strong>Giro do Cíngulo Anterior (ACC)</strong> adiante do <strong>Joelho do Corpo Caloso</strong> — junto a <strong>OFC</strong>, <strong>CPFvm</strong>, <strong>VLPFC</strong>, <strong>DLPFC</strong>, polo posterior da <strong>DMN (Cíngulo Posterior / Pré-cúneo)</strong>, <strong>Amígdala</strong>, <strong>Ínsula</strong>, <strong>Hipocampo</strong> e <strong>BNST</strong>.</p>
        </div>
        <div class="info-block">
          <h3>Estruturas Ativas (${subIds.length})</h3>
          <div class="chip-list">${renderChips(subIds)}</div>
        </div>
      `;
    } else if (submodeId === 'ventriculos') {
      bodyHtml = `
        <div class="info-block info-highlight">
          <h3>Sistema Ventricular — Marcos Estruturais (RM / 3D)</h3>
          <p>Referências ventriculares em espaço MNI152 2009c (cornos frontal, temporal e occipital dos ventrículos laterais, 3º e 4º ventrículos), úteis para avaliação de ventriculomegalia <em>ex-vacuo</em> na esquizofrenia e nos transtornos neurocognitivos.</p>
        </div>
        <div class="info-block">
          <h3>Cavidades Ventriculares (${subIds.length})</h3>
          <div class="chip-list">${renderChips(subIds)}</div>
        </div>
      `;
    } else {
      bodyHtml = `
        <div class="info-block info-highlight">
          <h3>${activeSubMeta?.title || submodule.label}</h3>
          <p>${activeSubMeta?.description || 'Explore as estruturas neuroanatômicas calibradas no espaço estereotáxico MNI152 2009c.'}</p>
        </div>
        <div class="info-block">
          <h3>Estruturas Ativas (${subIds.length})</h3>
          <div class="chip-list">${renderChips(subIds)}</div>
        </div>
      `;
    }

    const mriPresetsHtml = this._renderMriPresetsBlock(submodule.mriPresets);

    this.rootEl.innerHTML = `
      ${this._renderModeBar({ hasSubmodule: true, isGuidedActive, isStudyActive })}
      <div class="inspector-header">
        <div>
          <span class="pill pill-accent">${axis.title}</span>
          <h2>${activeSubMeta?.title || submodule.label}</h2>
        </div>
      </div>
      <div class="inspector-body">
        ${bodyHtml}
        ${mriPresetsHtml}
      </div>
    `;

    this._bindModeBar();
    this._bindInteractiveChips();
    this._bindMriPresetsEvents(submodule.mriPresets);
    this.rootEl.querySelectorAll('.papez-tract-btn[data-pw-idx]').forEach((btn) => {
      const pidx = Number(btn.dataset.pwIdx);
      btn.addEventListener('click', () => {
        this.onInspectPathway?.(pidx);
      });
      btn.addEventListener('mouseenter', () => {
        this.onHoverFocus?.({ kind: 'pathway', pathwayIndex: pidx });
      });
      btn.addEventListener('mouseleave', () => {
        this.onHoverFocus?.(null);
      });
    });
  }

  _renderBasesStructureCard(
    userData,
    axis,
    submodule,
    catalogItem,
    centroids,
    {
      isGuidedActive = false,
      isStudyActive = false,
      hcpProvenance = null,
    } = {}
  ) {
    const relatedIds = [
      ...(catalogItem.relatedIds || []),
    ];
    const relatedChips = relatedIds
      .map((rid) => `<button type="button" class="chip-btn" data-sid="${rid}">${this._getDisplayName(submodule, rid, centroids)}</button>`)
      .join('');

    const tractProvHtml =
      userData?.kind === 'tract'
        ? this._renderHcp1065ProvenanceBox(hcpProvenance, isStudyActive)
        : '';

    this.rootEl.innerHTML = `
      ${this._renderModeBar({ hasSubmodule: true, isGuidedActive, isStudyActive })}
      <div class="inspector-header">
        <div>
          <div class="pill-row">
            <span class="pill pill-accent">${catalogItem.subGroup || 'Bases Neuroanatômicas'}</span>
            <span class="pill pill-neutral">${catalogItem.provenanceBadge || 'MNI152 2009c'}</span>
          </div>
          <h2>${catalogItem.name}</h2>
          <div class="meta-line">${axis?.title || 'Bases Neuroanatômicas'} · Hemisfério: ${
      userData.hemisphere === 'left'
        ? 'Esquerdo'
        : userData.hemisphere === 'right'
        ? 'Direito'
        : 'Mediano / Bilateral'
    }</div>
        </div>
      </div>
      <div class="inspector-body">
        <div class="back-to-module-bar">
          <button type="button" id="btn-back-to-module" class="back-to-module-btn">${iconArrowLeft({ size: 13 })} Voltar ao resumo do módulo</button>
        </div>
        <div class="info-block">
          <h3>Localização e Limites</h3>
          <p>${catalogItem.origin}</p>
        </div>
        <div class="info-block">
          <h3>Conexões e Relações</h3>
          <p>${catalogItem.branchesOrDrainage}</p>
        </div>
        <div class="info-block info-highlight">
          <h3>Função Principal</h3>
          <p>${catalogItem.territory}</p>
        </div>
        <div class="info-block">
          <h3>Correlação Clínica</h3>
          <p>${catalogItem.clinicalKey}</p>
        </div>
        ${tractProvHtml}
        ${
          relatedChips
            ? `<div class="info-block"><h3>Conexões Diretas</h3><div class="chip-list">${relatedChips}</div></div>`
            : ''
        }
      </div>
    `;

    this._bindModeBar();
    this._bindInteractiveChips();
    this.rootEl.querySelector('#btn-back-to-module')?.addEventListener('click', () => {
      this.onClearPathwaySelection?.();
    });
    this._applyContextTransition(`bases:${submodule?.id || 'none'}:${userData?.id || 'none'}:${userData?.hemisphere || ''}`);
  }

  showSubmoduleSummary(
    problem,
    submodule,
    centroids,
    {
      isGuidedActive = false,
      isStudyActive = false,
      guidedStudy = null,
      selectedSubstanceId = null,
      selectedTpId = null,
      interventions = [],
      neurotransmitterDysregulation = [],
      activeIntervention = null,
      isComparingBasal = false,
      resetNotice = null,
      basesSubmode = null,
      selectedAnxietySyndromeId = null,
      selectedMonoamineId = null,
      selectedMouseDrugId = null,
      selectedNuggetsStageId = null,
      selectedSchizoPathwayId = null,
      selectedSchizoNtId = null,
      selectedAggressionTypeId = null,
      selectedTpMirrorId = null,
      selectedBpdDomainId = null,
      selectedHpaPathologyId = null,
      hcpProvenance = null,
    } = {}
  ) {
    if (Array.isArray(submodule?.submodes) && submodule.submodes.length > 0) {
      this._renderBasesSpecificSummary(problem, submodule, centroids, {
        isGuidedActive,
        isStudyActive,
        basesSubmode,
        hcpProvenance,
      });
      return;
    }

    const knowledgeKey = submodule.pharmacologySubmoduleId || submodule.id;
    const knowledge = SUBMODULE_KNOWLEDGE[knowledgeKey];
    const chips = submodule.structures
      .map((sid) => {
        const name = this._getDisplayName(submodule, sid, centroids);
        return `<button type="button" class="chip-btn" data-sid="${sid}">${name}</button>`;
      })
      .join('');

    const simulatorHtml = this._renderInterventionSimulator({
      interventions,
      neurotransmitterDysregulation,
      activeIntervention,
      isComparingBasal,
      resetNotice,
      isStudyActive,
    });

    const clinicalCardHtml = activeIntervention
      ? this._renderInterventionClinicalCard(
          activeIntervention,
          submodule,
          centroids,
          isComparingBasal,
          { isStudyActive }
        )
      : '';

    const substanceComparison = guidedStudy?.submodules?.[submodule.id]?.substanceComparison || null;
    const substanceCompareHtml =
      submodule.id === 'recompensa_craving' && substanceComparison
        ? `
          <div class="info-block substance-compare-panel" id="inspector-substance-compare">
            <h3>Comparador por Substância (6 Drogas)</h3>
            ${renderSubstanceComparisonHtml(substanceComparison, selectedSubstanceId, {
              showClearBtn: Boolean(selectedSubstanceId),
              fallbackFirst: false,
            })}
          </div>
        `
        : '';

    const clusterComparison =
      guidedStudy?.submodules?.[submodule.id]?.clusterComparison ||
      (submodule.enableClusterTpSelector ? guidedStudy?.submodules?.outros_tp?.clusterComparison : null) ||
      null;
    const clusterCompareHtml =
      !isStudyActive &&
      (submodule.id === 'outros_tp' || submodule.enableClusterTpSelector) &&
      clusterComparison
        ? `
          <div class="info-block cluster-compare-panel" id="inspector-cluster-compare">
            <h3>Comparador dos 9 TP (Clusters A, B e C)</h3>
            ${renderClusterTpSelectorHtml(clusterComparison, selectedTpId, {
              showClearBtn: Boolean(selectedTpId),
              fallbackFirst: false,
              includeMethodologicalNote: true,
            })}
          </div>
        `
        : '';

    const anxietyCompareHtml = submodule.anxietySyndromesComparison
      ? this._renderAnxietyComparisonBlock(
          submodule.anxietySyndromesComparison,
          selectedAnxietySyndromeId
        )
      : '';

    const hpaBlockHtml = submodule.hpaAutonomicBlock
      ? `
        <div class="info-block info-highlight">
          <h3>${submodule.hpaAutonomicBlock.title}</h3>
          <p><strong>Eixo HHA:</strong> ${submodule.hpaAutonomicBlock.hpaSummary}</p>
          <p style="margin-top:6px;"><strong>SNA Simpático:</strong> ${submodule.hpaAutonomicBlock.sympatheticSummary}</p>
        </div>`
      : '';

    const mriPresetsHtml = this._renderMriPresetsBlock(submodule.mriPresets);

    const monoamineHtml =
      !isStudyActive && submodule.monoamineComparison
        ? this._renderMonoamineComparisonBlock(submodule.monoamineComparison, selectedMonoamineId)
        : '';

    const rewardLimbicHtml =
      !isStudyActive && submodule.rewardVsLimbicNote
        ? this._renderRewardVsLimbicBlock(submodule.rewardVsLimbicNote)
        : '';

    const mousePartyHtml =
      !isStudyActive && submodule.mousePartyTable
        ? this._renderMousePartyTableBlock(submodule.mousePartyTable, selectedMouseDrugId)
        : '';

    const nuggetsHtml =
      !isStudyActive && submodule.nuggetsTimeline
        ? this._renderNuggetsTimelineBlock(submodule.nuggetsTimeline, selectedNuggetsStageId)
        : '';

    const diffNote =
      !isStudyActive
        ? submodule?.differentialNote || guidedStudy?.submodules?.[submodule.id]?.differentialNote || null
        : null;
    const differentialNoteHtml = diffNote ? this._renderDifferentialNoteBlock(diffNote) : '';

    const schizoPathwaysHtml =
      !isStudyActive && submodule.schizoPathwaysComparison
        ? this._renderSelectorPillsBlock(
            submodule.schizoPathwaysComparison,
            selectedSchizoPathwayId,
            {
              panelId: 'inspector-schizo-pathways',
              btnClass: 'bases-schizo-pw-btn',
              dataAttr: 'data-schizo-pw-id',
              clearBtnId: 'btn-clear-schizo-pw',
              detailFields: [
                ['Trajeto', 'originToTarget'],
                ['Estado Funcional', 'functionalState'],
                ['Sintomas e Antipsicóticos', 'clinicalAndDrugs'],
              ],
              emptyHint:
                'Selecione uma via dopaminérgica ou a via tálamo-cortical acima para destacar seu circuito e correlação farmacológica no 3D.',
            }
          )
        : '';

    const aggressionCompareHtml =
      !isStudyActive && submodule.aggressionComparison
        ? this._renderSelectorPillsBlock(
            submodule.aggressionComparison,
            selectedAggressionTypeId,
            {
              panelId: 'inspector-aggression-compare',
              btnClass: 'bases-aggression-btn',
              dataAttr: 'data-aggression-id',
              clearBtnId: 'btn-clear-aggression',
              detailFields: [
                ['Circuito Neural', 'neuralSignature'],
                ['Afeto e Autonômico', 'affectiveAutonomic'],
                ['Clínica', 'clinicalPrototype'],
              ],
              emptyHint:
                submodule.aggressionComparison.emptyHint ||
                'Selecione um padrão de agressividade acima para comparar o circuito no 3D.',
            }
          )
        : '';

    const tpMirrorHtml =
      !isStudyActive && submodule.tpMirrorComparison
        ? this._renderSelectorPillsBlock(submodule.tpMirrorComparison, selectedTpMirrorId, {
            panelId: 'inspector-tp-mirror',
            btnClass: 'bases-tp-mirror-btn',
            dataAttr: 'data-tp-mirror-id',
            clearBtnId: 'btn-clear-tp-mirror',
            detailFields: [
              ['Perfil Frontolímbico', 'frontolimbicProfile'],
              ['Eixo HPA & Autonômico', 'hpaAutonomicProfile'],
              ['Clínica & Manejo', 'clinicalAndTherapy'],
            ],
            emptyHint:
              submodule.tpMirrorComparison.emptyHint ||
              'Selecione TP Borderline ou TP Antissocial acima para comparar no 3D.',
          })
        : '';

    const bpdDomainsHtml =
      !isStudyActive && submodule.bpdDomainsComparison
        ? this._renderSelectorPillsBlock(submodule.bpdDomainsComparison, selectedBpdDomainId, {
            panelId: 'inspector-bpd-domains',
            btnClass: 'bases-bpd-domain-btn',
            dataAttr: 'data-bpd-domain-id',
            clearBtnId: 'btn-clear-bpd-domain',
            detailFields: [
              ['Circuito Neural', 'circuitSummary'],
              ['Expressão Clínica', 'clinicalCorrelate'],
            ],
            emptyHint:
              submodule.bpdDomainsComparison.emptyHint ||
              'Selecione um domínio do TP Borderline acima para destacar suas estruturas e vias no 3D.',
          })
        : '';

    const hpaPathologyHtml =
      !isStudyActive && submodule.hpaPathologyComparison
        ? this._renderSelectorPillsBlock(submodule.hpaPathologyComparison, selectedHpaPathologyId, {
            panelId: 'inspector-hpa-pathology',
            btnClass: 'bases-hpa-path-btn',
            dataAttr: 'data-hpa-path-id',
            clearBtnId: 'btn-clear-hpa-path',
            detailFields: [
              ['Mecanismo Neuroendócrino', 'mechanism'],
              ['Impacto Comportamental', 'behavioralImpact'],
            ],
            emptyHint:
              submodule.hpaPathologyComparison.emptyHint ||
              'Selecione um perfil neuroendócrino acima para destacar o eixo HPA no 3D.',
          })
        : '';

    const schizoNtHtml =
      !isStudyActive && submodule.neurotransmittersComparison
        ? this._renderSelectorPillsBlock(submodule.neurotransmittersComparison, selectedSchizoNtId, {
            panelId: 'inspector-schizo-nts',
            btnClass: 'bases-schizo-nt-btn',
            dataAttr: 'data-schizo-nt-id',
            clearBtnId: 'btn-clear-schizo-nt',
            detailFields: [
              ['Ação Sináptica', 'synapticMechanism'],
              ['Disfunção e Clínica', 'dysfunctionClinical'],
            ],
            emptyHint:
              submodule.neurotransmittersComparison.emptyHint ||
              'Selecione um neurotransmissor (DA, Glutamato/NMDA, GABA ou Serotonina 5-HT2A) para ver o efeito sináptico e o circuito no 3D.',
          })
        : '';

    const schizoDimensionsHtml =
      !isStudyActive && submodule.clinicalDimensionsSummary
        ? this._renderClinicalDimensionsBlock(submodule.clinicalDimensionsSummary)
        : '';

    const auditorySimHtml =
      !isStudyActive && submodule.auditorySimulationLink
        ? this._renderAuditorySimulationBlock(submodule.auditorySimulationLink)
        : '';

    const basalSummaryHtml = knowledge
      ? `
        <div class="info-block">
          <h3>Fisiopatologia do Circuito</h3>
          <p>${knowledge.pathophysiology}</p>
        </div>
        <div class="info-block">
          <h3>Correlação Clínica e Farmacológica</h3>
          <p>${knowledge.clinical}</p>
        </div>`
      : '';

    const structuresBlockHtml = `
      <div class="info-block">
        <h3>Estruturas Ativas (${submodule.structures.length})</h3>
        <div class="chip-list">${chips}</div>
      </div>
      <p class="inspector-hint">Passe o mouse ou clique em um chip para destacar e focar no modelo 3D.</p>
    `;

    const lowerContentHtml = activeIntervention
      ? `
        <details class="submodule-base-details">
          <summary>Resumo Basal do Submódulo &amp; Estruturas (${submodule.structures.length})</summary>
          <div class="submodule-base-body">
            ${basalSummaryHtml}
            ${structuresBlockHtml}
          </div>
        </details>`
      : `${basalSummaryHtml}${structuresBlockHtml}`;

    const quickSummaryText =
      !isStudyActive
        ? guidedStudy?.submodules?.[submodule.id]?.quickSummary || null
        : null;
    const quickSummaryHtml = quickSummaryText
      ? `
        <div class="info-block quick-summary-card">
          <div class="quick-summary-kicker">Visão Rápida</div>
          <h3>O que é na prática</h3>
          <p>${quickSummaryText}</p>
        </div>`
      : '';
    const glossaryHtml = !isStudyActive ? this._renderGlossaryDetails() : '';

    this.rootEl.innerHTML = `
      ${this._renderModeBar({ hasSubmodule: true, isGuidedActive, isStudyActive })}
      <div class="inspector-header">
        <div>
          <span class="pill pill-accent">${problem.title}</span>
          <h2>${submodule.label}</h2>
        </div>
      </div>
      <div class="inspector-body">
        ${quickSummaryHtml}
        ${anxietyCompareHtml}
        ${hpaBlockHtml}
        ${monoamineHtml}
        ${rewardLimbicHtml}
        ${mousePartyHtml}
        ${nuggetsHtml}
        ${differentialNoteHtml}
        ${schizoPathwaysHtml}
        ${aggressionCompareHtml}
        ${tpMirrorHtml}
        ${bpdDomainsHtml}
        ${hpaPathologyHtml}
        ${schizoNtHtml}
        ${schizoDimensionsHtml}
        ${auditorySimHtml}
        ${mriPresetsHtml}
        ${simulatorHtml}
        ${clinicalCardHtml}
        ${substanceCompareHtml}
        ${clusterCompareHtml}
        ${lowerContentHtml}
        ${glossaryHtml}
      </div>
    `;

    this._bindModeBar();
    this._bindInteractiveChips();
    this._bindSimulatorControls();
    this._bindMriPresetsEvents(submodule.mriPresets);
    this._bindMonoamineComparisonEvents(submodule.monoamineComparison, selectedMonoamineId);
    this._bindMousePartyTableEvents(submodule.mousePartyTable, selectedMouseDrugId);
    this._bindNuggetsTimelineEvents(submodule.nuggetsTimeline, selectedNuggetsStageId);
    this._bindSelectorPillsEvents(submodule.schizoPathwaysComparison, selectedSchizoPathwayId, {
      btnClass: 'bases-schizo-pw-btn',
      dataAttr: 'data-schizo-pw-id',
      clearBtnId: 'btn-clear-schizo-pw',
      callback: (item) => this.onSelectSchizoPathway?.(item),
    });
    this._bindSelectorPillsEvents(submodule.aggressionComparison, selectedAggressionTypeId, {
      btnClass: 'bases-aggression-btn',
      dataAttr: 'data-aggression-id',
      clearBtnId: 'btn-clear-aggression',
      callback: (item) => this.onSelectAggressionType?.(item),
    });
    this._bindSelectorPillsEvents(submodule.tpMirrorComparison, selectedTpMirrorId, {
      btnClass: 'bases-tp-mirror-btn',
      dataAttr: 'data-tp-mirror-id',
      clearBtnId: 'btn-clear-tp-mirror',
      callback: (item) => this.onSelectTpMirror?.(item),
    });
    this._bindSelectorPillsEvents(submodule.bpdDomainsComparison, selectedBpdDomainId, {
      btnClass: 'bases-bpd-domain-btn',
      dataAttr: 'data-bpd-domain-id',
      clearBtnId: 'btn-clear-bpd-domain',
      callback: (item) => this.onSelectBpdDomain?.(item),
    });
    this._bindSelectorPillsEvents(submodule.hpaPathologyComparison, selectedHpaPathologyId, {
      btnClass: 'bases-hpa-path-btn',
      dataAttr: 'data-hpa-path-id',
      clearBtnId: 'btn-clear-hpa-path',
      callback: (item) => this.onSelectHpaPathology?.(item),
    });
    this._bindSelectorPillsEvents(submodule.neurotransmittersComparison, selectedSchizoNtId, {
      btnClass: 'bases-schizo-nt-btn',
      dataAttr: 'data-schizo-nt-id',
      clearBtnId: 'btn-clear-schizo-nt',
      callback: (item) => this.onSelectSchizoNeurotransmitter?.(item),
    });
    this._bindAnxietyComparisonEvents(
      submodule.anxietySyndromesComparison,
      selectedAnxietySyndromeId
    );
    bindSubstanceComparisonEvents(this.rootEl.querySelector('#inspector-substance-compare'), {
      onSelectSubstance: (substanceId) => {
        if (selectedSubstanceId === substanceId) {
          this.onSelectSubstanceCompare?.(null);
          return;
        }
        const sub = substanceComparison?.substances?.find((s) => s.id === substanceId) || null;
        this.onSelectSubstanceCompare?.(sub);
      },
      onClearSubstance: () => {
        this.onSelectSubstanceCompare?.(null);
      },
    });
    this._bindClusterCompareEvents(clusterComparison, selectedTpId);
    this._applyContextTransition(`summary:${submodule?.id || 'none'}`);
  }

  _bindClusterCompareEvents(clusterComparison, selectedTpId) {
    const containerEl = this.rootEl.querySelector('#inspector-cluster-compare');
    if (!containerEl || !clusterComparison) return;
    bindClusterTpEvents(containerEl, {
      onSelectTp: (tpId) => {
        if (selectedTpId === tpId) {
          this.onSelectClusterTp?.(null);
          return;
        }
        const match = findClusterTpById(clusterComparison, tpId);
        this.onSelectClusterTp?.(match?.disorder || null);
      },
      onClearTp: () => {
        this.onSelectClusterTp?.(null);
      },
    });
  }

  showActiveStudy({
    activeProblem,
    activeSubmodule,
    centroids,
    guidedStudy,
    targetSid = null,
    revealed = false,
    ventriclesOnly = false,
    appMode = 'bases',
    studySubmode = 'recognize',
    click3dResult = null,
    overrideStructureIds = null,
  }) {
    const hasSubmodule = Boolean(activeSubmodule);
    const subId = activeSubmodule?.id || 'free';
    const isBasesSub = Boolean(activeSubmodule?.activeStudyCards);
    const structureIds = Array.isArray(overrideStructureIds) && overrideStructureIds.length > 0
      ? overrideStructureIds
      : activeSubmodule
      ? activeSubmodule.studyPriorityIds || activeSubmodule.structures
      : ventriclesOnly
      ? [...VENTRICULAR_IDS]
      : Object.keys(centroids || {}).filter((k) => k !== 'cortex_glass' && k !== 'brainstem_ref');
    const freeTitle = ventriclesOnly
      ? 'Sistema Ventricular (3 Estruturas)'
      : `Exploração Livre (${structureIds.length} Estruturas)`;

    const stats = getSubmoduleStudyStats(subId, structureIds);
    const pct = stats.total > 0 ? Math.round((stats.masteredCount / stats.total) * 100) : 0;

    const studySub = isBasesSub
      ? activeSubmodule
      : guidedStudy?.submodules?.[activeSubmodule?.pharmacologySubmoduleId || subId];
    const baseCard = targetSid ? guidedStudy?.baseCards?.[targetSid] : null;
    const subCard = targetSid ? studySub?.activeStudyCards?.[targetSid] : null;

    const cardData = targetSid
      ? {
          promptHint:
            subCard?.promptHint ||
            baseCard?.promptHint ||
            'Observe a localização anatômica e as conexões da estrutura em destaque antes de revelar.',
          anatomicalName:
            subCard?.anatomicalName ||
            baseCard?.anatomicalName ||
            this._getDisplayName(activeSubmodule, targetSid, centroids),
          clickPrompt:
            subCard?.clickPrompt ||
            `Clique em ${subCard?.anatomicalName || this._getDisplayName(activeSubmodule, targetSid, centroids)}`,
          physiologicalRole:
            subCard?.physiologicalRole ||
            baseCard?.physiologicalRole ||
            'Estrutura neuroanatômica mapeada no espaço estereotáxico MNI152 2009c.',
          disorderAlteration:
            subCard?.disorderAlteration ||
            (studySub?.preparationNotice
              ? `${studySub.preparationNotice}. Use o modo normal para revisar o resumo geral deste módulo.`
              : 'Participa da modulação corticolímbica e subcortical nos circuitos em saúde mental.'),
          biomarkerOrImaging:
            subCard?.biomarkerOrImaging ||
            'Avaliada por neuroimagem estrutural/funcional em espaço MNI152 2009c.',
          methodologicalNote: subCard?.methodologicalNote || baseCard?.methodologicalNote || null,
        }
      : null;

    const currentStatus = targetSid ? getStructureStudyStatus(subId, targetSid) : null;
    const isClick3d = appMode === 'bases' && studySubmode === 'click3d';

    const basesStudyModeBar =
      appMode === 'bases'
        ? `
        <div class="study-submode-row">
          <span class="control-label" id="lbl-study-submode">Formato do Estudo</span>
          <div class="segmented-group" id="study-submode-segmented" role="toolbar" focusgroup="toolbar wrap" aria-labelledby="lbl-study-submode">
            <button type="button" class="seg-btn ${!isClick3d ? 'active' : ''}" aria-pressed="${!isClick3d}" data-study-mode="recognize">
              Reconhecer (???)
            </button>
            <button type="button" class="seg-btn ${isClick3d ? 'active' : ''}" aria-pressed="${isClick3d}" data-study-mode="click3d">
              Clique no 3D
            </button>
          </div>
        </div>`
        : '';

    let challengeHtml = '';
    if (!targetSid) {
      challengeHtml = `
        <div class="study-mystery-box">
          <div class="study-mystery-tag">Sem Spoiler Ativo</div>
          <h3>${isClick3d ? 'Desafio: Clique no 3D' : 'Exploração Livre ou Desafio'}</h3>
          <p>
            ${
              isClick3d
                ? 'Clique em <strong>Sortear Próxima Estrutura</strong> abaixo e localize o alvo diretamente no modelo 3D (os rótulos permanecem ocultos).'
                : 'Clique diretamente em qualquer estrutura 3D no cérebro para testá-la, ou clique em <strong>Sortear Próxima Estrutura</strong> para iniciar o desafio sequencial deste módulo.'
            }
          </p>
        </div>
      `;
    } else if (isClick3d) {
      const cStatus = click3dResult?.status || null;
      if (cStatus === 'correct' || cStatus === 'revealed') {
        challengeHtml = `
          <div class="study-revealed-box">
            <div class="click3d-feedback ${cStatus === 'correct' ? 'is-correct' : 'is-revealed'}">
              ${
                cStatus === 'correct'
                  ? `✓ Acertou! Você localizou: <strong>${cardData.anatomicalName}</strong>`
                  : `Localização revelada: <strong>${cardData.anatomicalName}</strong>`
              }
            </div>
            <div class="info-block">
              <h3>Papel / Anatomia</h3>
              <p>${cardData.physiologicalRole}</p>
            </div>
            <div class="info-block info-highlight">
              <h3>Território / Alteração</h3>
              <p>${cardData.disorderAlteration}</p>
            </div>
            <div class="info-block">
              <h3>Correlação / Neuroimagem</h3>
              <p>${cardData.biomarkerOrImaging}</p>
            </div>
            <div class="study-assess-row">
              <button
                type="button"
                id="btn-mark-mastered"
                aria-pressed="${currentStatus === 'dominei'}"
                class="study-assess-btn is-master ${currentStatus === 'dominei' ? 'active' : ''}"
              >
                Dominei ✓
              </button>
              <button
                type="button"
                id="btn-mark-review"
                aria-pressed="${currentStatus === 'revisar'}"
                class="study-assess-btn is-review ${currentStatus === 'revisar' ? 'active' : ''}"
              >
                Revisar depois ↻
              </button>
            </div>
          </div>
        `;
      } else {
        challengeHtml = `
          <div class="study-mystery-box is-interrogating">
            <div class="study-mystery-header">
              <span class="study-mystery-pill">Clique no 3D</span>
              <span class="study-mystery-sub">Rótulos ocultos</span>
            </div>
            <div class="click3d-prompt-box">
              <strong>${cardData.clickPrompt}</strong>
              <p>Clique diretamente sobre a estrutura correspondente no modelo 3D à esquerda (ou foque o 3D e use colchetes e Enter).</p>
            </div>
            ${
              cStatus === 'wrong'
                ? `
              <div class="click3d-feedback is-wrong">
                ✕ Você clicou em <strong>${click3dResult.clickedName || 'outra estrutura'}</strong>. Tente novamente no 3D ou revele onde fica.
              </div>`
                : ''
            }
            <button type="button" id="btn-click3d-reveal" class="study-reveal-btn">
              Mostrar Onde Fica
            </button>
          </div>
        `;
      }
    } else if (!revealed) {
      challengeHtml = `
        <div class="study-mystery-box is-interrogating">
          <div class="study-mystery-header">
            <span class="study-mystery-pill">???</span>
            <span class="study-mystery-sub">Qual é esta estrutura?</span>
          </div>
          <div class="study-hint-card">
            <div class="study-hint-label">Dica Clínica (Sem Spoiler)</div>
            <p>${cardData.promptHint}</p>
          </div>
          <button type="button" id="btn-study-reveal" class="study-reveal-btn">
            Revelar Estrutura e Fisiopatologia
          </button>
        </div>
      `;
    } else {
      challengeHtml = `
        <div class="study-revealed-box">
          <div class="study-revealed-top">
            <span class="pill pill-accent">Estrutura Revelada</span>
            <h3>${cardData.anatomicalName}</h3>
          </div>
          <div class="info-block">
            <h3>Papel Fisiológico</h3>
            <p>${cardData.physiologicalRole}</p>
          </div>
          <div class="info-block info-highlight">
            <h3>Alteração no Transtorno</h3>
            <p>${cardData.disorderAlteration}</p>
          </div>
          <div class="info-block">
            <h3>Neuroimagem / Biomarcadores</h3>
            <p>${cardData.biomarkerOrImaging}</p>
          </div>
          ${
            cardData.methodologicalNote
              ? `
            <div class="info-block info-methodology">
              <h3>Parcelização Anatômico-Funcional &amp; Relação com ACC / OFC</h3>
              <p>${cardData.methodologicalNote}</p>
            </div>`
              : ''
          }
          <div class="study-assess-row">
            <button
              type="button"
              id="btn-mark-mastered"
              aria-pressed="${currentStatus === 'dominei'}"
              class="study-assess-btn is-master ${currentStatus === 'dominei' ? 'active' : ''}"
            >
              Dominei ✓
            </button>
            <button
              type="button"
              id="btn-mark-review"
              aria-pressed="${currentStatus === 'revisar'}"
              class="study-assess-btn is-review ${currentStatus === 'revisar' ? 'active' : ''}"
            >
              Revisar depois ↻
            </button>
          </div>
        </div>
      `;
    }

    const maskedChips = structureIds
      .map((sid, idx) => {
        const st = getStructureStudyStatus(subId, sid);
        const isCurrent = sid === targetSid;
        const statusCls = st === 'dominei' ? 'is-mastered' : st === 'revisar' ? 'is-review' : '';
        if (isCurrent && revealed) {
          const revName = centroids?.[sid]?.name || sid;
          return `<button type="button" class="chip-btn study-masked-chip ${statusCls} is-current" aria-current="true" data-study-sid="${sid}">${revName}</button>`;
        }
        const visualDots = st === 'dominei' ? '•••••• ✓' : st === 'revisar' ? '•••••• ↻' : '••••••';
        const statusLabel = st === 'dominei' ? ' — marcada como dominada' : st === 'revisar' ? ' — marcada para revisar' : '';
        const currentLabel = isCurrent ? ' (selecionada)' : '';
        const topo = describeRasTopography(centroids?.[sid]);
        return `<button type="button" class="chip-btn study-masked-chip ${statusCls} ${isCurrent ? 'is-current' : ''}" ${isCurrent ? 'aria-current="true"' : ''} data-study-sid="${sid}"><span aria-hidden="true">${visualDots}</span><span class="visually-hidden">Estrutura ${idx + 1} de ${structureIds.length}, ${topo}${statusLabel}${currentLabel}</span></button>`;
      })
      .join('');

    this.rootEl.innerHTML = `
      ${this._renderModeBar({ hasSubmodule, isGuidedActive: false, isStudyActive: true })}
      <div class="inspector-header">
        <div>
          <span class="pill pill-study">Estudo Ativo · Sem Spoiler</span>
          <h2>${activeSubmodule ? activeSubmodule.label : freeTitle}</h2>
          ${activeProblem ? `<div class="meta-line">${activeProblem.title}</div>` : ''}
        </div>
      </div>
      <div class="inspector-body">
        ${basesStudyModeBar}

        <div class="study-progress-card">
          <div class="study-progress-top">
            <span id="study-progress-text">${stats.masteredCount}/${stats.total} estruturas dominadas neste submódulo</span>
            <span class="study-pct">${pct}%</span>
          </div>
          <div class="study-progress-track">
            <div class="study-progress-fill" style="width:${pct}%"></div>
          </div>
          ${
            stats.reviewCount > 0
              ? `<div class="study-review-note">${stats.reviewCount} marcada(s) para revisar depois</div>`
              : ''
          }
          <div class="study-actions-row">
            <button type="button" id="btn-study-random" class="study-primary-btn">
              Sortear Próxima Estrutura
            </button>
            <button type="button" id="btn-study-reset" class="study-reset-btn">
              Resetar Estudo do Módulo
            </button>
          </div>
        </div>

        ${
          studySub?.preparationNotice
            ? `<div class="study-prep-banner">${studySub.preparationNotice} — usando dicas anatômicas gerais.</div>`
            : ''
        }

        ${challengeHtml}

        <div class="info-block">
          <h3>Estruturas do Módulo (Mascaradas)</h3>
          <div class="chip-list">${maskedChips}</div>
        </div>
        ${!activeSubmodule ? this._renderVentricularToggleBtn(ventriclesOnly) : ''}
      </div>
    `;

    this._bindModeBar();
    this._bindVentricularToggle();

    this.rootEl.querySelectorAll('#study-submode-segmented .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.onStudyChangeMode?.(btn.dataset.studyMode);
      });
    });
    wireRovingFocusGroup(this.rootEl.querySelector('#study-submode-segmented'), '.seg-btn');
    this.rootEl.querySelector('#btn-click3d-reveal')?.addEventListener('click', () => {
      this.onStudyClick3dReveal?.();
    });
    this.rootEl.querySelector('#btn-study-random')?.addEventListener('click', () => {
      this.onStudyDrawNext?.();
    });
    this.rootEl.querySelector('#btn-study-reset')?.addEventListener('click', () => {
      this.onStudyReset?.();
    });
    this.rootEl.querySelector('#btn-study-reveal')?.addEventListener('click', () => {
      this.onStudyReveal?.();
    });
    this.rootEl.querySelector('#btn-mark-mastered')?.addEventListener('click', () => {
      this.onStudyMarkStatus?.('dominei');
    });
    this.rootEl.querySelector('#btn-mark-review')?.addEventListener('click', () => {
      this.onStudyMarkStatus?.('revisar');
    });
    this.rootEl.querySelectorAll('.study-masked-chip[data-study-sid]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.onStudyPickChip?.(btn.dataset.studySid);
      });
    });
    this._applyContextTransition(`study:${subId}`);
  }

  showSelection(
    userData,
    activeProblem,
    activeSubmodule,
    centroids,
    {
      isGuidedActive = false,
      isStudyActive = false,
      ventriclesOnly = false,
      guidedStudy = null,
      selectedSubstanceId = null,
      selectedTpId = null,
      interventions = [],
      neurotransmitterDysregulation = [],
      activeIntervention = null,
      isComparingBasal = false,
      resetNotice = null,
      basesSubmode = null,
      selectedAnxietySyndromeId = null,
      selectedMonoamineId = null,
      selectedMouseDrugId = null,
      selectedNuggetsStageId = null,
      selectedSchizoPathwayId = null,
      selectedSchizoNtId = null,
      selectedAggressionTypeId = null,
      selectedTpMirrorId = null,
      selectedBpdDomainId = null,
      selectedHpaPathologyId = null,
      hcpProvenance = null,
      isVideoMode = false,
      basesAxes = null,
    } = {}
  ) {
    this._activeVideoMode = Boolean(isVideoMode);
    if (!userData) {
      if (activeProblem && activeSubmodule) {
        this.showSubmoduleSummary(activeProblem, activeSubmodule, centroids, {
          isGuidedActive,
          isStudyActive,
          guidedStudy,
          selectedSubstanceId,
          selectedTpId,
          interventions,
          neurotransmitterDysregulation,
          activeIntervention,
          isComparingBasal,
          resetNotice,
          basesSubmode,
          selectedAnxietySyndromeId,
          selectedMonoamineId,
          selectedMouseDrugId,
          selectedNuggetsStageId,
          selectedSchizoPathwayId,
          selectedSchizoNtId,
          selectedAggressionTypeId,
          selectedTpMirrorId,
          selectedBpdDomainId,
          selectedHpaPathologyId,
          hcpProvenance,
        });
      } else {
        this.showFreeOverview(centroids, { isGuidedActive, isStudyActive, ventriclesOnly });
      }
      return;
    }

    if (Array.isArray(activeSubmodule?.submodes) && activeSubmodule.submodes.length > 0) {
      const catalogItem = this._findBasesCatalogItem(activeSubmodule, userData.id);
      if (catalogItem) {
        this._renderBasesStructureCard(
          userData,
          activeProblem,
          activeSubmodule,
          catalogItem,
          centroids,
          { isGuidedActive, isStudyActive, hcpProvenance }
        );
        return;
      }
    }

    if (userData.kind === 'tract') {
      const axesList = basesAxes?.axes || basesAxes?.roteiros || [];
      const nb5Sub =
        axesList
          .flatMap((a) => a.submodules || [])
          .find((s) => s.id === 'nb5_anatomia') || null;
      const tractCatalogItem = nb5Sub ? this._findBasesCatalogItem(nb5Sub, userData.id) : null;
      if (tractCatalogItem) {
        this._renderBasesStructureCard(
          userData,
          activeProblem,
          nb5Sub,
          tractCatalogItem,
          centroids,
          { isGuidedActive, isStudyActive, hcpProvenance }
        );
        return;
      }
      const provHtml = this._renderHcp1065ProvenanceBox(hcpProvenance, isStudyActive);
      this.rootEl.innerHTML = `
        ${this._renderModeBar({ hasSubmodule: Boolean(activeSubmodule), isGuidedActive, isStudyActive })}
        <div class="inspector-header">
          <div>
            <div class="pill-row">
              <span class="pill pill-accent">Tractografia HCP1065 (DTI-RGB)</span>
              <span class="pill pill-neutral">MNI152 2009c</span>
            </div>
            <h2>${userData.name}</h2>
          </div>
        </div>
        <div class="inspector-body">
          <div class="info-block info-highlight">
            <h3>Feixe Populacional HCP1065</h3>
            <p>${userData.description || 'Trato de substância branca do atlas populacional HCP1065 em espaço MNI152 2009c. Selecione Bases Neuroanatômicas → Eixo 5 → Conectividade HCP1065 para detalhes completos.'}</p>
          </div>
          ${provHtml}
        </div>
      `;
      this._bindModeBar();
      return;
    }

    const hasSubmodule = Boolean(activeSubmodule);
    const subSubstanceComparison =
      activeSubmodule?.id === 'recompensa_craving'
        ? guidedStudy?.submodules?.recompensa_craving?.substanceComparison || null
        : null;
    const mousePartyCompactHtml = subSubstanceComparison
      ? renderMousePartyCompactBtn(subSubstanceComparison)
      : '';
    const activeDrugBarHtml =
      hasSubmodule && activeIntervention
        ? `
          <div class="active-drug-context-bar">
            <span>Intervenção: <strong>${activeIntervention.name}</strong></span>
            <button type="button" id="btn-back-to-drug" class="mini-btn">${iconArrowLeft({ size: 12 })} Ver Card do Fármaco</button>
          </div>`
        : '';

    if (userData.kind === 'pathway') {
      const data = getPathwayInspectionData(userData, activeSubmodule, centroids, {
        interventions,
        activeIntervention,
        isComparingBasal,
      });
      const nodesHtml = data.nodes
        .map((n, i) => {
          const arrow = i < data.nodes.length - 1 ? '<span class="node-arrow">→</span>' : '';
          return `<button type="button" class="chip-btn" data-sid="${n.id}">${n.name}</button>${arrow}`;
        })
        .join('');

      const fk = data.focusedKnowledge;
      const actingDrugsHtml =
        !isStudyActive && data.actingDrugs.length > 0
          ? `
            <div class="pathway-acting-drugs">
              <div class="pathway-acting-heading">
                Fármacos deste módulo que atuam nesta via (${data.actingDrugs.length}) — clique para simular no 3D:
              </div>
              <div class="pathway-acting-list">
                ${data.actingDrugs
                  .map(
                    (d) => `
                  <button
                    type="button"
                    class="pathway-drug-action-card status-${d.statusType} ${d.isActive ? 'is-active' : ''}"
                    data-pw-drug-id="${d.id}"
                  >
                    <div class="pathway-dac-top">
                      <span class="pathway-dac-name">${d.name}</span>
                      ${
                        d.isActive
                          ? '<span class="pathway-dac-active-tag">Ativo no 3D</span>'
                          : `<span class="pathway-transition-pill ${d.newCssClass}">${d.basalShort} → ${d.newShort}</span>`
                      }
                    </div>
                    ${
                      d.isActive
                        ? `<div class="pathway-dac-trans"><span class="pathway-transition-pill ${d.newCssClass}">${d.basalShort} → ${d.newShort}</span></div>`
                        : ''
                    }
                    ${d.effectLabel ? `<div class="pathway-dac-desc">${d.effectLabel}</div>` : ''}
                  </button>`
                  )
                  .join('')}
              </div>
            </div>`
          : '';

      this.rootEl.innerHTML = `
        ${this._renderModeBar({ hasSubmodule, isGuidedActive, isStudyActive })}
        <div class="inspector-header">
          <div>
            <div class="pill-row">
              <span class="pill" style="background:${data.colorHex}22; color:${data.colorHex}; border-color:${data.colorHex}66;">
                ${data.subtitle}
              </span>
              <span class="activity-badge ${data.activityMeta.cssClass}">${data.activityMeta.badge}</span>
            </div>
            <h2>${data.title}</h2>
            <div class="meta-line">${data.hemisphere}</div>
          </div>
        </div>
        <div class="inspector-body">
          ${activeDrugBarHtml}
          <div class="pathway-isolation-bar">
            <span>Circuito isolado: exibindo apenas esta via e suas <strong>${data.nodes.length}</strong> estruturas conectadas.</span>
            <button type="button" id="btn-clear-pathway-isolation" class="mini-btn">${iconRotateCcw({ size: 12 })} Mostrar Todas</button>
          </div>
          <div class="info-block">
            <h3>Trajeto Sináptico (Direção das Partículas)</h3>
            <div class="chip-list">${nodesHtml}</div>
          </div>
          <div class="info-block">
            <h3>Função Fisiológica Geral da Via</h3>
            <p>${fk.generalFunction}</p>
          </div>
          <div class="info-block info-highlight">
            <h3>${fk.contextHeading}</h3>
            <p>${fk.pathophysiology}</p>
          </div>
          <div class="info-block">
            <h3>Correlação Clínica &amp; Farmacológica desta Via</h3>
            <p>${fk.clinicalCorrelation}</p>
            ${actingDrugsHtml}
          </div>
          ${mousePartyCompactHtml}
        </div>
      `;

      this.rootEl.querySelector('#btn-clear-pathway-isolation')?.addEventListener('click', () => {
        this.onClearPathwaySelection?.();
      });
      this.rootEl.querySelectorAll('.pathway-drug-action-card[data-pw-drug-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const drugId = btn.dataset.pwDrugId || null;
          if (!drugId) return;
          if (this.onSelectInterventionFromPathway) {
            this.onSelectInterventionFromPathway(drugId, userData.pathwayIndex);
          } else {
            this.onSelectIntervention?.(drugId);
          }
        });
      });
      this._bindModeBar();
      this._bindInteractiveChips();
      this._bindSimulatorControls();
      this._applyContextTransition(`pathway:${activeSubmodule?.id || 'none'}:${userData.pathwayIndex ?? data.title}`);
      return;
    }

    // Structure inspection
    const data = getStructureInspectionData(userData, activeSubmodule);
    const displayTitle = this._getDisplayName(activeSubmodule, userData.id, centroids) || data.title;
    const pharmaSubId = activeSubmodule?.pharmacologySubmoduleId || activeSubmodule?.id;
    const subCard = hasSubmodule
      ? activeSubmodule?.activeStudyCards?.[userData.id] ||
        guidedStudy?.submodules?.[pharmaSubId]?.activeStudyCards?.[userData.id] ||
        null
      : null;
    const disorderShort = getShortDisorderTitle(activeSubmodule);
    const disorderRoleHeading = getDisorderRoleHeading(activeSubmodule);
    const disorderExampleSublabel = getDisorderExampleSublabel(activeSubmodule);

    let clinicalOrDisorderHtml = '';
    if (!hasSubmodule) {
      clinicalOrDisorderHtml = `
        <div class="info-block">
          <h3>Relevância Psiquiátrica Geral</h3>
          <p>${data.clinical}</p>
        </div>
      `;
    } else if (
      subCard?.alteration &&
      subCard?.everydayExample &&
      subCard?.clinicalSymptoms &&
      subCard?.mediatorsAndFindings
    ) {
      clinicalOrDisorderHtml = `
        <div class="info-block info-highlight disorder-role-card">
          <h3>${disorderRoleHeading}</h3>
          <div class="disorder-subblock">
            <div class="disorder-sublabel">O que muda aqui</div>
            <p>${subCard.alteration}</p>
          </div>
          <div class="disorder-subblock disorder-subblock-example">
            <div class="disorder-sublabel">${disorderExampleSublabel}</div>
            <p>${subCard.everydayExample}</p>
          </div>
          <div class="disorder-subblock">
            <div class="disorder-sublabel">Como aparece na consulta (Sintomas)</div>
            <p>${subCard.clinicalSymptoms}</p>
          </div>
          <div class="disorder-subblock">
            <div class="disorder-sublabel">Mediadores e Achados</div>
            <p>${subCard.mediatorsAndFindings}</p>
          </div>
        </div>
      `;
    } else {
      const altText =
        subCard?.disorderAlteration ||
        data.submoduleContext?.pathophysiology ||
        'Participa da rede neurocircuitária alterada neste transtorno.';
      const bioText =
        subCard?.biomarkerOrImaging ||
        data.submoduleContext?.clinical ||
        'Alterações descritas em estudos de neuroimagem multimodal.';
      clinicalOrDisorderHtml = `
        <div class="info-block info-highlight disorder-role-card">
          <h3>Papel em ${disorderShort}</h3>
          <div class="disorder-subblock">
            <div class="disorder-sublabel">Alteração neste Transtorno</div>
            <p>${altText}</p>
          </div>
          <div class="disorder-subblock">
            <div class="disorder-sublabel">Mediadores, Clínica e Achados</div>
            <p>${bioText}</p>
          </div>
        </div>
      `;
    }

    const pathwaysHtml =
      data.participatingPathways.length > 0
        ? `
          <div class="info-block">
            <h3>Vias Conectadas neste Submódulo</h3>
            <div class="chip-list">
              ${data.participatingPathways
                .map((pw) => {
                  const idx = activeSubmodule.pathways.indexOf(pw);
                  return `<button type="button" class="chip-btn" data-pidx="${idx}">${pw.name}</button>`;
                })
                .join('')}
            </div>
          </div>`
        : '';

    const subClusterComparison =
      !isStudyActive &&
      (activeSubmodule?.id === 'outros_tp' || activeSubmodule?.enableClusterTpSelector)
        ? guidedStudy?.submodules?.[activeSubmodule.id]?.clusterComparison ||
          guidedStudy?.submodules?.outros_tp?.clusterComparison ||
          null
        : null;
    const clusterCompareAboveHtml = subClusterComparison
      ? `
        <div class="info-block cluster-compare-panel is-above-structure" id="inspector-cluster-compare">
          <h3>Comparador dos 9 TP (Clusters A, B e C)</h3>
          ${renderClusterTpSelectorHtml(subClusterComparison, selectedTpId, {
            showClearBtn: Boolean(selectedTpId),
            fallbackFirst: false,
            includeMethodologicalNote: true,
          })}
        </div>
      `
      : '';

    this.rootEl.innerHTML = `
      ${this._renderModeBar({ hasSubmodule, isGuidedActive, isStudyActive })}
      <div class="inspector-header">
        <div>
          <span class="pill pill-accent">${data.subtitle}</span>
          <h2>${displayTitle}</h2>
          <div class="meta-line">${data.hemisphere} · Atlas: <strong>${data.atlas}</strong></div>
        </div>
      </div>
      <div class="inspector-body">
        ${
          hasSubmodule
            ? `<div class="back-to-module-bar"><button type="button" id="btn-back-to-module" class="back-to-module-btn">${iconArrowLeft({ size: 13 })} Voltar ao resumo do módulo</button></div>`
            : ''
        }
        ${activeDrugBarHtml}
        <div class="info-block">
          <h3>Função Fisiológica Normal</h3>
          <p>${data.summary}</p>
        </div>
        ${clusterCompareAboveHtml}
        ${clinicalOrDisorderHtml}
        ${
          data.methodologicalNote
            ? `
          <div class="info-block info-methodology">
            <h3>Parcelização Anatômico-Funcional &amp; Relação com ACC / OFC</h3>
            <p>${data.methodologicalNote}</p>
          </div>`
            : ''
        }
        ${pathwaysHtml}
        ${mousePartyCompactHtml}
        ${!hasSubmodule ? this._renderVentricularToggleBtn(ventriclesOnly) : ''}
      </div>
    `;

    this._bindModeBar();
    this._bindInteractiveChips();
    this._bindVentricularToggle();
    this._bindSimulatorControls();
    this._bindClusterCompareEvents(subClusterComparison, selectedTpId);
    this.rootEl.querySelector('#btn-back-to-module')?.addEventListener('click', () => {
      this.onClearPathwaySelection?.();
    });
    this._applyContextTransition(`struct:${activeSubmodule?.id || 'free'}:${userData.id}:${userData.hemisphere || ''}`);
  }
}
