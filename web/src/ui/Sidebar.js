import { ACTIVITY_META, PATHWAY_TYPE_LABELS } from '../data/clinicalKnowledge.js';
import {
  MRI_DISCLAIMER_SHORT,
  dismissNormalMriDisclaimerForSession,
  isNormalMriDisclaimerDismissed,
  subscribeMriDisclaimerState,
} from '../utils/mriClinicalDisclaimer.js';
import {
  iconAlert,
  iconCalendarCheck,
  iconCheck,
  iconChecklist,
  iconClose,
  iconHelpCircle,
  iconImage,
  iconKeyboard,
  iconLink,
  iconQrCode,
  iconSearch,
  iconVolumeOff,
  iconVolumeOn,
} from './icons.js';
import { queryGlobalSearchIndex } from '../utils/globalSearchIndex.js';
import { soundEngine } from '../utils/soundEngine.js';
import {
  announcePolite,
  getScrollBehavior,
  wireRovingFocusGroup,
} from '../utils/a11y.js';

function normalizeText(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export class Sidebar {
  constructor(rootEl, chaptersData, centroids, callbacks) {
    this.rootEl = rootEl;
    this.chaptersData = chaptersData || { chapters: [] };
    this.centroids = centroids || {};
    this.callbacks = callbacks || {};
    this.userEmail = this.callbacks.userEmail || '';
    this.appMode = 'bases';
    this.basesData = null;
    this.activeSubmoduleId = null;
    this.currentSubmodule = null;
    this.activeIntervention = null;
    this.isComparingBasal = false;
    this.selectedPathwayIndex = null;
    this.spoilerMask = false;
    this.globalSearchIndex = null;
    this._searchMatches = [];
    this._searchHighlightIdx = -1;

    this._mriModalityActive = false;
    this._buildSearchIndex(this.centroids);
    this._render();
    this._unsubMriDisclaimer = subscribeMriDisclaimerState((state) => {
      const box = this.rootEl.querySelector('.mri-sidebar-disclaimer');
      if (box) box.hidden = Boolean(state?.normalDismissed) || this._mriModalityActive;
    });
  }

  _getChapters() {
    return this.chaptersData?.chapters || this.chaptersData?.problems || [];
  }

  _getAxes() {
    return this.basesData?.axes || this.basesData?.roteiros || [];
  }

  _buildSearchIndex(centroidsObj) {
    this.searchableStructures = Object.values(centroidsObj || {})
      .filter((entry) => entry && entry.id !== 'cortex_glass' && entry.id !== 'brainstem_ref')
      .map((entry) => ({
        id: entry.id,
        name: entry.name,
        atlas: entry.atlas,
        searchKey: normalizeText(`${entry.name} ${entry.id} ${entry.atlas}`),
      }));
  }

  setSearchCentroids(centroidsObj) {
    if (!centroidsObj) return;
    this._buildSearchIndex(centroidsObj);
  }

  setGlobalSearchIndex(indexObj) {
    this.globalSearchIndex = indexObj || null;
  }

  _render() {
    const chaptersHtml = this._getChapters()
      .map((chapter, idx) => {
        const submodulesHtml = (chapter.submodules || [])
          .map(
            (sub) => `
            <button
              type="button"
              class="sub-btn dsm-sub-item"
              data-chapter-id="${chapter.id}"
              data-submodule-id="${sub.id}"
            >
              <span>${sub.label}</span>
              <span class="sub-count">${(sub.structures || []).length} est.</span>
            </button>`
          )
          .join('');

        return `
          <details class="problem-group" data-group-id="${chapter.id}">
            <summary class="problem-summary">${chapter.title}</summary>
            <div class="submodule-list">${submodulesHtml}</div>
          </details>`;
      })
      .join('');

    const logoutTitle = this.userEmail
      ? `Conectado como ${this.userEmail} — Clique para sair`
      : 'Encerrar sessão';

    this.rootEl.innerHTML = `
      <div class="sidebar-header">
        <div class="sidebar-header-top">
          <div class="brand-badge">MNI152 ICBM 2009c · DSM-5-TR</div>
          <div style="display:flex;align-items:center;gap:5px;flex-shrink:0;">
            <button
              type="button"
              id="btn-sidebar-sound"
              class="sound-header-btn is-on"
              aria-pressed="true"
              aria-label="Silenciar sons da interface"
              title="Sons da interface ativados — clique para silenciar"
            >
              ${iconVolumeOn({ size: 13 })}
            </button>
            <button
              type="button"
              id="btn-sidebar-shortcuts"
              class="sound-header-btn"
              aria-label="Atalhos de teclado e acessibilidade (?)"
              title="Atalhos de teclado (?)"
            >
              ${iconKeyboard({ size: 13 })}
            </button>
            <button
              type="button"
              id="btn-sidebar-tutorial"
              class="tutorial-header-btn"
              title="Abrir tutorial rápido do NeuroPsiq 3D"
            >
              ${iconHelpCircle({ size: 12 })}
              <span>Tutorial</span>
            </button>
            <button
              type="button"
              id="btn-logout"
              class="logout-header-btn"
              title="${logoutTitle}"
            >
              Sair
            </button>
            <button
              type="button"
              id="btn-sidebar-close-mobile"
              class="sidebar-mobile-close-btn"
              aria-label="Fechar menu"
              title="Fechar menu"
            >
              ${iconClose({ size: 15 })}
            </button>
          </div>
        </div>
        <h1>NeuroPsiq 3D</h1>

        <search class="quick-search-wrap" aria-label="Busca rápida no Atlas">
          <div class="quick-search-bar">
            <input
              type="search"
              id="quick-search-input"
              class="quick-search-input"
              placeholder="Buscar estrutura, fármaco, via… (Ctrl+Q)"
              aria-label="Buscar estrutura, fármaco ou via no Atlas"
              role="combobox"
              aria-autocomplete="list"
              aria-expanded="false"
              aria-controls="quick-search-results"
              autocomplete="off"
            />
            <button
              type="button"
              id="btn-sidebar-spotlight"
              class="quick-search-lupa-btn"
              aria-label="Abrir aba de pesquisa completa (Ctrl+Q)"
              title="Abrir aba de pesquisa completa (Ctrl+Q)"
            >
              ${iconSearch({ size: 15 })}
            </button>
          </div>
          <div id="quick-search-results" class="quick-search-results" role="listbox" aria-label="Resultados da busca rápida" hidden></div>
        </search>

        <button type="button" id="btn-sidebar-exams" class="sidebar-exams-btn">
          <span class="sidebar-exams-icon">${iconChecklist({ size: 15 })}</span>
          <span class="sidebar-exams-text">Prática Seccional &amp; Flashcards</span>
          <span id="sidebar-exams-badge" class="sidebar-exams-badge">5 eixos</span>
        </button>

        <button type="button" id="btn-sidebar-daily-review" class="sidebar-daily-btn">
          <span class="sidebar-daily-icon">${iconCalendarCheck({ size: 15 })}</span>
          <span class="sidebar-daily-text">Revisão Diária (5 min)</span>
          <span id="sidebar-daily-badge" class="sidebar-daily-badge">Em dia</span>
        </button>
        <div id="sidebar-mastery-strip" class="sidebar-mastery-strip" hidden>
          <span class="mastery-strip-dots">
            <span class="mastery-legend-item"><i class="mastery-dot is-mastered"></i>Dom.</span>
            <span class="mastery-legend-item"><i class="mastery-dot is-due"></i>Rev.</span>
            <span class="mastery-legend-item"><i class="mastery-dot is-unstudied"></i>Nova</span>
          </span>
          <button type="button" id="btn-sidebar-disable-heatmap" class="mastery-strip-off-btn" title="Desativar Mapa de Domínio 3D">
            Desativar Mapa 3D
          </button>
        </div>
      </div>

      <div class="sidebar-scroll">
        <details class="section-accordion onboarding-pulse-glow" id="acc-modules">
          <summary class="accordion-summary" id="acc-modules-summary">Bases Neuroanatômicas — 5 Eixos</summary>
          <div class="accordion-body">
            <button type="button" id="btn-free-overview" class="overview-btn active">
              Visão Geral / Exploração Livre
            </button>
            <div class="problems-accordion" id="bases-axes-accordion"></div>
            <div class="problems-accordion" id="dsm-chapters-accordion" hidden>${chaptersHtml}</div>
            <div class="problems-accordion" id="videos-catalog-list" hidden></div>
          </div>
        </details>

        <details class="section-accordion" id="legend-section" hidden>
          <summary class="accordion-summary legend-accordion-summary">
            <span>Vias Neurais do Submódulo</span>
            <span id="legend-drug-mod-badge" class="legend-drug-mod-badge" hidden></span>
          </summary>
          <div class="accordion-body">
            <div id="pathway-legend" class="pathway-legend"></div>
          </div>
        </details>

        <details class="section-accordion onboarding-pulse-glow" id="acc-mri">
          <summary class="accordion-summary">Ressonância Magnética (RM)</summary>
          <div class="accordion-body">
            <div class="mri-sidebar-disclaimer" role="note" ${isNormalMriDisclaimerDismissed() ? 'hidden' : ''}>
              <div class="mri-sidebar-disclaimer-head">
                <span class="mri-disclaimer-icon" aria-hidden="true">${iconAlert({ size: 14 })}</span>
                <strong>${MRI_DISCLAIMER_SHORT}</strong>
              </div>
              <p>Atlas anatômico normal (MNI152) para localizar circuitos e, na prática médica, descartar causas orgânicas. O diagnóstico psiquiátrico é sempre clínico.</p>
              <button type="button" class="mri-disclaimer-dismiss-btn" data-mri-dismiss-session>Não mostrar novamente</button>
            </div>
            <div class="control-label" id="lbl-mri-mod">Ponderação / Modalidade</div>
            <div class="segmented-group" id="mri-mod-segmented" role="toolbar" focusgroup="toolbar wrap" aria-labelledby="lbl-mri-mod">
              <button type="button" class="seg-btn active" data-mri-mod="off" aria-pressed="true">Desligada</button>
              <button type="button" class="seg-btn" data-mri-mod="t1" id="btn-mri-mod-t1" aria-pressed="false">T1</button>
              <button type="button" class="seg-btn" data-mri-mod="t2" aria-pressed="false">T2</button>
              <button type="button" class="seg-btn" data-mri-mod="postmortem" id="btn-mri-mod-postmortem" aria-pressed="false">Post-Mortem</button>
            </div>
            <div class="bases-ai-postmortem-note mri-sidebar-ai-note" id="mri-postmortem-ai-note" role="note" hidden>
              <span class="ai-note-icon" aria-hidden="true">${iconImage({ size: 14 })}</span>
              <div class="ai-note-text">
                <strong>Imagem Post-Mortem criada com IA</strong>
                <span>Reconstrução macroscópica gerada com Inteligência Artificial sobre os 162 cortes axiais da RM T1 MNI152 (0,5 mm), com anatomia travada em espaço CIELAB para fins exclusivamente didáticos.</span>
              </div>
            </div>

            <div id="mri-controls-body" class="mri-subcontrols" hidden>
              <div class="control-label" id="lbl-mri-plane">Plano da RM</div>
              <div class="segmented-group" id="mri-plane-segmented" role="toolbar" focusgroup="toolbar wrap" aria-labelledby="lbl-mri-plane">
                <button type="button" class="seg-btn active" data-mri-plane="axial" aria-pressed="true">Axial (Z)</button>
                <button type="button" class="seg-btn" data-mri-plane="coronal" aria-pressed="false">Coronal (Y)</button>
                <button type="button" class="seg-btn" data-mri-plane="sagittal" aria-pressed="false">Sagital (X)</button>
              </div>

              <div class="control-label" id="lbl-mri-mode">Modo de Exibição</div>
              <div class="segmented-group" id="mri-mode-segmented" role="toolbar" focusgroup="toolbar wrap" aria-labelledby="lbl-mri-mode">
                <button type="button" class="seg-btn active" data-mri-mode="split" aria-pressed="true">Lado a Lado (50/50)</button>
                <button type="button" class="seg-btn" data-mri-mode="overlay" aria-pressed="false">Sobreposição 3D</button>
              </div>

              <div class="slider-row">
                <div class="slider-header">
                  <label id="mri-slice-label" for="slider-mri-slice">Fatia Axial (Z)</label>
                  <span id="mri-slice-val">0 mm</span>
                </div>
                <input type="range" id="slider-mri-slice" min="-76" max="86" value="0" step="1" aria-valuetext="0 milímetros" />
              </div>

              <div id="mri-split-controls" class="mri-mode-box">
                <div class="control-label" id="lbl-mri-cut">Corte 3D Sincronizado</div>
                <div class="segmented-group" id="mri-cut-segmented" role="toolbar" focusgroup="toolbar wrap" aria-labelledby="lbl-mri-cut">
                  <button type="button" class="seg-btn active" data-mri-cut="true" aria-pressed="true">Cortar Estruturas</button>
                  <button type="button" class="seg-btn" data-mri-cut="false" aria-pressed="false">Apenas Guia + Córtex</button>
                </div>
              </div>
              <label class="toggle-item mri-flip-check">
                <input type="checkbox" id="check-mri-flip" />
                <span>Inverter Lado do Corte 3D</span>
              </label>

              <div id="mri-overlay-controls" class="mri-mode-box" hidden>
                <div class="slider-row">
                  <div class="slider-header">
                    <label for="slider-mri-opacity">Opacidade da Fatia 3D</label>
                    <span id="mri-opacity-val">85%</span>
                  </div>
                  <input type="range" id="slider-mri-opacity" min="10" max="100" value="85" aria-valuetext="85%" />
                </div>
              </div>

              <div class="mri-bc-grid">
                <div class="slider-row">
                  <div class="slider-header">
                    <label for="slider-mri-bright">Brilho</label>
                    <span id="mri-bright-val">100%</span>
                  </div>
                  <input type="range" id="slider-mri-bright" min="50" max="160" value="100" aria-valuetext="100%" />
                </div>
                <div class="slider-row">
                  <div class="slider-header">
                    <label for="slider-mri-contrast">Contraste</label>
                    <span id="mri-contrast-val">100%</span>
                  </div>
                  <input type="range" id="slider-mri-contrast" min="50" max="180" value="100" aria-valuetext="100%" />
                </div>
              </div>
            </div>
          </div>
        </details>

        <details class="section-accordion" id="acc-scene-controls">
          <summary class="accordion-summary" id="acc-scene-summary">Controles da Cena 3D</summary>
          <div class="accordion-body">
            <div id="scene-3d-main-controls">
              <div class="control-label" id="lbl-hemi">Hemisfério</div>
              <div class="segmented-group" id="hemi-segmented" role="toolbar" focusgroup="toolbar wrap" aria-labelledby="lbl-hemi">
                <button type="button" class="seg-btn" data-hemi="left" aria-pressed="false">Esq</button>
                <button type="button" class="seg-btn" data-hemi="right" aria-pressed="false">Dir</button>
                <button type="button" class="seg-btn active" data-hemi="both" aria-pressed="true">Ambos</button>
              </div>

              <div class="control-label" id="lbl-labels-mode">Rótulos 3D</div>
              <div class="segmented-group" id="labels-segmented" role="toolbar" focusgroup="toolbar wrap" aria-labelledby="lbl-labels-mode">
                <button type="button" class="seg-btn" data-label-mode="hidden" aria-pressed="false">Ocultos</button>
                <button type="button" class="seg-btn active" data-label-mode="hover" aria-pressed="true">Hover / Seleção</button>
                <button type="button" class="seg-btn" data-label-mode="all" aria-pressed="false">Todos (Anticolisão)</button>
              </div>

              <div class="toggle-grid">
                <label class="toggle-item">
                  <input type="checkbox" id="toggle-cortex" checked />
                  <span>Córtex em Vidro</span>
                </label>
                <label class="toggle-item">
                  <input type="checkbox" id="toggle-structures" checked />
                  <span>Estruturas</span>
                </label>
                <label class="toggle-item">
                  <input type="checkbox" id="toggle-pathways" checked />
                  <span>Vias Neurais</span>
                </label>
              </div>

              <div class="slider-row">
                <div class="slider-header">
                  <label for="slider-cortex-opacity">Opacidade do Córtex</label>
                  <span id="cortex-opacity-val">55%</span>
                </div>
                <input type="range" id="slider-cortex-opacity" min="0" max="100" value="55" aria-valuetext="55%" />
              </div>

              <div class="control-label scene-section-label" id="lbl-cam-presets">Câmera Rápida</div>
              <div class="camera-grid" role="toolbar" focusgroup="toolbar wrap" aria-labelledby="lbl-cam-presets">
                <button type="button" class="cam-btn active" data-cam="anterolateral" aria-pressed="true">3/4 Anterolat.</button>
                <button type="button" class="cam-btn" data-cam="frontal" aria-pressed="false">Frontal</button>
                <button type="button" class="cam-btn" data-cam="left" aria-pressed="false">Lateral Esq.</button>
                <button type="button" class="cam-btn" data-cam="right" aria-pressed="false">Lateral Dir.</button>
                <button type="button" class="cam-btn" data-cam="superior" aria-pressed="false">Superior</button>
                <button type="button" class="cam-btn" data-cam="deep" aria-pressed="false">Zoom Profundo</button>
              </div>

              <details class="scene-subdetails" id="subacc-clips">
                <summary class="scene-subsummary"><span>Planos de Corte (Apenas Córtex)</span></summary>
                <div class="scene-subbody">
                  <div class="clip-header-actions">
                    <button type="button" id="btn-reset-clips" class="mini-btn">Resetar Cortes</button>
                  </div>
                  ${this._renderClipControl('sagittal', 'Sagital (X)', -90, 90, 0)}
                  ${this._renderClipControl('coronal', 'Coronal (Y)', -120, 90, 10)}
                  ${this._renderClipControl('axial', 'Axial (Z)', -70, 105, 20)}
                </div>
              </details>
            </div>

            <button type="button" id="btn-copy-link" class="copy-link-btn">
              ${iconLink({ size: 14 })} Copiar Link desta Visão
            </button>
            <div class="share-actions-row">
              <button type="button" id="btn-open-qr" class="share-action-btn">
                ${iconQrCode({ size: 14 })} QR Code da Aula
              </button>
              <button type="button" id="btn-export-plate" class="share-action-btn">
                ${iconImage({ size: 14 })} Prancha PNG 2K
              </button>
            </div>
          </div>
        </details>
      </div>

      <div class="sidebar-footer">
        <div class="sidebar-legal-notice">
          <div><strong>&copy; 2026 Ian Dilan S. do Rosário</strong> &middot; Todos os direitos reservados.</div>
          <div>Orientação: Prof. MSc. Thiago Rodrigues &middot; Uso educacional (Lei 9.610/98).</div>
          <div>Licença institucional: <a href="mailto:ianrosariodilan@gmail.com">ianrosariodilan@gmail.com</a></div>
        </div>
        <div class="sidebar-footer-btns">
          <button type="button" id="btn-sidebar-open-terms" class="credits-btn">Termos de Uso</button>
          <button type="button" id="btn-open-credits" class="credits-btn">Créditos (CC0/CC BY)</button>
        </div>
      </div>
    `;

    this._bindEvents();
  }

  _renderClipControl(axis, label, min, max, initial) {
    return `
      <div class="clip-control" data-axis="${axis}">
        <div class="clip-row">
          <label class="clip-check">
            <input type="checkbox" class="clip-enable" data-axis="${axis}" aria-label="Ativar corte ${label}" />
            <span>${label}</span>
          </label>
          <label class="clip-flip">
            <input type="checkbox" class="clip-flip-input" data-axis="${axis}" aria-label="Inverter lado do corte ${label}" />
            <span>Inverter</span>
          </label>
          <span class="clip-val" id="clip-val-${axis}">${initial} mm</span>
        </div>
        <input type="range" class="clip-slider" data-axis="${axis}" min="${min}" max="${max}" value="${initial}" aria-label="Posição do corte ${label} em milímetros" aria-valuetext="${initial} milímetros" />
      </div>
    `;
  }

  _syncSearchHighlight() {
    const searchInput = this.rootEl.querySelector('#quick-search-input');
    const resultsEl = this.rootEl.querySelector('#quick-search-results');
    if (!resultsEl || !searchInput) return;
    const opts = Array.from(resultsEl.querySelectorAll('.search-result-btn[role="option"]'));
    if (opts.length === 0 || this._searchHighlightIdx < 0) {
      searchInput.removeAttribute('aria-activedescendant');
      opts.forEach((btn) => {
        btn.classList.remove('is-highlighted');
        btn.setAttribute('aria-selected', 'false');
      });
      return;
    }
    opts.forEach((btn, idx) => {
      const active = idx === this._searchHighlightIdx;
      btn.classList.toggle('is-highlighted', active);
      btn.setAttribute('aria-selected', String(active));
      if (active) {
        searchInput.setAttribute('aria-activedescendant', btn.id);
        btn.scrollIntoView({ block: 'nearest' });
      }
    });
  }

  _commitSearchMatch(idx) {
    const searchInput = this.rootEl.querySelector('#quick-search-input');
    const resultsEl = this.rootEl.querySelector('#quick-search-results');
    const entry = this._searchMatches[idx];
    if (!entry) return;
    resultsEl.hidden = true;
    searchInput.setAttribute('aria-expanded', 'false');
    searchInput.removeAttribute('aria-activedescendant');
    searchInput.value = '';
    this._searchMatches = [];
    this._searchHighlightIdx = -1;
    if (entry.kind === 'global') {
      this.callbacks.onSelectGlobalSearchItem?.(entry.item);
    } else {
      this.callbacks.onSearchStructure?.(entry.sid);
    }
  }

  _renderSearchResults(query) {
    const searchInput = this.rootEl.querySelector('#quick-search-input');
    const resultsEl = this.rootEl.querySelector('#quick-search-results');
    const rawQuery = String(query || '').trim();
    const q = normalizeText(rawQuery);
    if (!q) {
      resultsEl.hidden = true;
      resultsEl.innerHTML = '';
      this._searchMatches = [];
      this._searchHighlightIdx = -1;
      searchInput?.setAttribute('aria-expanded', 'false');
      searchInput?.removeAttribute('aria-activedescendant');
      return;
    }

    if (this.globalSearchIndex) {
      const globalMatches = queryGlobalSearchIndex(this.globalSearchIndex, rawQuery, { limit: 12 });
      this._searchMatches = globalMatches.map((item) => ({ kind: 'global', item }));
      this._searchHighlightIdx = globalMatches.length > 0 ? 0 : -1;
      searchInput?.setAttribute('aria-expanded', 'true');
      if (globalMatches.length === 0) {
        resultsEl.innerHTML = '<div class="search-empty" role="status">Nenhum resultado encontrado</div>';
        resultsEl.hidden = false;
        searchInput?.removeAttribute('aria-activedescendant');
        announcePolite('Nenhum resultado encontrado.', { debounceMs: 320 });
        return;
      }
      resultsEl.innerHTML = globalMatches
        .map(
          (item, idx) => `
          <button
            type="button"
            id="qs-opt-${idx}"
            role="option"
            aria-selected="${idx === 0}"
            class="search-result-btn ${idx === 0 ? 'is-highlighted' : ''}"
            data-gidx="${idx}"
          >
            <span class="search-name">${item.title}</span>
            <span class="search-meta">${item.categoryLabel}</span>
          </button>`
        )
        .join('');
      resultsEl.hidden = false;
      this._syncSearchHighlight();
      announcePolite(
        `${globalMatches.length} resultado${globalMatches.length > 1 ? 's' : ''} encontrado${globalMatches.length > 1 ? 's' : ''}. Use as setas para navegar e Enter para abrir.`,
        { debounceMs: 320 }
      );
      resultsEl.querySelectorAll('.search-result-btn[data-gidx]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this._commitSearchMatch(Number(btn.dataset.gidx));
        });
      });
      return;
    }

    const matches = this.searchableStructures
      .filter((s) => s.searchKey.includes(q))
      .slice(0, 10);

    this._searchMatches = matches.map((m) => ({ kind: 'struct', sid: m.id }));
    this._searchHighlightIdx = matches.length > 0 ? 0 : -1;
    searchInput?.setAttribute('aria-expanded', 'true');

    if (matches.length === 0) {
      resultsEl.innerHTML = '<div class="search-empty" role="status">Nenhuma estrutura encontrada</div>';
      resultsEl.hidden = false;
      searchInput?.removeAttribute('aria-activedescendant');
      announcePolite('Nenhuma estrutura encontrada.', { debounceMs: 320 });
      return;
    }

    resultsEl.innerHTML = matches
      .map(
        (m, idx) => `
        <button
          type="button"
          id="qs-opt-${idx}"
          role="option"
          aria-selected="${idx === 0}"
          class="search-result-btn ${idx === 0 ? 'is-highlighted' : ''}"
          data-sidx="${idx}"
        >
          <span class="search-name">${m.name}</span>
          <span class="search-meta">${m.id} · ${m.atlas}</span>
        </button>`
      )
      .join('');
    resultsEl.hidden = false;
    this._syncSearchHighlight();
    announcePolite(
      `${matches.length} estrutura${matches.length > 1 ? 's' : ''} encontrada${matches.length > 1 ? 's' : ''}.`,
      { debounceMs: 320 }
    );

    resultsEl.querySelectorAll('.search-result-btn[data-sidx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._commitSearchMatch(Number(btn.dataset.sidx));
      });
    });
  }

  _bindEvents() {
    const searchInput = this.rootEl.querySelector('#quick-search-input');
    const resultsEl = this.rootEl.querySelector('#quick-search-results');

    searchInput.addEventListener('input', (e) => {
      this._renderSearchResults(e.target.value);
    });
    searchInput.addEventListener('focus', (e) => {
      if (e.target.value.trim()) this._renderSearchResults(e.target.value);
    });
    searchInput.addEventListener('keydown', (e) => {
      const hasOpenList = !resultsEl.hidden && this._searchMatches.length > 0;
      if (e.key === 'ArrowDown' && hasOpenList) {
        e.preventDefault();
        this._searchHighlightIdx = (this._searchHighlightIdx + 1) % this._searchMatches.length;
        this._syncSearchHighlight();
      } else if (e.key === 'ArrowUp' && hasOpenList) {
        e.preventDefault();
        this._searchHighlightIdx =
          (this._searchHighlightIdx - 1 + this._searchMatches.length) % this._searchMatches.length;
        this._syncSearchHighlight();
      } else if (e.key === 'Enter') {
        if (hasOpenList && this._searchHighlightIdx >= 0) {
          e.preventDefault();
          this._commitSearchMatch(this._searchHighlightIdx);
        } else if (searchInput.value.trim() && !this.spoilerMask) {
          e.preventDefault();
          const draft = searchInput.value.trim();
          resultsEl.hidden = true;
          searchInput.setAttribute('aria-expanded', 'false');
          searchInput.value = '';
          this.callbacks.onOpenGlobalSearch?.(draft);
        }
      } else if (e.key === 'Escape' && !resultsEl.hidden) {
        e.preventDefault();
        e.stopPropagation();
        resultsEl.hidden = true;
        searchInput.setAttribute('aria-expanded', 'false');
        searchInput.removeAttribute('aria-activedescendant');
      }
    });
    this._onDocClick = (e) => {
      if (!this.rootEl.querySelector('.quick-search-wrap')?.contains(e.target)) {
        resultsEl.hidden = true;
        searchInput.setAttribute('aria-expanded', 'false');
        searchInput.removeAttribute('aria-activedescendant');
      }
    };
    document.addEventListener('click', this._onDocClick);

    wireRovingFocusGroup(this.rootEl.querySelector('#mri-mod-segmented'), '.seg-btn');
    wireRovingFocusGroup(this.rootEl.querySelector('#mri-plane-segmented'), '.seg-btn');
    wireRovingFocusGroup(this.rootEl.querySelector('#mri-mode-segmented'), '.seg-btn');
    wireRovingFocusGroup(this.rootEl.querySelector('#mri-cut-segmented'), '.seg-btn');
    wireRovingFocusGroup(this.rootEl.querySelector('#hemi-segmented'), '.seg-btn');
    wireRovingFocusGroup(this.rootEl.querySelector('#labels-segmented'), '.seg-btn');
    wireRovingFocusGroup(this.rootEl.querySelector('.camera-grid'), '.cam-btn');

    // Clear onboarding pulse glow on first interaction with #acc-modules or #acc-mri
    const accModules = this.rootEl.querySelector('#acc-modules');
    accModules?.addEventListener('toggle', () => {
      if (accModules.open) accModules.classList.remove('onboarding-pulse-glow');
    });
    const accMri = this.rootEl.querySelector('#acc-mri');
    accMri?.addEventListener('toggle', () => {
      if (accMri.open) accMri.classList.remove('onboarding-pulse-glow');
    });
    this.rootEl.querySelector('#acc-mri [data-mri-dismiss-session]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      dismissNormalMriDisclaimerForSession();
    });

    this.rootEl.querySelector('#btn-sidebar-sound')?.addEventListener('click', () => {
      this.callbacks.onToggleSound?.();
    });

    this.rootEl.querySelector('#btn-sidebar-shortcuts')?.addEventListener('click', () => {
      soundEngine.playUiClick();
      this.callbacks.onOpenShortcuts?.();
    });

    this.rootEl.addEventListener('click', (e) => {
      const summaryEl = e.target.closest(
        'summary.accordion-summary, summary.problem-summary, summary.scene-subsummary'
      );
      if (!summaryEl || !this.rootEl.contains(summaryEl)) return;
      const detailsEl = summaryEl.parentElement;
      if (detailsEl && detailsEl.tagName === 'DETAILS') {
        soundEngine.playAccordionToggle(!detailsEl.open);
      }
    });

    this.rootEl.querySelector('#btn-sidebar-tutorial')?.addEventListener('click', () => {
      this.callbacks.onOpenTutorial?.();
    });

    this.rootEl.querySelector('#btn-logout')?.addEventListener('click', () => {
      this.callbacks.onLogout?.();
    });

    this.rootEl.querySelector('#btn-sidebar-close-mobile')?.addEventListener('click', () => {
      this.callbacks.onCloseMobileDrawer?.();
    });

    this.rootEl.querySelector('#btn-sidebar-exams')?.addEventListener('click', () => {
      this.callbacks.onOpenExams?.();
    });

    this.rootEl.querySelector('#btn-sidebar-daily-review')?.addEventListener('click', () => {
      this.callbacks.onOpenDailyReview?.();
    });

    const freeBtn = this.rootEl.querySelector('#btn-free-overview');
    freeBtn.addEventListener('click', () => {
      soundEngine.playUiClick();
      this.setActiveSubmoduleUI(null, null);
      this.callbacks.onSelectFreeOverview?.();
    });

    this.rootEl.querySelectorAll('.problem-group').forEach((group) => {
      group.addEventListener('toggle', () => {
        if (group.open) {
          group.scrollIntoView({ block: 'nearest', behavior: getScrollBehavior() });
        }
      });
    });

    this.rootEl.querySelectorAll('#dsm-chapters-accordion .dsm-sub-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cid = btn.dataset.chapterId;
        const sid = btn.dataset.submoduleId;
        const chapter = this._getChapters().find((c) => c.id === cid);
        const submodule = chapter?.submodules?.find((s) => s.id === sid);
        if (!submodule) return;

        soundEngine.playUiClick();
        this.setActiveSubmoduleUI(cid, submodule);
        this.callbacks.onSelectSubmodule?.(chapter, submodule);
      });
    });

    this.rootEl.querySelectorAll('#hemi-segmented .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const hemi = btn.dataset.hemi;
        soundEngine.playUiClick();
        this.setHemisphereUI(hemi);
        this.callbacks.onHemisphereChange?.(hemi);
      });
    });

    this.rootEl.querySelectorAll('#labels-segmented .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.labelMode;
        soundEngine.playUiClick();
        this.setLabelModeUI(mode);
        this.callbacks.onLabelModeChange?.(mode);
      });
    });

    // MRI controls
    this.rootEl.querySelectorAll('#mri-mod-segmented .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        soundEngine.playUiClick();
        this.callbacks.onMriModalityChange?.(btn.dataset.mriMod);
      });
    });
    this.rootEl.querySelectorAll('#mri-plane-segmented .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        soundEngine.playUiClick();
        this.callbacks.onMriPlaneChange?.(btn.dataset.mriPlane);
      });
    });
    this.rootEl.querySelectorAll('#mri-mode-segmented .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        soundEngine.playUiClick();
        this.callbacks.onMriModeChange?.(btn.dataset.mriMode);
      });
    });
    this.rootEl.querySelectorAll('#mri-cut-segmented .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        soundEngine.playUiClick();
        this.callbacks.onMriCutChange?.(btn.dataset.mriCut === 'true');
      });
    });
    this.rootEl.querySelector('#check-mri-flip').addEventListener('change', (e) => {
      soundEngine.playUiClick();
      this.callbacks.onMriFlipChange?.(e.target.checked);
    });
    this.rootEl.querySelector('#slider-mri-slice').addEventListener('input', (e) => {
      const val = Number(e.target.value);
      e.target.setAttribute('aria-valuetext', `${val > 0 ? '+' : ''}${val} milímetros`);
      soundEngine.playSliderTick(`mri:${e.target.value}`);
      this.callbacks.onMriSliceChange?.(val);
    });
    this.rootEl.querySelector('#slider-mri-opacity').addEventListener('input', (e) => {
      const pct = Number(e.target.value);
      e.target.setAttribute('aria-valuetext', `${pct}%`);
      this.rootEl.querySelector('#mri-opacity-val').textContent = `${pct}%`;
      this.callbacks.onMriOpacityChange?.(pct / 100);
    });
    this.rootEl.querySelector('#slider-mri-bright').addEventListener('input', (e) => {
      const pct = Number(e.target.value);
      e.target.setAttribute('aria-valuetext', `${pct}%`);
      this.rootEl.querySelector('#mri-bright-val').textContent = `${pct}%`;
      this.callbacks.onMriBrightnessChange?.(pct / 100);
    });
    this.rootEl.querySelector('#slider-mri-contrast').addEventListener('input', (e) => {
      const pct = Number(e.target.value);
      e.target.setAttribute('aria-valuetext', `${pct}%`);
      this.rootEl.querySelector('#mri-contrast-val').textContent = `${pct}%`;
      this.callbacks.onMriContrastChange?.(pct / 100);
    });

    const layerMap = [
      ['#toggle-cortex', 'cortex'],
      ['#toggle-structures', 'structures'],
      ['#toggle-pathways', 'pathways'],
    ];
    for (const [selector, layerKey] of layerMap) {
      this.rootEl.querySelector(selector).addEventListener('change', (e) => {
        soundEngine.playUiClick();
        this.callbacks.onToggleLayer?.(layerKey, e.target.checked);
      });
    }

    const opacitySlider = this.rootEl.querySelector('#slider-cortex-opacity');
    const opacityVal = this.rootEl.querySelector('#cortex-opacity-val');
    opacitySlider.addEventListener('input', (e) => {
      const pct = Number(e.target.value);
      e.target.setAttribute('aria-valuetext', `${pct}%`);
      opacityVal.textContent = `${pct}%`;
      this.callbacks.onCortexOpacity?.(pct / 100);
    });

    for (const axis of ['sagittal', 'coronal', 'axial']) {
      const enableEl = this.rootEl.querySelector(`.clip-enable[data-axis="${axis}"]`);
      const flipEl = this.rootEl.querySelector(`.clip-flip-input[data-axis="${axis}"]`);
      const sliderEl = this.rootEl.querySelector(`.clip-slider[data-axis="${axis}"]`);
      const valEl = this.rootEl.querySelector(`#clip-val-${axis}`);

      const emitClip = () => {
        const val = Number(sliderEl.value);
        valEl.textContent = `${val} mm`;
        sliderEl.setAttribute('aria-valuetext', `${val} milímetros`);
        this.callbacks.onClippingChange?.(axis, {
          enabled: enableEl.checked,
          flip: flipEl.checked,
          value: val,
        });
      };

      enableEl.addEventListener('change', () => {
        soundEngine.playUiClick();
        emitClip();
      });
      flipEl.addEventListener('change', () => {
        soundEngine.playUiClick();
        emitClip();
      });
      sliderEl.addEventListener('input', () => {
        if (!enableEl.checked) enableEl.checked = true;
        soundEngine.playSliderTick(`clip:${axis}:${sliderEl.value}`);
        emitClip();
      });
    }

    this.rootEl.querySelector('#btn-reset-clips').addEventListener('click', () => {
      soundEngine.playUiClick();
      this.rootEl.querySelectorAll('.clip-enable').forEach((el) => {
        el.checked = false;
      });
      this.rootEl.querySelectorAll('.clip-flip-input').forEach((el) => {
        el.checked = false;
      });
      this.callbacks.onResetClips?.();
    });

    this.rootEl.querySelectorAll('.cam-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cam = btn.dataset.cam;
        soundEngine.playUiClick();
        this.setCameraPresetUI(cam);
        this.callbacks.onCameraPreset?.(cam);
      });
    });

    const copyBtn = this.rootEl.querySelector('#btn-copy-link');
    copyBtn.addEventListener('click', async () => {
      soundEngine.playUiClick();
      try {
        await navigator.clipboard.writeText(window.location.href);
        copyBtn.innerHTML = `${iconCheck({ size: 14 })} Link copiado!`;
        announcePolite('Link desta visão copiado para a área de transferência.');
        setTimeout(() => {
          copyBtn.innerHTML = `${iconLink({ size: 14 })} Copiar Link desta Visão`;
        }, 1800);
      } catch {
        copyBtn.textContent = window.location.hash || '#link';
        announcePolite('Não foi possível copiar automaticamente. O link está exibido no botão.');
      }
    });

    this.rootEl.querySelector('#btn-sidebar-open-terms')?.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.callbacks.onOpenTerms?.();
    });

    this.rootEl.querySelector('#btn-open-credits')?.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.callbacks.onOpenCredits?.();
    });

    this.rootEl.querySelector('#btn-sidebar-spotlight')?.addEventListener('click', () => {
      if (this.spoilerMask) return;
      resultsEl.hidden = true;
      const draft = searchInput.value.trim();
      searchInput.value = '';
      this.callbacks.onOpenGlobalSearch?.(draft);
    });

    this.rootEl.querySelector('#btn-sidebar-disable-heatmap')?.addEventListener('click', () => {
      this.callbacks.onToggleMasteryHeatmap?.(false);
    });

    this.rootEl.querySelector('#btn-open-qr')?.addEventListener('click', () => {
      soundEngine.playUiClick();
      this.callbacks.onOpenQrModal?.();
    });

    this.rootEl.querySelector('#btn-export-plate')?.addEventListener('click', () => {
      soundEngine.playUiClick();
      this.callbacks.onExportPlate?.();
    });
  }

  setSoundEnabledUI(enabled) {
    const btn = this.rootEl.querySelector('#btn-sidebar-sound');
    if (!btn) return;
    const isOn = Boolean(enabled);
    btn.classList.toggle('is-on', isOn);
    btn.classList.toggle('is-muted', !isOn);
    btn.setAttribute('aria-pressed', String(isOn));
    btn.setAttribute('aria-label', isOn ? 'Silenciar sons da interface' : 'Ativar sons da interface');
    btn.title = isOn
      ? 'Sons da interface ativados — clique para silenciar'
      : 'Sons da interface silenciados — clique para ativar';
    btn.innerHTML = isOn ? iconVolumeOn({ size: 13 }) : iconVolumeOff({ size: 13 });
  }

  setAppMode(mode, basesData = null, allCentroids = null) {
    this.appMode = mode === 'dsm' ? 'dsm' : mode === 'videos' ? 'videos' : 'bases';
    if (basesData) {
      this.basesData = basesData;
    }
    if (allCentroids) {
      this.setSearchCentroids(allCentroids);
    }

    const summaryEl = this.rootEl.querySelector('#acc-modules-summary');
    const freeBtn = this.rootEl.querySelector('#btn-free-overview');
    const dsmEl = this.rootEl.querySelector('#dsm-chapters-accordion');
    const basesEl = this.rootEl.querySelector('#bases-axes-accordion');
    const videosEl = this.rootEl.querySelector('#videos-catalog-list');
    const accMri = this.rootEl.querySelector('#acc-mri');
    const accScene = this.rootEl.querySelector('#acc-scene-controls');
    const accSceneSummary = this.rootEl.querySelector('#acc-scene-summary');
    const scene3dMainControls = this.rootEl.querySelector('#scene-3d-main-controls');
    const legendSection = this.rootEl.querySelector('#legend-section');

    const isBases = this.appMode === 'bases';
    const isVideos = this.appMode === 'videos';

    if (summaryEl) {
      summaryEl.textContent = isVideos
        ? 'Vídeos 3D Interativos (8 Episódios)'
        : isBases
        ? 'Bases Neuroanatômicas — 5 Eixos'
        : 'Capítulos Clínicos — DSM-5-TR';
    }
    if (freeBtn) freeBtn.hidden = isVideos;
    if (basesEl) basesEl.hidden = !isBases;
    if (dsmEl) dsmEl.hidden = isBases || isVideos;
    if (videosEl) videosEl.hidden = !isVideos;

    if (accMri) accMri.hidden = isVideos;
    if (accScene) accScene.hidden = false;
    if (scene3dMainControls) scene3dMainControls.hidden = isVideos;
    if (accSceneSummary) {
      accSceneSummary.textContent = isVideos ? 'Compartilhar Link' : 'Controles da Cena 3D';
    }
    if (legendSection && isVideos) legendSection.hidden = true;

    const axes = this._getAxes();
    if (isBases && basesEl && axes.length > 0 && !basesEl.dataset.bound) {
      basesEl.innerHTML = axes
        .map((ax, idx) => {
          const subsHtml = (ax.submodules || [])
            .map(
              (sub) => `
              <button
                type="button"
                class="sub-btn bases-sub-item"
                data-axis-id="${ax.id}"
                data-submodule-id="${sub.id}"
              >
                <span>${sub.label}</span>
                <span class="sub-count">${(sub.structures || []).length} est.</span>
              </button>`
            )
            .join('');
          return `
            <details class="problem-group" data-group-id="${ax.id}">
              <summary class="problem-summary">${ax.title}</summary>
              <div class="submodule-list">${subsHtml}</div>
            </details>`;
        })
        .join('');

      basesEl.querySelectorAll('.problem-group').forEach((group) => {
        group.addEventListener('toggle', () => {
          if (group.open) {
            group.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
          }
        });
      });

      basesEl.querySelectorAll('.bases-sub-item').forEach((btn) => {
        btn.addEventListener('click', () => {
          const aid = btn.dataset.axisId;
          const sid = btn.dataset.submoduleId;
          const axis = this._getAxes().find((a) => a.id === aid);
          const submodule = axis?.submodules?.find((s) => s.id === sid);
          if (!submodule) return;
          soundEngine.playUiClick();
          this.setActiveSubmoduleUI(aid, submodule);
          this.callbacks.onSelectBasesSubmodule?.(axis, submodule);
        });
      });
      basesEl.dataset.bound = '1';
    }
  }

  setVideosCatalog(manifestItems = [], watchedSet = new Set(), activeVideoId = null) {
    const videosEl = this.rootEl.querySelector('#videos-catalog-list');
    if (!videosEl) return;

    const watchedCount = manifestItems.filter((item) => watchedSet.has(item.id)).length;
    const fmtDur = (sec) => {
      const s = Math.max(0, Math.round(sec || 0));
      return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    };

    const itemsHtml = manifestItems
      .map((item, idx) => {
        const isWatched = watchedSet.has(item.id);
        const isActive = item.id === activeVideoId;
        const dtiBadge = item.hasDtiRgb
          ? '<span class="video-cat-tag is-dti">DTI-RGB</span>'
          : '';
        const watchedBadge = isWatched
          ? '<span class="video-cat-watched" title="Episódio assistido">✓</span>'
          : '';
        const rawLabel = item.chapterLabel || item.problemLabel || '';
        const shortChapter = rawLabel.split('—')[0].trim();
        const chapterTag = item.chapterNumber
          ? `Cap. ${item.chapterNumber} · DSM-5-TR`
          : shortChapter || `Cap. ${idx + 1}`;
        return `
          <button
            type="button"
            class="video-cat-btn ${isActive ? 'is-active' : ''}"
            data-video-id="${item.id}"
          >
            <div class="video-cat-top">
              <span class="video-cat-prob">${chapterTag}</span>
              <span class="video-cat-meta">${dtiBadge}<span class="video-cat-dur">${fmtDur(item.clinicalEndSec || item.durationSec)}</span>${watchedBadge}</span>
            </div>
            <div class="video-cat-title">${item.shortTitle}</div>
          </button>`;
      })
      .join('');

    videosEl.innerHTML = `
      <div class="video-cat-progress">
        <span>Progresso: <strong>${watchedCount}/${manifestItems.length}</strong> assistidos</span>
        <span class="video-cat-hint">Pause e clique no 3D para explorar</span>
      </div>
      <div class="video-cat-stack">${itemsHtml}</div>
    `;

    videosEl.querySelectorAll('.video-cat-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.callbacks.onSelectVideo?.(btn.dataset.videoId);
      });
    });
  }

  setActiveVideoUI(videoId, watchedSet = new Set()) {
    const videosEl = this.rootEl.querySelector('#videos-catalog-list');
    if (!videosEl) return;
    videosEl.querySelectorAll('.video-cat-btn').forEach((btn) => {
      const isAct = btn.dataset.videoId === videoId;
      btn.classList.toggle('is-active', isAct);
      if (isAct) btn.setAttribute('aria-current', 'true');
      else btn.removeAttribute('aria-current');
    });
    const total = videosEl.querySelectorAll('.video-cat-btn').length;
    const watchedCount = Array.from(videosEl.querySelectorAll('.video-cat-btn')).filter((btn) =>
      watchedSet.has(btn.dataset.videoId)
    ).length;
    const progStrong = videosEl.querySelector('.video-cat-progress strong');
    if (progStrong) progStrong.textContent = `${watchedCount}/${total}`;
    videosEl.querySelectorAll('.video-cat-btn').forEach((btn) => {
      const vid = btn.dataset.videoId;
      const metaEl = btn.querySelector('.video-cat-meta');
      if (!metaEl) return;
      const existing = metaEl.querySelector('.video-cat-watched');
      if (watchedSet.has(vid) && !existing) {
        const span = document.createElement('span');
        span.className = 'video-cat-watched';
        span.title = 'Episódio assistido';
        span.textContent = '✓';
        metaEl.appendChild(span);
      }
    });
  }

  setActiveSubmoduleUI(groupId, submodule) {
    const freeBtn = this.rootEl.querySelector('#btn-free-overview');
    const subId = submodule?.id || null;
    this.activeSubmoduleId = subId;
    this.selectedPathwayIndex = null;

    freeBtn.classList.toggle('active', !subId);
    if (!subId) freeBtn.setAttribute('aria-current', 'true');
    else freeBtn.removeAttribute('aria-current');
    this.rootEl.querySelectorAll('.sub-btn').forEach((btn) => {
      const isAct = btn.dataset.submoduleId === subId;
      btn.classList.toggle('active', isAct);
      if (isAct) btn.setAttribute('aria-current', 'true');
      else btn.removeAttribute('aria-current');
    });

    if (groupId) {
      const group = this.rootEl.querySelector(`[data-group-id="${groupId}"]`);
      if (group) group.open = true;
    }
    this.updateLegend(submodule);
  }

  setHemisphereUI(hemi) {
    this.rootEl.querySelectorAll('#hemi-segmented .seg-btn').forEach((btn) => {
      const active = btn.dataset.hemi === hemi;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }

  setLabelModeUI(mode) {
    this.rootEl.querySelectorAll('#labels-segmented .seg-btn').forEach((btn) => {
      const active = btn.dataset.labelMode === mode;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }

  setCameraPresetUI(cam) {
    this.rootEl.querySelectorAll('.cam-btn').forEach((btn) => {
      const active = btn.dataset.cam === cam;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }

  setSpoilerMask(masked) {
    this.spoilerMask = Boolean(masked);
    const searchInput = this.rootEl.querySelector('#quick-search-input');
    const searchLupaBtn = this.rootEl.querySelector('#btn-sidebar-spotlight');
    const resultsEl = this.rootEl.querySelector('#quick-search-results');
    if (searchInput) {
      searchInput.disabled = this.spoilerMask;
      searchInput.placeholder = this.spoilerMask
        ? 'Busca bloqueada no modo Sem Spoiler…'
        : 'Buscar estrutura, fármaco, via… (Ctrl+Q)';
      if (this.spoilerMask) {
        searchInput.value = '';
      }
    }
    if (searchLupaBtn) {
      searchLupaBtn.disabled = this.spoilerMask;
    }
    if (resultsEl && this.spoilerMask) {
      resultsEl.hidden = true;
    }

    const masteryStrip = this.rootEl.querySelector('#sidebar-mastery-strip');
    if (masteryStrip && this.spoilerMask) {
      masteryStrip.hidden = true;
    } else if (masteryStrip && this._masteryHeatmapActive) {
      masteryStrip.hidden = false;
    }
    const exportBtn = this.rootEl.querySelector('#btn-export-plate');
    if (exportBtn) {
      exportBtn.disabled = this.spoilerMask;
      exportBtn.title = this.spoilerMask
        ? 'Exportação bloqueada durante o modo Sem Spoiler'
        : 'Baixar prancha científica PNG 2K';
    }

    const labelGroup = this.rootEl.querySelector('#labels-segmented');
    if (labelGroup) {
      labelGroup.classList.toggle('is-disabled-group', this.spoilerMask);
      labelGroup.querySelectorAll('.seg-btn').forEach((btn) => {
        btn.disabled = this.spoilerMask;
      });
    }

    this.updateLegend(this.currentSubmodule, this.activeIntervention, this.isComparingBasal);
  }

  setMriUI({ modality, plane, mode, sliceMm, minMm, maxMm, cutStructures, flipCut }) {
    this._mriModalityActive = modality !== 'off';
    const disclaimerBox = this.rootEl.querySelector('.mri-sidebar-disclaimer');
    if (disclaimerBox) {
      disclaimerBox.hidden = isNormalMriDisclaimerDismissed() || this._mriModalityActive;
    }
    this.rootEl.querySelectorAll('#mri-mod-segmented .seg-btn').forEach((btn) => {
      const active = btn.dataset.mriMod === modality;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    const aiNoteEl = this.rootEl.querySelector('#mri-postmortem-ai-note');
    if (aiNoteEl) {
      aiNoteEl.hidden = modality !== 'postmortem';
      const titleEl = aiNoteEl.querySelector('strong');
      const descEl = aiNoteEl.querySelector('span:not(.ai-note-icon)');
      if (titleEl && descEl) {
        if (plane === 'axial') {
          titleEl.textContent = 'Imagem Post-Mortem criada com IA (Axial)';
          descEl.textContent =
            'Reconstrução macroscópica gerada com Inteligência Artificial e fusão CIELAB sobre os 162 cortes axiais da RM T1 MNI152 (0,5 mm) para fins didáticos.';
        } else {
          titleEl.textContent = 'Imagem Post-Mortem Sintética (Multi-Tecido Python)';
          descEl.textContent =
            'Coloração macroscópica multi-tecido 3D calculada em Python sobre a RM T1/T2 MNI152 (0,5 mm) e parcelações CerebrA/CIT168 (calibrada pela referência de IA) para fins didáticos.';
        }
      }
    }
    const bodyEl = this.rootEl.querySelector('#mri-controls-body');
    bodyEl.hidden = modality === 'off';

    this.rootEl.querySelectorAll('#mri-plane-segmented .seg-btn').forEach((btn) => {
      btn.disabled = false;
      btn.title = '';
      const active = btn.dataset.mriPlane === plane;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    this.rootEl.querySelectorAll('#mri-mode-segmented .seg-btn').forEach((btn) => {
      const active = btn.dataset.mriMode === mode;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    this.rootEl.querySelectorAll('#mri-cut-segmented .seg-btn').forEach((btn) => {
      const active = (btn.dataset.mriCut === 'true') === Boolean(cutStructures);
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    const splitBox = this.rootEl.querySelector('#mri-split-controls');
    const overlayBox = this.rootEl.querySelector('#mri-overlay-controls');
    splitBox.hidden = mode !== 'split';
    overlayBox.hidden = mode !== 'overlay';

    const flipCb = this.rootEl.querySelector('#check-mri-flip');
    if (flipCb && typeof flipCut === 'boolean') flipCb.checked = flipCut;

    const planeName = plane === 'axial' ? 'Fatia Axial (Z)' : plane === 'coronal' ? 'Fatia Coronal (Y)' : 'Fatia Sagital (X)';
    this.rootEl.querySelector('#mri-slice-label').textContent = planeName;

    const slider = this.rootEl.querySelector('#slider-mri-slice');
    if (typeof minMm === 'number') slider.min = String(minMm);
    if (typeof maxMm === 'number') slider.max = String(maxMm);
    if (typeof sliceMm === 'number') {
      slider.value = String(sliceMm);
      const sign = sliceMm > 0 ? '+' : '';
      slider.setAttribute('aria-valuetext', `${sign}${sliceMm} milímetros`);
      this.rootEl.querySelector('#mri-slice-val').textContent = `${sign}${sliceMm} mm`;
    }
  }

  updateLegend(submodule, activeIntervention = null, isComparingBasal = false) {
    this.currentSubmodule = submodule || null;
    this.activeIntervention = activeIntervention || null;
    this.isComparingBasal = Boolean(isComparingBasal);

    const section = this.rootEl.querySelector('#legend-section');
    const legendEl = this.rootEl.querySelector('#pathway-legend');
    const modBadgeEl = this.rootEl.querySelector('#legend-drug-mod-badge');
    if (!submodule || !Array.isArray(submodule.pathways) || submodule.pathways.length === 0) {
      section.hidden = true;
      section.classList.remove('has-drug-modulation');
      if (modBadgeEl) modBadgeEl.hidden = true;
      legendEl.innerHTML = '';
      return;
    }

    section.hidden = false;
    const palette = this.chaptersData?.pathwayPalette || {};
    const overridesByName = new Map();
    if (!this.spoilerMask && this.activeIntervention && !this.isComparingBasal) {
      for (const pe of this.activeIntervention.pathwayEffects || []) {
        overridesByName.set(pe.pathwayName, pe);
      }
    }

    const modulatedCount = submodule.pathways.filter((pw) => overridesByName.has(pw.name)).length;
    const hasMod = !this.spoilerMask && this.activeIntervention && !this.isComparingBasal && modulatedCount > 0;
    section.classList.toggle('has-drug-modulation', Boolean(hasMod));
    if (modBadgeEl) {
      modBadgeEl.hidden = !hasMod;
      if (hasMod) {
        modBadgeEl.textContent = `${modulatedCount} alterada${modulatedCount > 1 ? 's' : ''}`;
      }
    }

    const drugBannerHtml = hasMod
      ? `
        <div class="legend-drug-active-banner">
          <span class="legend-dab-kicker">Modulado pelo fármaco ativo</span>
          <strong>${String(this.activeIntervention.name || '').split(' (')[0]}</strong>
          <span>Clique em uma via abaixo para ver o antes → depois no circuito</span>
        </div>`
      : '';

    legendEl.innerHTML =
      drugBannerHtml +
      submodule.pathways
        .map((pw, idx) => {
        const override = overridesByName.get(pw.name) || null;
        if (pw.hiddenWhenBasal && !override) {
          return '';
        }
        const color = palette[pw.type] || '#38bdf8';
        const basalActKey = pw.activity || 'normal';
        const effectiveActKey = override?.newActivity || basalActKey;
        const baseTypeLabel = pw.typeLabel || PATHWAY_TYPE_LABELS[pw.type] || pw.type;
        const typeDesc = this.spoilerMask
          ? ''
          : override?.effectLabel
          ? `${baseTypeLabel} — ${override.effectLabel}`
          : baseTypeLabel;
        const labelText = this.spoilerMask
          ? `<span aria-hidden="true">••••••</span><span class="visually-hidden">Via neural ${idx + 1} oculta no modo sem spoiler</span>`
          : pw.name;
        const basalMeta = ACTIVITY_META[basalActKey] || ACTIVITY_META.normal;
        const effectiveMeta = ACTIVITY_META[effectiveActKey] || ACTIVITY_META.normal;
        const badgeHtml = override
          ? `<span class="activity-badge ${effectiveMeta.cssClass} is-modulated" title="${override.effectLabel}">${basalMeta.short} → ${effectiveActKey === 'normal' ? 'Normal' : effectiveMeta.short}</span>`
          : `<span class="activity-badge ${effectiveMeta.cssClass}">${effectiveMeta.short}</span>`;

        const isSelected = this.selectedPathwayIndex === idx;
        return `
          <button type="button" class="legend-item ${override ? 'is-modulated' : ''} ${isSelected ? 'is-selected' : ''}" data-pathway-idx="${idx}" title="${typeDesc}">
            <span class="legend-dot ${effectiveActKey === 'hyper' ? 'dot-hyper' : ''}" style="background:${color}; box-shadow: 0 0 8px ${color};"></span>
            <span class="legend-text">${labelText}</span>
            ${badgeHtml}
          </button>`;
      })
      .join('');

    legendEl.querySelectorAll('.legend-item').forEach((item) => {
      const pIdx = Number(item.dataset.pathwayIdx);
      item.addEventListener('click', () => {
        this.callbacks.onSelectPathway?.(pIdx);
      });
      item.addEventListener('mouseenter', () => {
        this.callbacks.onHoverFocus?.({ kind: 'pathway', pathwayIndex: pIdx });
      });
      item.addEventListener('mouseleave', () => {
        this.callbacks.onHoverFocus?.(null);
      });
    });
  }

  setSelectedPathwayUI(pathwayIndexOrNull) {
    this.selectedPathwayIndex =
      typeof pathwayIndexOrNull === 'number' && !Number.isNaN(pathwayIndexOrNull)
        ? pathwayIndexOrNull
        : null;
    this.rootEl.querySelectorAll('#pathway-legend .legend-item').forEach((btn) => {
      btn.classList.toggle('is-selected', Number(btn.dataset.pathwayIdx) === this.selectedPathwayIndex);
    });
  }

  setTouchLabelsHint(isTouch) {
    const hoverBtn = this.rootEl.querySelector('#labels-segmented [data-label-mode="hover"]');
    if (hoverBtn) {
      hoverBtn.textContent = isTouch ? 'Toque / Seleção' : 'Hover / Seleção';
    }
  }

  setMasteryHeatmapActiveUI(enabled) {
    this._masteryHeatmapActive = Boolean(enabled);
    const strip = this.rootEl.querySelector('#sidebar-mastery-strip');
    if (strip) {
      strip.hidden = !this._masteryHeatmapActive || this.spoilerMask;
    }
  }

  updateDailyReviewBadge({ totalDue = 0 } = {}) {
    const badge = this.rootEl.querySelector('#sidebar-daily-badge');
    if (!badge) return;
    if (totalDue > 0) {
      badge.textContent = `${totalDue} hoje`;
      badge.classList.add('has-due');
    } else {
      badge.textContent = 'Em dia';
      badge.classList.remove('has-due');
    }
  }

  updateExamsBadge({ wrongCount = 0, totalExams = 19, unitLabel = 'provas', buttonLabel = null } = {}) {
    const textEl = this.rootEl.querySelector('.sidebar-exams-text');
    if (textEl && buttonLabel) {
      textEl.textContent = buttonLabel;
    }
    const badge = this.rootEl.querySelector('#sidebar-exams-badge');
    if (!badge) return;
    if (wrongCount > 0) {
      badge.textContent = `${wrongCount} erro${wrongCount > 1 ? 's' : ''}`;
      badge.classList.add('has-errors');
    } else {
      badge.textContent = `${totalExams} ${unitLabel}`;
      badge.classList.remove('has-errors');
    }
  }

  dispose() {
    this._unsubMriDisclaimer?.();
    if (this._onDocClick) {
      document.removeEventListener('click', this._onDocClick);
      this._onDocClick = null;
    }
    this.rootEl.innerHTML = '';
  }
}
