import { STRUCTURE_COLORS } from '../viewer/materials.js';
import { iconAlert, iconClose, iconImage, iconVolumeOn } from './icons.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
import {
  MRI_DISCLAIMER_SHORT,
  dismissNormalMriDisclaimerForSession,
  getMriDisclaimerState,
  hasSeenFirstVideoMri,
  isMriDisclaimerPlaying,
  isNormalMriDisclaimerDismissed,
  isVideoMriAudioMutedForever,
  subscribeMriDisclaimerState,
} from '../utils/mriClinicalDisclaimer.js';

function hexToRgb(intHex) {
  return [(intHex >> 16) & 255, (intHex >> 8) & 255, intHex & 255];
}

function getLayerDrawPriority(layer) {
  const ids = Object.values(layer?.ids || {});
  if (ids.some((id) => String(id).startsWith('hcp_'))) return 40;
  if (ids.some((id) => String(id).startsWith('r2_lobe_'))) return 10;
  if (
    ids.some(
      (id) =>
        String(id).startsWith('r2_') ||
        String(id).startsWith('r3_') ||
        String(id).startsWith('r4_') ||
        String(id).startsWith('r5_')
    )
  ) {
    return 20;
  }
  return 30; // core nuclei (CerebrA / CIT168 / AAN)
}

/**
 * 2D Radiological MRI Slice Panel rendered alongside the 3D brain in `Lado a Lado (50/50)` mode.
 * Supports Axial, Coronal, and Sagittal views (MNI152 2009b/c 0.5 mm T1w & T2w),
 * mouse-wheel slice scrolling, hover structure ID, and colored contour overlays.
 */
export class MriSplitView {
  constructor(rootEl, { onWheelSlice, onSetSlice, onToggleContour, onSelectStructure, onCloseMri } = {}) {
    this.rootEl = rootEl;
    this.onWheelSlice = onWheelSlice;
    this.onSetSlice = onSetSlice;
    this.onToggleContour = onToggleContour;
    this.onSelectStructure = onSelectStructure;
    this.onCloseMri = onCloseMri;

    this.showContours = true;
    this.showLabels = true;
    this.spoilerMask = false;
    this.lastRenderState = null;
    this.contextMode = 'normal';
    this.firstVideoExposureActive = false;
    this.videoDisclaimerHandlers = null;
    this._touchDragState = null;
    this._suppressNextClick = false;

    this.offscreen = document.createElement('canvas');
    this.offCtx = this.offscreen.getContext('2d', { willReadFrequently: true });

    this._renderShell();
    this._bindEvents();
    this._unsubMriDisclaimer = subscribeMriDisclaimerState((state) => {
      this._renderDisclaimerFooter(state);
    });
  }

