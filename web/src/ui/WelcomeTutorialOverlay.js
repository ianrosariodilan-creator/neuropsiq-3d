import {
  iconArrowLeft,
  iconArrowRight,
  iconBookOpen,
  iconChecklist,
  iconClose,
  iconCompass,
  iconScalpelDissect,
} from './icons.js';
import { soundEngine } from '../utils/soundEngine.js';

const TOUR_STEPS = [
  {
    id: 'modes',
    targets: ['#top-mode-bar'],
    accentTargets: [],
    padding: 6,
    title: 'Três Modos Complementares',
    description:
      'Alterne no topo entre Bases Neuroanatômicas (5 eixos em camadas), Capítulos DSM-5-TR (circuitos clínicos dos transtornos) e Vídeos 3D (aulas narradas sincronizadas com o modelo).',
  },
  {
    id: 'viewport3d',
    targets: ['#viewport'],
    accentTargets: ['#viewport-dissect-dock'],
    padding: 4,
    title: 'Cérebro 3D & Bisturi Dissecar',
    description:
      'Arraste para girar, use a rolagem ou pinça para zoom e clique em qualquer estrutura ou via neural para inspecioná-la. Use o bisturi Dissecar na barra inferior para ocultar estruturas da frente (com Desfazer e Reiniciar).',
  },
  {
    id: 'modules_controls',
    targets: ['.quick-search-wrap', '#acc-modules', '#acc-scene-controls'],
    accentTargets: [],
    padding: 5,
    title: 'Módulos, Cortes 3D & Busca Rápida',
    description:
      'Na barra esquerda você escolhe o eixo ou capítulo clínico, ajusta opacidade e planos de corte do Córtex em Vidro e localiza qualquer estrutura, via ou fármaco na hora pela lupa ou pelo atalho Ctrl+Q.',
  },
  {
    id: 'mri',
    targets: ['#acc-mri'],
    accentTargets: [],
    padding: 5,
    title: 'Ressonância Magnética Sincronizada',
    description:
      'Ative cortes reais T1, T2 ou reconstrução Post-Mortem nos planos Axial, Coronal e Sagital — lado a lado (50/50) ou fatiando diretamente o interior do cérebro 3D.',
  },
  {
    id: 'inspector',
    targets: ['#inspector'],
    accentTargets: [],
    padding: 4,
    title: 'Aula Guiada, Estudo Ativo & Psicofármacos',
    description:
      'O painel direito traz a função clínica detalhada, o passo a passo da Aula Guiada, o treino Estudo Ativo (Sem Spoiler) para testar reconhecimento no 3D e o Simulador de Psicofármacos.',
  },
  {
    id: 'practice_review',
    targets: ['#btn-sidebar-exams', '#btn-sidebar-daily-review'],
    accentTargets: [],
    padding: 5,
    title: 'Prática Seccional, Flashcards & Revisão',
    description:
      'Resolva questões comentadas, pratique identificação em cortes de RM ("Qual estrutura é essa?" e "Aperte no alvo") e mantenha a retenção em dia com a Revisão Diária de 5 minutos.',
  },
];

function isVisibleRect(el) {
  if (!el) return null;
  const style = window.getComputedStyle(el);
  if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) {
    return null;
  }
  const rect = el.getBoundingClientRect();
  if (rect.width < 2 || rect.height < 2) return null;
  return rect;
}

function clamp(val, min, max) {
  if (max < min) return min;
  return Math.max(min, Math.min(max, val));
}

function clampRectToViewport(rect, pad = 6, vw = window.innerWidth, vh = window.innerHeight) {
  const x = clamp(rect.left - pad, 2, vw - 4);
  const y = clamp(rect.top - pad, 2, vh - 4);
  const right = clamp(rect.right + pad, x + 4, vw - 2);
  const bottom = clamp(rect.bottom + pad, y + 4, vh - 2);
  return { x, y, width: Math.max(4, right - x), height: Math.max(4, bottom - y) };
}

function computeUnionRect(rects) {
  if (!rects.length) return null;
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (const r of rects) {
    left = Math.min(left, r.left);
    top = Math.min(top, r.top);
    right = Math.max(right, r.right);
    bottom = Math.max(bottom, r.bottom);
  }
  return { left, top, right, bottom, width: right - left, height: bottom - top };
}