  _renderShell() {
    this.rootEl.innerHTML = `
      <div class="mri-panel-header">
        <div class="mri-badges">
          <span class="pill pill-accent" id="mri-badge-mod">RM T1</span>
          <span class="pill pill-neutral" id="mri-badge-plane">Axial</span>
          <span class="mri-coord-readout" id="mri-coord-readout">Z = 0 mm</span>
        </div>
        <div class="mri-header-actions">
          <label class="mri-contour-toggle" title="Exibir contornos coloridos sobre a fatia">
            <input type="checkbox" id="mri-toggle-contour" checked />
            <span>Contornos</span>
          </label>
          <label class="mri-contour-toggle" title="Exibir fichas com nomes anatômicos apontando para as estruturas visíveis nesta fatia">
            <input type="checkbox" id="mri-toggle-labels" checked />
            <span>Rótulos</span>
          </label>
          <button type="button" id="btn-mri-close" class="mri-close-pane-btn" title="Fechar Ressonância Magnética" aria-label="Fechar Ressonância Magnética">
            ${iconClose({ size: 13 })}
            <span>Fechar</span>
          </button>
        </div>
      </div>

      <div class="mri-canvas-stage" id="mri-canvas-stage">
        <canvas id="mri-2d-canvas" tabindex="0" role="img" aria-label="Fatia de ressonância magnética 2D. Use as setas para navegar entre fatias."></canvas>
        <div class="mri-label-overlay-root" id="mri-label-overlay">
          <svg class="label-leaders-svg mri-leaders-svg" id="mri-leaders-svg"></svg>
          <div class="label-badges-layer mri-badges-layer" id="mri-badges-layer"></div>
        </div>
        <div class="mri-orient mri-orient-top" id="mri-orient-top">A</div>
        <div class="mri-orient mri-orient-bottom" id="mri-orient-bottom">P</div>
        <div class="mri-orient mri-orient-left" id="mri-orient-left">D</div>
        <div class="mri-orient mri-orient-right" id="mri-orient-right">E</div>
        <div class="mri-hover-pill" id="mri-2d-hover" hidden></div>
      </div>

      <div class="mri-slice-scrubber-bar" id="mri-slice-scrubber-bar">
        <button type="button" class="mri-slice-step-btn" id="btn-mri-slice-prev" aria-label="Fatia anterior" title="Fatia anterior">−</button>
        <input type="range" class="mri-inline-slice-slider" id="mri-inline-slice-slider" min="-76" max="86" value="0" step="1" aria-label="Navegar fatia da ressonância magnética" />
        <button type="button" class="mri-slice-step-btn" id="btn-mri-slice-next" aria-label="Próxima fatia" title="Próxima fatia">+</button>
      </div>

      <div class="mri-panel-footer">
        <div class="bases-ai-postmortem-note mri-split-ai-note" id="mri-postmortem-split-note" role="note" hidden>
          <span class="ai-note-icon" aria-hidden="true">${iconImage({ size: 14 })}</span>
          <div class="ai-note-text">
            <strong>Corte Post-Mortem criado com Inteligência Artificial</strong>
            <span>Textura macroscópica sintetizada por IA sobre a RM T1 MNI152 (0,5 mm) com alinhamento estereotáxico preservado.</span>
          </div>
        </div>
        <div class="mri-clinical-disclaimer-strip" id="mri-clinical-disclaimer-strip" role="note"></div>
        <span id="mri-footer-note">MNI152 ICBM 2009c (0,5 mm) · Convenção radiológica · Use o scroll para navegar</span>
      </div>
    `;

    this.canvas = this.rootEl.querySelector('#mri-2d-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.stageEl = this.rootEl.querySelector('#mri-canvas-stage');
    this.leadersSvgEl = this.rootEl.querySelector('#mri-leaders-svg');
    this.badgesLayerEl = this.rootEl.querySelector('#mri-badges-layer');
    this.hoverEl = this.rootEl.querySelector('#mri-2d-hover');
    this.sliceSliderEl = this.rootEl.querySelector('#mri-inline-slice-slider');
    this.disclaimerStripEl = this.rootEl.querySelector('#mri-clinical-disclaimer-strip');
    this.aiPostmortemNoteEl = this.rootEl.querySelector('#mri-postmortem-split-note');
    this._renderDisclaimerFooter();
  }

  setContextMode(mode) {
    this.contextMode = mode === 'video' ? 'video' : 'normal';
    this._renderDisclaimerFooter();
  }

  setFirstVideoExposureActive(flag) {
    this.firstVideoExposureActive = Boolean(flag);
    this._renderDisclaimerFooter();
  }

  setVideoDisclaimerHandlers(handlers) {
    this.videoDisclaimerHandlers = handlers || null;
  }

  _renderDisclaimerFooter(state = getMriDisclaimerState()) {
    const el = this.disclaimerStripEl;
    if (!el) return;

    const playing = state?.playing ?? isMriDisclaimerPlaying();
    const normalDismissed = state?.normalDismissed ?? isNormalMriDisclaimerDismissed();
    const videoFirstSeen = state?.videoFirstSeen ?? hasSeenFirstVideoMri();
    const videoMutedForever = state?.videoMutedForever ?? isVideoMriAudioMutedForever();

    if (this.contextMode === 'normal') {
      if (normalDismissed) {
        el.hidden = true;
        el.innerHTML = '';
        return;
      }
      el.hidden = false;
      el.innerHTML = `
        <div class="mri-disclaimer-line">
          <span class="mri-disclaimer-icon" aria-hidden="true">${iconAlert({ size: 14 })}</span>
          <span class="mri-disclaimer-strong">${MRI_DISCLAIMER_SHORT}</span>
          <span class="mri-disclaimer-sep" aria-hidden="true">·</span>
          <span class="mri-disclaimer-sub">Atlas anatômico normal (MNI152)</span>
        </div>
        <div class="mri-disclaimer-actions-row">
          <button type="button" class="mri-disclaimer-dismiss-btn" data-mri-dismiss-session>Não mostrar novamente</button>
        </div>
      `;
      return;
    }

    // Modo 'video': faixa sempre visível sob a RM
    el.hidden = false;
    const headerLine = `
      <div class="mri-disclaimer-line">
        <span class="mri-disclaimer-icon" aria-hidden="true">${iconAlert({ size: 14 })}</span>
        <span class="mri-disclaimer-strong">${MRI_DISCLAIMER_SHORT}</span>
        <span class="mri-disclaimer-sep" aria-hidden="true">·</span>
        <span class="mri-disclaimer-sub">Atlas anatômico normal (MNI152)</span>
      </div>
    `;

    if (videoMutedForever) {
      el.innerHTML = headerLine;
      return;
    }

    const audioBtnHtml = `
      <button type="button" class="mri-disclaimer-audio-btn ${playing ? 'is-playing' : ''}" data-mri-video-audio-toggle aria-pressed="${playing ? 'true' : 'false'}">
        <span aria-hidden="true">${iconVolumeOn({ size: 13 })}</span>
        <span class="mri-disclaimer-audio-label">${playing ? 'Pausar aviso' : 'Ouvir aviso'}</span>
      </button>
    `;

    if (this.firstVideoExposureActive) {
      el.innerHTML = `
        ${headerLine}
        <div class="mri-disclaimer-first-note">
          Vídeo pausado para aviso clínico inicial. Na próxima RM você poderá marcar "Não tocar esse áudio novamente".
        </div>
        <div class="mri-disclaimer-actions-row">
          ${audioBtnHtml}
        </div>
      `;
      return;
    }

    if (videoFirstSeen) {
      el.innerHTML = `
        ${headerLine}
        <div class="mri-disclaimer-actions-row">
          ${audioBtnHtml}
          <button type="button" class="mri-disclaimer-dismiss-btn" data-mri-video-mute-forever>Não tocar esse áudio novamente</button>
        </div>
      `;
      return;
    }

    el.innerHTML = `
      ${headerLine}
      <div class="mri-disclaimer-actions-row">
        ${audioBtnHtml}
      </div>
    `;
  }

  setSpoilerMask(masked) {
    this.spoilerMask = Boolean(masked);
    const labelCb = this.rootEl.querySelector('#mri-toggle-labels');
    if (labelCb) {
      labelCb.disabled = this.spoilerMask;
    }
    if (this.spoilerMask) {
      if (this.hoverEl) this.hoverEl.hidden = true;
      this._clearCalloutLabels();
    } else if (!this.rootEl.hidden && this.lastRenderState) {
      this.render(this.lastRenderState);
    }
  }

  _clearCalloutLabels() {
    if (this.leadersSvgEl) this.leadersSvgEl.innerHTML = '';
    if (this.badgesLayerEl) this.badgesLayerEl.innerHTML = '';
  }

  _relaxColumn(list, minY, maxY, minGap) {
    if (list.length === 0) return;
    list.sort((a, b) => a.ly - b.ly);

    list[0].ly = Math.max(minY, list[0].ly);
    for (let i = 1; i < list.length; i++) {
      list[i].ly = Math.max(list[i].ly, list[i - 1].ly + minGap);
    }

    const last = list.length - 1;
    list[last].ly = Math.min(maxY, list[last].ly);
    for (let i = last - 1; i >= 0; i--) {
      list[i].ly = Math.min(list[i].ly, list[i + 1].ly - minGap);
    }

    if (list[0].ly < minY) {
      list[0].ly = minY;
      for (let i = 1; i < list.length; i++) {
        list[i].ly = Math.max(list[i].ly, list[i - 1].ly + Math.max(18, minGap - 3));
      }
    }
  }

  _bindEvents() {
    this.rootEl.querySelector('#mri-toggle-contour').addEventListener('change', (e) => {
      this.showContours = e.target.checked;
      this.onToggleContour?.(this.showContours);
      if (this.lastRenderState) {
        this.render(this.lastRenderState);
      }
    });

    this.rootEl.querySelector('#mri-toggle-labels')?.addEventListener('change', (e) => {
      this.showLabels = e.target.checked;
      if (this.lastRenderState) {
        this.render(this.lastRenderState);
      }
    });

    this.rootEl.querySelector('#btn-mri-close')?.addEventListener('click', () => {
      this.onCloseMri?.();
    });

    this.disclaimerStripEl?.addEventListener('click', (e) => {
      const target = e.target instanceof Element ? e.target : null;
      if (!target) return;
      if (target.closest('[data-mri-dismiss-session]')) {
        e.stopPropagation();
        dismissNormalMriDisclaimerForSession();
        return;
      }
      if (target.closest('[data-mri-video-audio-toggle]')) {
        e.stopPropagation();
        this.videoDisclaimerHandlers?.onToggleAudio?.();
        return;
      }
      if (target.closest('[data-mri-video-mute-forever]')) {
        e.stopPropagation();
        this.videoDisclaimerHandlers?.onMuteForever?.();
      }
    });

    this.rootEl.querySelector('#btn-mri-slice-prev')?.addEventListener('click', () => {
      this.onWheelSlice?.(-1);
    });
    this.rootEl.querySelector('#btn-mri-slice-next')?.addEventListener('click', () => {
      this.onWheelSlice?.(1);
    });
    this.sliceSliderEl?.addEventListener('input', (e) => {
      const nextMm = Number(e.target.value);
      if (this.onSetSlice) {
        this.onSetSlice(nextMm);
      } else if (typeof this.lastRenderState?.sliceMm === 'number') {
        this.onWheelSlice?.(nextMm - this.lastRenderState.sliceMm);
      }
    });

    this.stageEl.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const delta = e.deltaY > 0 ? -1 : 1;
        this.onWheelSlice?.(delta);
      },
      { passive: false }
    );

    this.stageEl.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch') return;
      this._touchDragState = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        lastStepY: e.clientY,
        moved: false,
      };
    });

    this.stageEl.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'touch' || !this._touchDragState || this._touchDragState.pointerId !== e.pointerId) {
        return;
      }
      const totalMove = Math.hypot(e.clientX - this._touchDragState.startX, e.clientY - this._touchDragState.startY);
      if (totalMove > 8) {
        this._touchDragState.moved = true;
      }
      const dy = this._touchDragState.lastStepY - e.clientY;
      const steps = Math.trunc(dy / 4);
      if (steps !== 0) {
        this._touchDragState.lastStepY -= steps * 4;
        this.onWheelSlice?.(steps);
      }
    });

    const endTouchDrag = (e) => {
      if (e.pointerType !== 'touch' || !this._touchDragState || this._touchDragState.pointerId !== e.pointerId) {
        return;
      }
      if (this._touchDragState.moved) {
        this._suppressNextClick = true;
        window.setTimeout(() => {
          this._suppressNextClick = false;
        }, 120);
      }
      this._touchDragState = null;
    };
    this.stageEl.addEventListener('pointerup', endTouchDrag);
    this.stageEl.addEventListener('pointercancel', endTouchDrag);

    this.canvas.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      const sid = this._pickStructureAt(e.clientX, e.clientY);
      if (!sid) {
        this.hoverEl.hidden = true;
        this.canvas.style.cursor = 'crosshair';
        return;
      }
      const label = this.spoilerMask
        ? 'Estrutura ??? (Sem Spoiler)'
        : this.lastRenderState?.structureNameOverrides?.[sid] ||
          this.lastRenderState?.centroids?.[sid]?.name ||
          sid;
      this.hoverEl.textContent = label;
      this.hoverEl.hidden = false;
      this.canvas.style.cursor = 'pointer';
    });

    this.canvas.addEventListener('pointerleave', () => {
      this.hoverEl.hidden = true;
    });

    this.canvas.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
        e.preventDefault();
        this.onWheelSlice?.(1);
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
        e.preventDefault();
        this.onWheelSlice?.(-1);
      } else if (e.key === 'PageUp') {
        e.preventDefault();
        this.onWheelSlice?.(5);
      } else if (e.key === 'PageDown') {
        e.preventDefault();
        this.onWheelSlice?.(-5);
      }
    });

    this.canvas.addEventListener('click', (e) => {
      if (this._suppressNextClick) {
        this._suppressNextClick = false;
        return;
      }
      const sid = this._pickStructureAt(e.clientX, e.clientY);
      if (sid) {
        const label = this.spoilerMask
          ? 'Estrutura ??? (Sem Spoiler)'
          : this.lastRenderState?.structureNameOverrides?.[sid] ||
            this.lastRenderState?.centroids?.[sid]?.name ||
            sid;
        this.hoverEl.textContent = label;
        this.hoverEl.hidden = false;
        this.onSelectStructure?.(sid);
      } else {
        this.hoverEl.hidden = true;
      }
    });

    this._ro = new ResizeObserver(() => {
      if (!this.rootEl.hidden && this.lastRenderState) {
        this.render(this.lastRenderState);
      }
    });
    this._ro.observe(this.stageEl);
  }

  _resolveLayers({ segSheets, segData, segIds, segLayers }) {
    if (Array.isArray(segLayers) && segLayers.length > 0) {
      return segLayers.map((layer) => ({
        sheetData:
          segSheets?.[layer.sheet] ||
          (layer.sheet === 'seg_bases' ? segSheets?.seg_bases || segData : null) ||
          (layer.sheet === 'seg' ? segData : null),
        channel: layer.channel ?? 0,
        ids: layer.ids || {},
      }));
    }
    if (segData && segIds) {
      return [{ sheetData: segData, channel: 0, ids: segIds }];
    }
    return [];
  }

  _getDrawOrder(layers) {
    return layers
      .map((layer, index) => ({ index, priority: getLayerDrawPriority(layer) }))
      .sort((a, b) => a.priority - b.priority || a.index - b.index)
      .map((entry) => entry.index);
  }

  _pickStructureAt(clientX, clientY) {
    const st = this.lastRenderState;
    if (!st || !st.planeMeta) return null;
    const layers = this._resolveLayers(st);
    if (layers.length === 0) return null;
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    const nx = (clientX - rect.left) / rect.width;
    const ny = (clientY - rect.top) / rect.height;
    if (nx < 0 || nx > 1 || ny < 0 || ny > 1) return null;

    const { planeMeta, sliceIndex, activeStructureIds, focusedStructureIds } = st;
    const segCols = planeMeta.seg_cols ?? planeMeta.cols;
    const segTw = planeMeta.seg_tile_w ?? planeMeta.tile_w;
    const segTh = planeMeta.seg_tile_h ?? planeMeta.tile_h;
    // Radiological horizontal flip on all 3 planes (R on left for axial/coronal; A on left for sagittal)
    const tx = Math.min(segTw - 1, Math.max(0, Math.floor((1.0 - nx) * segTw)));
    const ty = Math.min(segTh - 1, Math.max(0, Math.floor(ny * segTh)));

    const col = sliceIndex % segCols;
    const row = Math.floor(sliceIndex / segCols);
    const sx = col * segTw + tx;
    const sy = row * segTh + ty;

    const pickOrder = this._getDrawOrder(layers).reverse();
    const isAllowed = (sid) =>
      Boolean(sid) && (!activeStructureIds || activeStructureIds.has(sid));

    // Check focused structures first if any are highlighted on top
    if (focusedStructureIds && focusedStructureIds.size > 0) {
      for (const li of pickOrder) {
        const layer = layers[li];
        if (!layer.sheetData) continue;
        const val = layer.sheetData.data[(sy * layer.sheetData.width + sx) * 4 + layer.channel];
        if (!val) continue;
        const sid = layer.ids[String(val)];
        if (isAllowed(sid) && focusedStructureIds.has(sid)) return sid;
      }
    }

    for (const li of pickOrder) {
      const layer = layers[li];
      if (!layer.sheetData) continue;
      const val = layer.sheetData.data[(sy * layer.sheetData.width + sx) * 4 + layer.channel];
      if (!val) continue;
      const sid = layer.ids[String(val)];
      if (isAllowed(sid)) return sid;
    }
    return null;
  }

  setVisible(visible) {
    this.rootEl.hidden = !visible;
    if (!visible) {
      this.hoverEl.hidden = true;
      this._clearCalloutLabels();
    }
  }

  setShowContours(checked) {
    this.showContours = checked;
    const cb = this.rootEl.querySelector('#mri-toggle-contour');
    if (cb) cb.checked = checked;
  }

  render(state) {
    this.lastRenderState = state;
    const {
      modality,
      plane,
      planeMeta,
      sliceIndex,
      localIndex = null,
      sliceMm,
      sheetImage,
      segData = null,
      segIds = null,
      segSheets = null,
      segLayers = null,
      activeStructureIds,
      focusedStructureIds = null,
      selectedStructureId = null,
      structureNameOverrides = null,
      centroids = null,
      brightness = 1.0,
      contrast = 1.0,
    } = state;

    if (!planeMeta || !sheetImage) return;

    // Update header & radiological orientation markers
    this.rootEl.querySelector('#mri-badge-mod').textContent =
      modality === 'postmortem'
        ? plane === 'axial'
          ? 'Post-Mortem (IA)'
          : 'Post-Mortem (Py)'
        : modality === 't2'
          ? 'RM T2'
          : 'RM T1';
    if (this.aiPostmortemNoteEl) {
      this.aiPostmortemNoteEl.hidden = modality !== 'postmortem';
      const titleEl = this.aiPostmortemNoteEl.querySelector('strong');
      const descEl = this.aiPostmortemNoteEl.querySelector('span:not(.ai-note-icon)');
      if (titleEl && descEl) {
        if (plane === 'axial') {
          titleEl.textContent = 'Corte Post-Mortem criado com Inteligência Artificial';
          descEl.textContent =
            'Textura macroscópica sintetizada por IA sobre a RM T1 MNI152 (0,5 mm) com alinhamento estereotáxico preservado.';
        } else {
          titleEl.textContent = 'Corte Post-Mortem Sintético (Multi-Tecido Python)';
          descEl.textContent =
            'Coloração multi-tecido 3D calculada em Python sobre a RM T1/T2 MNI152 (0,5 mm) e parcelações CerebrA/CIT168 (calibrada pela referência de IA).';
        }
      }
    }
    const planeLabel = plane === 'axial' ? 'Axial' : plane === 'coronal' ? 'Coronal' : 'Sagital';
    this.rootEl.querySelector('#mri-badge-plane').textContent = planeLabel;
    const axisChar = plane === 'axial' ? 'Z' : plane === 'coronal' ? 'Y' : 'X';
    const sign = sliceMm > 0 ? '+' : '';
    this.rootEl.querySelector('#mri-coord-readout').textContent = `${axisChar} = ${sign}${sliceMm} mm`;

    if (this.sliceSliderEl) {
      this.sliceSliderEl.min = String(planeMeta.min_mm);
      this.sliceSliderEl.max = String(planeMeta.max_mm);
      this.sliceSliderEl.value = String(sliceMm);
      this.sliceSliderEl.setAttribute('aria-valuetext', `${planeLabel}, ${sign}${sliceMm} milímetros`);
    }
    if (this.canvas) {
      const modText =
        modality === 'postmortem' ? 'Post-Mortem' : modality === 't2' ? 'RM T2' : 'RM T1';
      this.canvas.setAttribute(
        'aria-label',
        `${modText}, plano ${planeLabel}, coordenada ${axisChar} igual a ${sign}${sliceMm} milímetros. Use as setas ou PageUp/PageDown para mudar de fatia.`
      );
    }

    const topEl = this.rootEl.querySelector('#mri-orient-top');
    const botEl = this.rootEl.querySelector('#mri-orient-bottom');
    const leftEl = this.rootEl.querySelector('#mri-orient-left');
    const rightEl = this.rootEl.querySelector('#mri-orient-right');
    const noteEl = this.rootEl.querySelector('#mri-footer-note');

    if (plane === 'axial') {
      topEl.textContent = 'A';
      botEl.textContent = 'P';
      leftEl.textContent = 'D';
      rightEl.textContent = 'E';
      noteEl.textContent = 'MNI152 ICBM 2009c (0,5 mm) · Convenção radiológica · Use o scroll para navegar';
    } else if (plane === 'coronal') {
      topEl.textContent = 'S';
      botEl.textContent = 'I';
      leftEl.textContent = 'D';
      rightEl.textContent = 'E';
      noteEl.textContent = 'MNI152 ICBM 2009c (0,5 mm) · Convenção radiológica · Use o scroll para navegar';
    } else {
      topEl.textContent = 'S';
      botEl.textContent = 'I';
      leftEl.textContent = 'A';
      rightEl.textContent = 'P';
      const hemiText = sliceMm < 0 ? 'Hemisfério Esquerdo' : sliceMm > 0 ? 'Hemisfério Direito' : 'Linha Média';
      noteEl.textContent = `${hemiText} (Anterior à esquerda) · Scroll navega fatias`;
    }

    const stageW = Math.max(120, this.stageEl.clientWidth - 28);
    const stageH = Math.max(120, this.stageEl.clientHeight - 28);
    const aspect = planeMeta.phys_w / planeMeta.phys_h;

    let drawW = stageW;
    let drawH = drawW / aspect;
    if (drawH > stageH) {
      drawH = stageH;
      drawW = drawH * aspect;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.style.width = `${Math.round(drawW)}px`;
    this.canvas.style.height = `${Math.round(drawH)}px`;
    this.canvas.width = Math.round(drawW * dpr);
    this.canvas.height = Math.round(drawH * dpr);

    const tileIdx = localIndex ?? sliceIndex;
    const col = tileIdx % planeMeta.cols;
    const row = Math.floor(tileIdx / planeMeta.cols);
    const sx = col * planeMeta.tile_w;
    const sy = row * planeMeta.tile_h;
    const tw = planeMeta.tile_w;
    const th = planeMeta.tile_h;

    const ctx = this.ctx;
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, drawW, drawH);

    // Radiological horizontal flip
    ctx.translate(drawW, 0);
    ctx.scale(-1, 1);
    ctx.imageSmoothingEnabled = true;
    ctx.filter = `brightness(${Math.round(brightness * 100)}%) contrast(${Math.round(contrast * 100)}%)`;
    ctx.drawImage(sheetImage, sx, sy, tw, th, 0, 0, drawW, drawH);
    ctx.filter = 'none';

    const segLayersResolved = this._resolveLayers({ segSheets, segData, segIds, segLayers });
    if (this.showContours && segLayersResolved.length > 0) {
      const segCols = planeMeta.seg_cols ?? planeMeta.cols;
      const segTw = planeMeta.seg_tile_w ?? tw;
      const segTh = planeMeta.seg_tile_h ?? th;
      const segCol = sliceIndex % segCols;
      const segRow = Math.floor(sliceIndex / segCols);
      this._drawContours(ctx, {
        layers: segLayersResolved,
        activeStructureIds,
        focusedStructureIds,
        sx: segCol * segTw,
        sy: segRow * segTh,
        tw: segTw,
        th: segTh,
        drawW,
        drawH,
      });
    }

    ctx.restore();

    const segCols = planeMeta.seg_cols ?? planeMeta.cols;
    const segTw = planeMeta.seg_tile_w ?? tw;
    const segTh = planeMeta.seg_tile_h ?? th;
    const segCol = sliceIndex % segCols;
    const segRow = Math.floor(sliceIndex / segCols);

    this._updateCalloutLabels({
      layers: segLayersResolved,
      activeStructureIds,
      focusedStructureIds,
      selectedStructureId,
      structureNameOverrides,
      centroids,
      sx: segCol * segTw,
      sy: segRow * segTh,
      tw: segTw,
      th: segTh,
      drawW,
      drawH,
    });
  }

  _updateCalloutLabels({
    layers,
    activeStructureIds,
    focusedStructureIds,
    selectedStructureId,
    structureNameOverrides,
    centroids,
    sx,
    sy,
    tw,
    th,
    drawW,
    drawH,
  }) {
    if (!this.leadersSvgEl || !this.badgesLayerEl) return;
    if (!this.showLabels || this.spoilerMask || !layers || layers.length === 0) {
      this._clearCalloutLabels();
      return;
    }

    const stageW = this.stageEl?.clientWidth || 1;
    const stageH = this.stageEl?.clientHeight || 1;
    const canvasLeft = this.canvas?.offsetLeft ?? Math.max(0, (stageW - drawW) * 0.5);
    const canvasTop = this.canvas?.offsetTop ?? Math.max(0, (stageH - drawH) * 0.5);

    this.leadersSvgEl.setAttribute('viewBox', `0 0 ${stageW} ${stageH}`);

    // Collect per-structure samples split into displayed left (nx < 0.5) and right (nx >= 0.5) halves
    const statsBySid = new Map();
    const step = 2;
    for (const layer of layers) {
      if (!layer.sheetData) continue;
      const src = layer.sheetData.data;
      const sw = layer.sheetData.width;
      const ch = layer.channel;
      const idMap = layer.ids || {};

      for (let y = 0; y < th; y += step) {
        const rowOff = (sy + y) * sw + sx;
        const ny = (y + 0.5) / th;
        for (let x = 0; x < tw; x += step) {
          const val = src[(rowOff + x) * 4 + ch];
          if (!val) continue;
          const sid = idMap[String(val)];
          if (!sid) continue;
          if (activeStructureIds && !activeStructureIds.has(sid)) continue;

          // Match radiological horizontal flip: ctx.translate(drawW, 0); ctx.scale(-1, 1);
          const nx = 1.0 - (x + 0.5) / tw;
          let rec = statsBySid.get(sid);
          if (!rec) {
            rec = {
              sid,
              left: { count: 0, sumX: 0, sumY: 0, pts: [] },
              right: { count: 0, sumX: 0, sumY: 0, pts: [] },
            };
            statsBySid.set(sid, rec);
          }
          const bucket = nx < 0.5 ? rec.left : rec.right;
          bucket.count += 1;
          bucket.sumX += nx;
          bucket.sumY += ny;
          bucket.pts.push([nx, ny]);
        }
      }
    }

    const pickSnapAnchor = (bucket) => {
      const meanX = bucket.sumX / bucket.count;
      const meanY = bucket.sumY / bucket.count;
      let best = bucket.pts[0];
      let bestD2 = Infinity;
      for (const pt of bucket.pts) {
        const dx = pt[0] - meanX;
        const dy = pt[1] - meanY;
        const d2 = dx * dx + dy * dy;
        if (d2 < bestD2) {
          bestD2 = d2;
          best = pt;
        }
      }
      return best;
    };

    // Build candidates sorted by area (descending) so side-balancing spreads bilateral structures evenly
    const allStats = Array.from(statsBySid.values())
      .map((rec) => {
        const isPriority =
          rec.sid === selectedStructureId || Boolean(focusedStructureIds?.has(rec.sid));
        const maxSide = Math.max(rec.left.count, rec.right.count);
        const total = rec.left.count + rec.right.count;
        return { rec, isPriority, maxSide, total };
      })
      .filter((entry) => entry.maxSide >= 4 || (entry.isPriority && entry.total >= 1))
      .sort((a, b) => {
        if (a.isPriority !== b.isPriority) return a.isPriority ? -1 : 1;
        return b.total - a.total;
      });

    if (allStats.length === 0) {
      this._clearCalloutLabels();
      return;
    }

    const leftCol = [];
    const rightCol = [];

    for (const entry of allStats) {
      const { rec, isPriority } = entry;
      const hasL = rec.left.count >= (isPriority ? 1 : 4);
      const hasR = rec.right.count >= (isPriority ? 1 : 4);
      let side = 'left';
      if (hasL && hasR) {
        if (rec.left.count > rec.right.count * 2.2) {
          side = 'left';
        } else if (rec.right.count > rec.left.count * 2.2) {
          side = 'right';
        } else {
          side = leftCol.length <= rightCol.length ? 'left' : 'right';
        }
      } else if (hasR) {
        side = 'right';
      } else {
        side = 'left';
      }

      const bucket = side === 'left' ? rec.left : rec.right;
      const [anchorNx, anchorNy] = pickSnapAnchor(bucket);
      const ax = canvasLeft + anchorNx * drawW;
      const ay = canvasTop + anchorNy * drawH;
      const displayName = structureNameOverrides?.[rec.sid] || centroids?.[rec.sid]?.name || rec.sid;
      const item = {
        sid: rec.sid,
        displayName,
        ax,
        ay,
        ly: ay,
        area: bucket.count,
        isSelected: rec.sid === selectedStructureId,
        isFocused:
          rec.sid === selectedStructureId || Boolean(focusedStructureIds?.has(rec.sid)),
      };
      if (side === 'left') leftCol.push(item);
      else rightCol.push(item);
    }

    const minY = 26;
    const maxY = Math.max(minY + 48, stageH - 28);
    const minGap = 24;
    const maxSlots = Math.max(4, Math.floor((maxY - minY) / minGap));

    const capCol = (col) => {
      if (col.length <= maxSlots) return col;
      const priority = col.filter((c) => c.isSelected || c.isFocused);
      const normal = col
        .filter((c) => !(c.isSelected || c.isFocused))
        .sort((a, b) => b.area - a.area);
      const keep = [...priority, ...normal.slice(0, Math.max(0, maxSlots - priority.length))];
      return keep;
    };

    const leftFinal = capCol(leftCol);
    const rightFinal = capCol(rightCol);

    this._relaxColumn(leftFinal, minY, maxY, minGap);
    this._relaxColumn(rightFinal, minY, maxY, minGap);

    this._clearCalloutLabels();
    const svgFrag = document.createDocumentFragment();
    const badgeFrag = document.createDocumentFragment();

    const createEntries = (col, side) => {
      const rendered = [];
      for (const rec of col) {
        const badgeEl = document.createElement('button');
        badgeEl.type = 'button';
        badgeEl.className = `brain-label-badge mri-label-badge ${
          side === 'left' ? 'align-right' : 'align-left'
        }${rec.isFocused ? ' is-focused' : ''}${rec.isSelected ? ' is-selected' : ''}`;
        badgeEl.dataset.mriSid = rec.sid;
        badgeEl.setAttribute('aria-pressed', String(Boolean(rec.isSelected)));
        badgeEl.textContent = rec.displayName;
        badgeEl.style.top = `${rec.ly.toFixed(1)}px`;
        badgeEl.style.left = side === 'left' ? '160px' : `${Math.max(12, stageW - 160).toFixed(1)}px`;
        badgeEl.addEventListener('click', (ev) => {
          ev.stopPropagation();
          this.onSelectStructure?.(rec.sid);
        });
        badgeFrag.appendChild(badgeEl);

        const lineEl = document.createElementNS(SVG_NS, 'polyline');
        lineEl.setAttribute('class', `leader-line${rec.isFocused ? ' is-focused' : ''}`);
        svgFrag.appendChild(lineEl);

        const dotEl = document.createElementNS(SVG_NS, 'circle');
        dotEl.setAttribute('class', `leader-dot${rec.isFocused ? ' is-focused' : ''}`);
        dotEl.setAttribute('r', '2.5');
        dotEl.setAttribute('cx', rec.ax.toFixed(1));
        dotEl.setAttribute('cy', rec.ay.toFixed(1));
        svgFrag.appendChild(dotEl);

        rendered.push({ rec, side, badgeEl, lineEl });
      }
      return rendered;
    };

    const allRendered = [
      ...createEntries(leftFinal, 'left'),
      ...createEntries(rightFinal, 'right'),
    ];

    this.leadersSvgEl.appendChild(svgFrag);
    this.badgesLayerEl.appendChild(badgeFrag);

    // Measure actual badge widths and clamp strictly inside #mri-canvas-stage
    for (const { rec, side, badgeEl, lineEl } of allRendered) {
      const badgeW = badgeEl.offsetWidth || 120;
      const edgePad = 8;
      const gapFromBrain = 18;
      let lx;
      if (side === 'left') {
        const preferred = Math.min(rec.ax - gapFromBrain, stageW * 0.28);
        lx = Math.max(badgeW + edgePad, Math.min(stageW * 0.45, preferred));
      } else {
        const preferred = Math.max(rec.ax + gapFromBrain, stageW * 0.72);
        lx = Math.min(stageW - badgeW - edgePad, Math.max(stageW * 0.55, preferred));
      }
      const elbowX = side === 'left' ? lx + 10 : lx - 10;
      badgeEl.style.left = `${lx.toFixed(1)}px`;
      lineEl.setAttribute(
        'points',
        `${rec.ax.toFixed(1)},${rec.ay.toFixed(1)} ${elbowX.toFixed(1)},${rec.ly.toFixed(1)} ${lx.toFixed(1)},${rec.ly.toFixed(1)}`
      );
    }
  }

  _drawContours(
    ctx,
    { layers, activeStructureIds, focusedStructureIds, sx, sy, tw, th, drawW, drawH }
  ) {
    if (this.offscreen.width !== tw || this.offscreen.height !== th) {
      this.offscreen.width = tw;
      this.offscreen.height = th;
    }
    const overlayImg = this.offCtx.createImageData(tw, th);
    const out = overlayImg.data;
    const hasFocus = Boolean(focusedStructureIds && focusedStructureIds.size > 0);
    const drawOrder = this._getDrawOrder(layers);

    const prepared = drawOrder.map((li) => {
      const layer = layers[li];
      const unfocusedColors = new Map();
      const focusedColors = new Map();
      if (layer.sheetData) {
        for (const [idxStr, sid] of Object.entries(layer.ids)) {
          if (activeStructureIds && !activeStructureIds.has(sid)) continue;
          const colorHex = STRUCTURE_COLORS[sid] ?? 0x38bdf8;
          const rgb = hexToRgb(colorHex);
          const idxNum = Number(idxStr);
          if (hasFocus && focusedStructureIds.has(sid)) {
            focusedColors.set(idxNum, rgb);
          } else {
            unfocusedColors.set(idxNum, rgb);
          }
        }
      }
      return { layer, unfocusedColors, focusedColors };
    });

    const paintPass = (layer, colorMap, edgeAlpha, fillAlpha) => {
      if (!layer.sheetData || colorMap.size === 0) return false;
      const src = layer.sheetData.data;
      const sw = layer.sheetData.width;
      const ch = layer.channel;
      const getLabel = (x, y) => {
        if (x < 0 || x >= tw || y < 0 || y >= th) return 0;
        return src[((sy + y) * sw + (sx + x)) * 4 + ch];
      };
      let painted = false;
      for (let y = 0; y < th; y++) {
        for (let x = 0; x < tw; x++) {
          const lbl = getLabel(x, y);
          if (!lbl) continue;
          const rgb = colorMap.get(lbl);
          if (!rgb) continue;
          const isEdge =
            getLabel(x - 1, y) !== lbl ||
            getLabel(x + 1, y) !== lbl ||
            getLabel(x, y - 1) !== lbl ||
            getLabel(x, y + 1) !== lbl;
          const p = (y * tw + x) * 4;
          out[p] = rgb[0];
          out[p + 1] = rgb[1];
          out[p + 2] = rgb[2];
          out[p + 3] = isEdge ? edgeAlpha : fillAlpha;
          painted = true;
        }
      }
      return painted;
    };

    let anyPainted = false;
    const baseEdgeAlpha = hasFocus ? 145 : 235;
    const baseFillAlpha = hasFocus ? 26 : 58;
    for (const item of prepared) {
      if (paintPass(item.layer, item.unfocusedColors, baseEdgeAlpha, baseFillAlpha)) {
        anyPainted = true;
      }
    }
    if (hasFocus) {
      for (const item of prepared) {
        if (paintPass(item.layer, item.focusedColors, 255, 80)) {
          anyPainted = true;
        }
      }
    }

    if (!anyPainted) return;
    this.offCtx.putImageData(overlayImg, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.offscreen, 0, 0, tw, th, 0, 0, drawW, drawH);
  }

  dispose() {
    this._ro?.disconnect();
    this._unsubMriDisclaimer?.();
  }
}