export class WelcomeTutorialOverlay {
  constructor(
    rootEl,
    {
      getHidePreference = () => false,
      onChangeHidePreference = () => {},
      onMarkSessionSeen = () => {},
      onCaptureLayout = () => null,
      onPrepareStep = () => {},
      onRestoreLayout = () => {},
    } = {}
  ) {
    this.rootEl = rootEl;
    this.getHidePreference = getHidePreference;
    this.onChangeHidePreference = onChangeHidePreference;
    this.onMarkSessionSeen = onMarkSessionSeen;
    this.onCaptureLayout = onCaptureLayout;
    this.onPrepareStep = onPrepareStep;
    this.onRestoreLayout = onRestoreLayout;

    this.isOpen = false;
    this.stage = 'welcome';
    this.stepIndex = 0;
    this.dontShowAgain = false;
    this._savedLayout = null;
    this._layoutCaptured = false;
    this._rafId = null;
    this._settleTimer = null;
    this._openSeq = 0;

    this._onKeyDown = (e) => {
      if (!this.isOpen) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        this.close();
        return;
      }
      if (this.stage === 'tour') {
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          e.stopPropagation();
          if (this.stepIndex < TOUR_STEPS.length - 1) {
            this.goToStep(this.stepIndex + 1);
          } else {
            this.close();
          }
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          e.stopPropagation();
          if (this.stepIndex > 0) {
            this.goToStep(this.stepIndex - 1);
          } else {
            this._returnToWelcome();
          }
        }
      }
    };

    this._onResizeOrScroll = () => {
      if (!this.isOpen || this.stage !== 'tour') return;
      this._scheduleGeometryUpdate();
    };

    document.addEventListener('keydown', this._onKeyDown, true);
    window.addEventListener('resize', this._onResizeOrScroll, { passive: true });
    window.addEventListener('scroll', this._onResizeOrScroll, { capture: true, passive: true });
  }

  open({ startStage = 'welcome' } = {}) {
    if (!this.rootEl) return;
    this._openSeq += 1;
    this.dontShowAgain = Boolean(this.getHidePreference());
    this.stage = startStage === 'tour' ? 'tour' : 'welcome';
    this.stepIndex = 0;
    this.isOpen = true;
    this.rootEl.hidden = false;

    if (this.stage === 'tour') {
      void this._enterTour();
    } else {
      this._renderWelcome();
    }
  }

  close({ silent = false } = {}) {
    if (!this.isOpen) return;
    if (!silent) {
      soundEngine.playUiClick();
    }
    this._openSeq += 1;
    this._cancelPendingGeometry();
    this.isOpen = false;
    this.onMarkSessionSeen?.();

    if (this._layoutCaptured) {
      const saved = this._savedLayout;
      this._savedLayout = null;
      this._layoutCaptured = false;
      this.onRestoreLayout?.(saved);
    }

    if (this.rootEl) {
      this.rootEl.hidden = true;
      this.rootEl.innerHTML = '';
      this.rootEl.classList.remove('is-tour-stage');
    }
  }

  dispose() {
    this._cancelPendingGeometry();
    document.removeEventListener('keydown', this._onKeyDown, true);
    window.removeEventListener('resize', this._onResizeOrScroll);
    window.removeEventListener('scroll', this._onResizeOrScroll, true);
    if (this.rootEl) {
      this.rootEl.hidden = true;
      this.rootEl.innerHTML = '';
      this.rootEl.classList.remove('is-tour-stage');
    }
    this.isOpen = false;
    this._savedLayout = null;
    this._layoutCaptured = false;
  }

  _cancelPendingGeometry() {
    if (this._rafId !== null) {
      window.cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
    if (this._settleTimer !== null) {
      window.clearTimeout(this._settleTimer);
      this._settleTimer = null;
    }
  }

  _setDontShowAgain(checked) {
    this.dontShowAgain = Boolean(checked);
    this.onChangeHidePreference?.(this.dontShowAgain);
  }

  async _enterTour() {
    const seq = this._openSeq;
    if (!this._layoutCaptured) {
      this._layoutCaptured = true;
      this._savedLayout = await Promise.resolve(this.onCaptureLayout?.());
    }
    if (!this.isOpen || seq !== this._openSeq) return;
    this.stage = 'tour';
    this.stepIndex = 0;
    this._renderTourStep();
  }

  _returnToWelcome() {
    soundEngine.playStepAdvance(-1);
    this._cancelPendingGeometry();
    this.stage = 'welcome';
    this._renderWelcome();
  }

  goToStep(nextIndex) {
    if (!this.isOpen) return;
    const prevIndex = this.stepIndex;
    const clamped = clamp(nextIndex, 0, TOUR_STEPS.length - 1);
    if (clamped !== prevIndex) {
      soundEngine.playStepAdvance(clamped > prevIndex ? 1 : -1);
    }
    this.stepIndex = clamped;
    this.stage = 'tour';
    this._renderTourStep();
  }

  _renderWelcome() {
    if (!this.rootEl) return;
    this.rootEl.classList.remove('is-tour-stage');
    const checkedAttr = this.dontShowAgain ? 'checked' : '';

    this.rootEl.innerHTML = `
      <div class="tutorial-welcome-backdrop">
        <div class="tutorial-welcome-card" role="dialog" aria-modal="true" aria-labelledby="welcome-tutorial-title">
          <div class="tutorial-welcome-head">
            <div>
              <div class="tutorial-kicker">${iconCompass({ size: 12 })} <span>Guia Rápido · NeuroPsiq 3D</span></div>
              <h2 id="welcome-tutorial-title">Bem-vindo ao NeuroPsiq 3D</h2>
            </div>
            <button type="button" class="tutorial-icon-close-btn" data-tutorial-close aria-label="Fechar tutorial" title="Fechar">
              ${iconClose({ size: 16 })}
            </button>
          </div>

          <p class="tutorial-welcome-lead">
            Explore neuroanatomia estereotáxica 3D (MNI152), cortes reais de Ressonância Magnética sincronizados e os circuitos clínicos do DSM-5-TR em um único ambiente de estudo.
          </p>

          <ul class="tutorial-feature-list">
            <li class="tutorial-feature-row">
              <span class="tutorial-feature-icon">${iconScalpelDissect({ size: 18 })}</span>
              <div>
                <strong>Exploração 3D, Bisturi Dissecar &amp; RM</strong>
                <span>Gire o modelo, remova estruturas da frente e compare fatias T1, T2 e Post-Mortem em tempo real.</span>
              </div>
            </li>
            <li class="tutorial-feature-row">
              <span class="tutorial-feature-icon">${iconBookOpen({ size: 16 })}</span>
              <div>
                <strong>Aula Guiada, Estudo Ativo &amp; Psicofármacos</strong>
                <span>Acompanhe explicações passo a passo, teste reconhecimento sem spoiler e simule intervenções clínicas.</span>
              </div>
            </li>
            <li class="tutorial-feature-row">
              <span class="tutorial-feature-icon">${iconChecklist({ size: 16 })}</span>
              <div>
                <strong>Prática Seccional, Flashcards &amp; Revisão Diária</strong>
                <span>Questões comentadas, identificação em cortes de RM e repetição espaçada de 5 minutos.</span>
              </div>
            </li>
          </ul>

          <div class="tutorial-welcome-footer">
            <label class="tutorial-dont-show-label">
              <input type="checkbox" id="welcome-tutorial-dont-show" class="tutorial-checkbox" ${checkedAttr} />
              <span>Não mostrar novamente nos próximos acessos</span>
            </label>
            <div class="tutorial-welcome-actions">
              <button type="button" class="tutorial-btn-secondary" data-tutorial-close>
                Explorar agora
              </button>
              <button type="button" class="tutorial-btn-primary" id="btn-tutorial-start-tour">
                <span>Fazer tour rápido (1 min)</span>
                ${iconArrowRight({ size: 15 })}
              </button>
            </div>
          </div>
        </div>
      </div>
    `;

    this.rootEl.querySelectorAll('[data-tutorial-close]').forEach((btn) => {
      btn.addEventListener('click', () => this.close());
    });
    this.rootEl.querySelector('#welcome-tutorial-dont-show')?.addEventListener('change', (e) => {
      soundEngine.playUiClick();
      this._setDontShowAgain(e.target.checked);
    });
    this.rootEl.querySelector('#btn-tutorial-start-tour')?.addEventListener('click', () => {
      soundEngine.playStepAdvance(1);
      void this._enterTour();
    });
  }

  _renderTourStep() {
    if (!this.rootEl) return;
    const step = TOUR_STEPS[this.stepIndex];
    if (!step) return;

    this.rootEl.classList.add('is-tour-stage');
    this.onPrepareStep?.(step.id);

    const total = TOUR_STEPS.length;
    const isFirst = this.stepIndex === 0;
    const isLast = this.stepIndex === total - 1;
    const checkedAttr = this.dontShowAgain ? 'checked' : '';
    const dotsHtml = TOUR_STEPS.map(
      (_s, idx) =>
        `<span class="tutorial-step-dot ${idx === this.stepIndex ? 'is-active' : idx < this.stepIndex ? 'is-done' : ''}"></span>`
    ).join('');

    this.rootEl.innerHTML = `
      <div class="tutorial-tour-shield" aria-hidden="true"></div>
      <svg class="tutorial-spotlight-svg" id="tutorial-spotlight-svg" aria-hidden="true"></svg>
      <div
        class="tutorial-tour-card"
        id="tutorial-tour-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="tutorial-step-title"
      >
        <div class="tutorial-tour-top">
          <div class="tutorial-step-meta">
            <span class="tutorial-step-counter">Passo ${this.stepIndex + 1} de ${total}</span>
            <div class="tutorial-step-dots" aria-hidden="true">${dotsHtml}</div>
          </div>
          <button type="button" class="tutorial-icon-close-btn" data-tutorial-close aria-label="Fechar tutorial" title="Fechar">
            ${iconClose({ size: 15 })}
          </button>
        </div>

        <h3 id="tutorial-step-title">${step.title}</h3>
        <p class="tutorial-tour-desc">${step.description}</p>

        <div class="tutorial-tour-footer">
          <label class="tutorial-dont-show-label is-compact">
            <input type="checkbox" id="tour-tutorial-dont-show" class="tutorial-checkbox" ${checkedAttr} />
            <span>Não mostrar novamente nos próximos acessos</span>
          </label>
          <div class="tutorial-tour-nav">
            <button type="button" class="tutorial-btn-secondary" id="btn-tutorial-prev">
              ${iconArrowLeft({ size: 14 })}
              <span>${isFirst ? 'Início' : 'Anterior'}</span>
            </button>
            <button type="button" class="tutorial-btn-primary" id="btn-tutorial-next">
              <span>${isLast ? 'Concluir' : 'Próximo'}</span>
              ${isLast ? '' : iconArrowRight({ size: 14 })}
            </button>
          </div>
        </div>
      </div>
    `;

    this.rootEl.querySelectorAll('[data-tutorial-close]').forEach((btn) => {
      btn.addEventListener('click', () => this.close());
    });
    this.rootEl.querySelector('#tour-tutorial-dont-show')?.addEventListener('change', (e) => {
      soundEngine.playUiClick();
      this._setDontShowAgain(e.target.checked);
    });
    this.rootEl.querySelector('#btn-tutorial-prev')?.addEventListener('click', () => {
      if (isFirst) {
        this._returnToWelcome();
      } else {
        this.goToStep(this.stepIndex - 1);
      }
    });
    this.rootEl.querySelector('#btn-tutorial-next')?.addEventListener('click', () => {
      if (isLast) {
        this.close();
      } else {
        this.goToStep(this.stepIndex + 1);
      }
    });

    this._scheduleGeometryUpdate();
    if (this._settleTimer !== null) window.clearTimeout(this._settleTimer);
    this._settleTimer = window.setTimeout(() => {
      this._settleTimer = null;
      if (this.isOpen && this.stage === 'tour') {
        this._positionTourCardAndCutouts();
      }
    }, 260);
  }

  _scheduleGeometryUpdate() {
    if (this._rafId !== null) window.cancelAnimationFrame(this._rafId);
    this._rafId = window.requestAnimationFrame(() => {
      this._rafId = null;
      if (this.isOpen && this.stage === 'tour') {
        this._positionTourCardAndCutouts();
      }
    });
  }

  _positionTourCardAndCutouts() {
    const step = TOUR_STEPS[this.stepIndex];
    const svgEl = this.rootEl?.querySelector('#tutorial-spotlight-svg');
    const cardEl = this.rootEl?.querySelector('#tutorial-tour-card');
    if (!step || !svgEl || !cardEl) return;

    const vw = window.innerWidth || 1440;
    const vh = window.innerHeight || 900;
    const pad = step.padding ?? 6;

    const targetRects = [];
    for (const sel of step.targets || []) {
      const el = document.querySelector(sel);
      const r = isVisibleRect(el);
      if (r) targetRects.push(r);
    }

    const accentRects = [];
    for (const sel of step.accentTargets || []) {
      const el = document.querySelector(sel);
      const r = isVisibleRect(el);
      if (r) accentRects.push(r);
    }

    const maskCutouts = targetRects.map((r) => clampRectToViewport(r, pad, vw, vh));
    const accentCutouts = accentRects.map((r) => clampRectToViewport(r, 6, vw, vh));

    svgEl.setAttribute('viewBox', `0 0 ${vw} ${vh}`);
    svgEl.setAttribute('width', String(vw));
    svgEl.setAttribute('height', String(vh));

    const maskRectsHtml = maskCutouts
      .map(
        (c) =>
          `<rect x="${c.x}" y="${c.y}" width="${c.width}" height="${c.height}" rx="10" ry="10" fill="black" />`
      )
      .join('');

    const strokesHtml = maskCutouts
      .map(
        (c) =>
          `<rect class="tutorial-cutout-stroke" x="${c.x}" y="${c.y}" width="${c.width}" height="${c.height}" rx="10" ry="10" />`
      )
      .join('');

    const accentStrokesHtml = accentCutouts
      .map(
        (c) =>
          `<rect class="tutorial-cutout-stroke is-accent-subtarget" x="${c.x}" y="${c.y}" width="${c.width}" height="${c.height}" rx="10" ry="10" />`
      )
      .join('');

    svgEl.innerHTML = `
      <defs>
        <mask id="tutorial-spotlight-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="${vw}" height="${vh}">
          <rect x="0" y="0" width="${vw}" height="${vh}" fill="white" />
          ${maskRectsHtml}
        </mask>
      </defs>
      <rect x="0" y="0" width="${vw}" height="${vh}" fill="rgba(4, 8, 18, 0.76)" mask="url(#tutorial-spotlight-mask)" />
      ${strokesHtml}
      ${accentStrokesHtml}
    `;

    // Measure card after resetting explicit position
    cardEl.style.left = '';
    cardEl.style.right = '';
    cardEl.style.top = '';
    cardEl.style.bottom = '';
    const cardRect = cardEl.getBoundingClientRect();
    const cardW = cardRect.width || Math.min(380, vw - 24);
    const cardH = cardRect.height || 240;

    const union = computeUnionRect(targetRects);

    if (vw < 900) {
      const anchorTop =
        step.id === 'inspector' ||
        step.id === 'viewport3d' ||
        (union && (union.top + union.bottom) * 0.5 > vh * 0.5);
      cardEl.style.left = '12px';
      cardEl.style.right = '12px';
      if (anchorTop) {
        cardEl.style.top = '12px';
      } else {
        cardEl.style.bottom = '12px';
      }
      return;
    }

    const sidebarRect = isVisibleRect(document.querySelector('#sidebar'));
    const inspectorRect = isVisibleRect(document.querySelector('#inspector'));
    const viewportRect = isVisibleRect(document.querySelector('#viewport'));
    let left = Math.round((vw - cardW) * 0.5);
    let top = Math.round((vh - cardH) * 0.5);

    if (step.id === 'modes' && union) {
      left = Math.round(clamp((union.left + union.right) * 0.5 - cardW * 0.5, 16, vw - cardW - 16));
      top = Math.round(clamp(union.bottom + 16, 16, vh - cardH - 16));
    } else if (step.id === 'viewport3d' && viewportRect) {
      const fitsLeft = viewportRect.left - cardW - 14 >= 12;
      if (fitsLeft) {
        left = Math.round(Math.max(12, viewportRect.left - cardW - 14));
      } else if (sidebarRect) {
        left = Math.round(clamp(sidebarRect.right + 16, 16, vw - cardW - 16));
      } else {
        left = 18;
      }
      top = Math.round(clamp((vh - cardH) * 0.5, 16, vh - cardH - 16));
    } else if (
      (step.id === 'modules_controls' || step.id === 'mri' || step.id === 'practice_review') &&
      union
    ) {
      const anchorRight = sidebarRect ? Math.max(sidebarRect.right, union.right) : union.right;
      left = Math.round(clamp(anchorRight + 16, 16, vw - cardW - 16));
      const idealTop =
        step.id === 'modules_controls'
          ? union.top + 48
          : (union.top + union.bottom) * 0.5 - cardH * 0.5;
      top = Math.round(clamp(idealTop, 16, vh - cardH - 16));
    } else if (step.id === 'inspector' && (inspectorRect || union)) {
      const refRect = inspectorRect || union;
      left = Math.round(clamp(refRect.left - cardW - 16, 16, vw - cardW - 16));
      top = Math.round(clamp((vh - cardH) * 0.5, 16, vh - cardH - 16));
    }

    cardEl.style.left = `${left}px`;
    cardEl.style.top = `${top}px`;
  }
}
