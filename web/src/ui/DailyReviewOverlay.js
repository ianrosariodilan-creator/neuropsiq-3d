import { resolveAsset } from '../utils/assets.js';
import {
  buildDailyReviewQueue,
  getDailyReviewSummary,
  getGlobalStructureMasteryMap,
  getNextSrsIntervalDays,
  recordBasesFlashcardOutcome,
  recordBasesQuestionAnswer,
  recordExamQuestionAnswer,
  recordStructureSrsReview,
} from '../utils/studyProgress.js';
import { renderCircuitWatermarkHtml } from './circuitWatermark.js';
import {
  iconActivity,
  iconBrainGrid,
  iconCalendarCheck,
  iconCheck,
  iconChevronRight,
  iconClose,
  iconRotateCcw,
} from './icons.js';
import { soundEngine } from '../utils/soundEngine.js';
import {
  announcePolite,
  applyPostRenderFocus,
  canUseRunnerArrowStep,
  captureFocusedControlSelector,
  describe2dSliceZone,
  describeRasTopography,
  shouldIgnoreGlobalShortcut,
  wireOptionListKeyboard,
  wireRovingFocusGroup,
} from '../utils/a11y.js';

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatParagraphsHtml(text) {
  return String(text || '')
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${escapeHtml(p)}</p>`)
    .join('');
}

function normalizeQuestionOptions(q) {
  if (Array.isArray(q?.options)) {
    return q.options.map((opt) => ({
      letter: String(opt?.letter || '').toUpperCase(),
      text: opt?.text || '',
    }));
  }
  if (q?.options && typeof q.options === 'object') {
    return ['A', 'B', 'C', 'D'].map((letter) => ({
      letter,
      text: q.options[letter] || '',
    }));
  }
  return [];
}

export class DailyReviewOverlay {
  constructor(
    rootEl,
    {
      onActivate3dTarget,
      onClear3dTarget,
      onViewDsmIn3D,
      onProgressChanged,
      onOpenChange,
      onClose,
      getMasteryHeatmapEnabled,
      onToggleMasteryHeatmap,
    } = {}
  ) {
    this.rootEl = rootEl;
    this.onActivate3dTarget = onActivate3dTarget;
    this.onClear3dTarget = onClear3dTarget;
    this.onViewDsmIn3D = onViewDsmIn3D;
    this.onProgressChanged = onProgressChanged;
    this.onOpenChange = onOpenChange;
    this.onClose = onClose;
    this.getMasteryHeatmapEnabled = getMasteryHeatmapEnabled || (() => false);
    this.onToggleMasteryHeatmap = onToggleMasteryHeatmap;

    this.datasets = {};
    this.isOpen = false;
    this.is3dPeek = false;
    this.queue = [];
    this.currentIndex = 0;
    this.completedCount = 0;
    this.hitsCount = 0;
    this.slicePhotoModality = 'opt3'; // 't1' | 'opt3'
    this.sliceViewMode = 'photo'; // 'photo' | 'both' | 'diagram'
    this.itemState = {
      revealed: false,
      answered: false,
      selectedLetter: null,
      isCorrect: null,
    };

    this._onKeyDown = (e) => {
      if (!this.isOpen || document.querySelector('dialog:modal')) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        this.close();
        return;
      }
      const item = this.queue[this.currentIndex];
      if (!item) return;
      const key = (e.key || '').toLowerCase();

      if (
        canUseRunnerArrowStep(e) &&
        e.key === 'ArrowRight' &&
        (item.kind === 'dsm_question' || item.kind === 'bases_question') &&
        this.itemState.answered
      ) {
        e.preventDefault();
        this._advance();
        return;
      }

      if (shouldIgnoreGlobalShortcut(e)) return;

      if (item.kind === 'structure3d') {
        if (!this.itemState.revealed && (key === 'r' || e.code === 'Space')) {
          e.preventDefault();
          this.rootEl.querySelector('#btn-daily-reveal-3d')?.click();
        } else if (this.itemState.revealed && (key === '1' || key === '2')) {
          e.preventDefault();
          this.rootEl.querySelector(key === '1' ? '#btn-daily-3d-hit' : '#btn-daily-3d-miss')?.click();
        }
      } else if (item.kind === 'bases_flashcard') {
        if (!this.itemState.revealed && (key === 'r' || e.code === 'Space')) {
          e.preventDefault();
          this.rootEl.querySelector('#btn-daily-fc-reveal')?.click();
        } else if (this.itemState.revealed && (key === '1' || key === '2')) {
          e.preventDefault();
          this.rootEl.querySelector(key === '1' ? '#btn-daily-fc-hit' : '#btn-daily-fc-miss')?.click();
        }
      } else if (item.kind === 'dsm_question' || item.kind === 'bases_question') {
        const isMental = item.question?.type === 'mental';
        if (isMental) {
          if (!this.itemState.revealed && !this.itemState.answered && (key === 'r' || e.code === 'Space')) {
            e.preventDefault();
            this.rootEl.querySelector('#btn-daily-reveal-mental')?.click();
          } else if (this.itemState.revealed && !this.itemState.answered && (key === '1' || key === '2')) {
            e.preventDefault();
            this.rootEl.querySelector(key === '1' ? '#btn-daily-bmental-hit' : '#btn-daily-bmental-miss')?.click();
          }
        } else if (!this.itemState.answered && (key === 'a' || key === 'b' || key === 'c' || key === 'd' || key === '1' || key === '2' || key === '3' || key === '4')) {
          const idxMap = { a: 0, b: 1, c: 2, d: 3, 1: 0, 2: 1, 3: 2, 4: 3 };
          const sel = item.kind === 'dsm_question' ? '.exam-opt-btn[data-daily-letter]' : '.exam-opt-btn[data-daily-bletter]';
          const btns = this.rootEl.querySelectorAll(sel);
          const targetBtn = btns[idxMap[key]];
          if (targetBtn) {
            e.preventDefault();
            targetBtn.click();
          }
        }
        if (key === 'n' && this.itemState.answered) {
          e.preventDefault();
          this.rootEl.querySelector('#btn-daily-next')?.click();
        }
      }
    };
    document.addEventListener('keydown', this._onKeyDown);
  }

  setDatasets(datasets = {}) {
    this.datasets = { ...this.datasets, ...datasets };
  }

  open({ includeNewStructures = false } = {}) {
    this.queue = buildDailyReviewQueue({
      ...this.datasets,
      includeNewStructures,
      maxItems: 15,
    });
    this.currentIndex = 0;
    this.completedCount = 0;
    this.hitsCount = 0;
    this._resetItemState();
    this.isOpen = true;
    this.rootEl.hidden = false;
    this.rootEl.setAttribute('role', 'dialog');
    this.rootEl.setAttribute('aria-label', 'Revisão Diária de 5 minutos');
    this._syncCurrentItemVisuals();
    this._render();
  }

  close() {
    if (!this.isOpen && this.rootEl.hidden) return;
    this.isOpen = false;
    this.is3dPeek = false;
    this.queue = [];
    this.rootEl.hidden = true;
    this.rootEl.classList.remove('is-3d-peek');
    this.rootEl.innerHTML = '';
    this.onClear3dTarget?.();
    this.onOpenChange?.({ isOpen: false, is3dPeek: false });
    this.onClose?.();
  }

  dispose() {
    document.removeEventListener('keydown', this._onKeyDown);
    this.close();
  }

  _resetItemState() {
    this.slicePhotoModality = Math.random() < 0.5 ? 't1' : 'opt3';
    this.sliceViewMode = 'photo';
    this.itemState = {
      revealed: false,
      answered: false,
      selectedLetter: null,
      isCorrect: null,
    };
  }

  _syncCurrentItemVisuals() {
    const item = this.queue[this.currentIndex] || null;
    const is3d = Boolean(item && item.kind === 'structure3d');
    this.is3dPeek = is3d;
    this.rootEl.classList.toggle('is-3d-peek', is3d);
    this.onOpenChange?.({ isOpen: this.isOpen, is3dPeek: is3d });

    if (is3d) {
      this.onActivate3dTarget?.(item, { revealed: this.itemState.revealed });
    } else {
      this.onClear3dTarget?.();
    }
  }

  _advance() {
    if (this.currentIndex + 1 < this.queue.length) {
      this.currentIndex += 1;
      this._resetItemState();
      this._syncCurrentItemVisuals();
      this._render({ focusTarget: '#daily-item-heading' });
      announcePolite(`Item ${this.currentIndex + 1} de ${this.queue.length}.`);
    } else {
      this.currentIndex = this.queue.length;
      this._resetItemState();
      this._syncCurrentItemVisuals();
      this._render({ focusTarget: '#daily-results-heading' });
      const pct = Math.round((this.hitsCount / Math.max(1, this.completedCount)) * 100);
      announcePolite(`Revisão concluída: ${this.hitsCount} de ${this.completedCount} acertos (${pct}%).`);
    }
  }

  _renderMasteryHeatmapBar({ compact = false } = {}) {
    const enabled = Boolean(this.getMasteryHeatmapEnabled?.());
    const allIds = Object.keys(this.datasets.centroids || {}).filter(
      (id) => id !== 'cortex_glass' && id !== 'brainstem_ref'
    );
    const masteryMap = getGlobalStructureMasteryMap(allIds);
    let mastered = 0;
    let due = 0;
    let unstudied = 0;
    for (const status of masteryMap.values()) {
      if (status === 'mastered') mastered += 1;
      else if (status === 'due') due += 1;
      else unstudied += 1;
    }

    return `
      <div class="daily-mastery-panel ${compact ? 'is-compact' : ''}">
        <div class="daily-mastery-head">
          <label class="daily-mastery-toggle" for="daily-toggle-mastery-heatmap">
            <input type="checkbox" id="daily-toggle-mastery-heatmap" ${enabled ? 'checked' : ''} />
            <span class="daily-mastery-title">${iconBrainGrid({ size: 15 })} Mapa de Domínio 3D</span>
          </label>
          <span class="daily-mastery-state ${enabled ? 'is-on' : ''}">${enabled ? 'Ativo no 3D' : 'Colorir cérebro 3D'}</span>
        </div>
        <div class="daily-mastery-legend">
          <span class="mastery-legend-item"><i class="mastery-dot is-mastered"></i>Dominada (${mastered})</span>
          <span class="mastery-legend-item"><i class="mastery-dot is-due"></i>Revisar Hoje (${due})</span>
          <span class="mastery-legend-item"><i class="mastery-dot is-unstudied"></i>Não Estudada (${unstudied})</span>
        </div>
        ${
          !compact
            ? `<button type="button" id="btn-daily-open-heatmap-3d" class="daily-mastery-view-btn">
                ${iconBrainGrid({ size: 14 })} Ver Mapa no Cérebro 3D
              </button>`
            : ''
        }
      </div>
    `;
  }

  _renderShell(innerHtml, { title = 'Revisão Diária (5 min)', subtitle = 'Repetição espaçada integrada (3D + Questões + RM)' } = {}) {
    this.rootEl.setAttribute('aria-modal', this.is3dPeek ? 'false' : 'true');
    if (this.is3dPeek) {
      this.rootEl.innerHTML = `
        <div class="exam-peek-bar">
          <div class="exam-peek-info">
            <strong>${escapeHtml(title)}</strong>
            <span>Item ${this.currentIndex + 1} de ${this.queue.length} · Identifique a estrutura destacada no 3D</span>
          </div>
          <div class="exam-peek-actions">
            <button type="button" id="btn-daily-close" class="exam-close-btn">${iconClose({ size: 14 })} Sair</button>
          </div>
        </div>
        <div class="daily-peek-dock">
          ${innerHtml}
          ${this._renderMasteryHeatmapBar({ compact: true })}
        </div>
      `;
    } else {
      this.rootEl.innerHTML = `
        ${renderCircuitWatermarkHtml({ variant: 'overlay' })}
        <div class="exam-modal-card">
          <div class="exam-modal-header">
            <div>
              <div class="exam-modal-kicker">${iconCalendarCheck({ size: 13 })} ${escapeHtml(subtitle)}</div>
              <h2>${escapeHtml(title)}</h2>
            </div>
            <button type="button" id="btn-daily-close" class="exam-close-btn">${iconClose({ size: 14 })} Fechar</button>
          </div>
          <div class="exam-scroll-body">
            ${this._renderMasteryHeatmapBar({ compact: false })}
            ${innerHtml}
          </div>
        </div>
      `;
    }

    this.rootEl.querySelector('#btn-daily-close')?.addEventListener('click', () => {
      this.close();
    });
    this.rootEl.querySelector('#daily-toggle-mastery-heatmap')?.addEventListener('change', (e) => {
      this.onToggleMasteryHeatmap?.(Boolean(e.target.checked), { ensureStructures: Boolean(e.target.checked) });
      const stateBadge = this.rootEl.querySelector('.daily-mastery-state');
      if (stateBadge) {
        stateBadge.textContent = e.target.checked ? 'Ativo no 3D' : 'Colorir cérebro 3D';
        stateBadge.classList.toggle('is-on', Boolean(e.target.checked));
      }
    });
    this.rootEl.querySelector('#btn-daily-open-heatmap-3d')?.addEventListener('click', () => {
      this.onToggleMasteryHeatmap?.(true, { ensureStructures: true });
      this.close();
    });
  }

  _render({ focusTarget = null } = {}) {
    if (!this.isOpen) return;

    const autoRestoreSelector = !focusTarget ? captureFocusedControlSelector(this.rootEl) : null;

    if (this.queue.length === 0) {
      const summary = getDailyReviewSummary();
      this._renderShell(
        `
          <div class="daily-summary-grid">
            <div class="daily-stat-card">
              <div class="daily-stat-val">${summary.dueStructuresCount}</div>
              <div class="daily-stat-label">Estruturas 3D pendentes</div>
            </div>
            <div class="daily-stat-card">
              <div class="daily-stat-val">${summary.wrongDsmCount}</div>
              <div class="daily-stat-label">Questões DSM-5-TR erradas</div>
            </div>
            <div class="daily-stat-card">
              <div class="daily-stat-val">${summary.wrongBasesCount + summary.wrongFlashcardCount}</div>
              <div class="daily-stat-label">Pranchas / Flashcards RM</div>
            </div>
          </div>
          <div id="daily-results-heading" class="exam-feedback-banner is-correct" tabindex="-1">
            <div class="exam-feedback-status">
              <strong>${iconCheck({ size: 15 })} Revisão em dia!</strong>
              <span>Você não tem pendências vencidas no momento.</span>
            </div>
          </div>
          <div class="daily-review-actions">
            <button type="button" id="btn-daily-train-new" class="exam-primary-btn">
              ${iconActivity({ size: 14 })} Treinar +5 estruturas novas no 3D
            </button>
            <button type="button" id="btn-daily-done-close" class="mini-btn">Voltar ao Atlas</button>
          </div>
        `,
        { title: 'Revisão Diária em Dia' }
      );
      this.rootEl.querySelector('#btn-daily-train-new')?.addEventListener('click', () => {
        this.open({ includeNewStructures: true });
      });
      this.rootEl.querySelector('#btn-daily-done-close')?.addEventListener('click', () => {
        this.close();
      });
      applyPostRenderFocus(this.rootEl, focusTarget || autoRestoreSelector);
      return;
    }

    if (this.currentIndex >= this.queue.length) {
      const pct = Math.round((this.hitsCount / Math.max(1, this.completedCount)) * 100);
      this._renderShell(
        `
          <div id="daily-results-heading" class="exam-feedback-banner is-correct" tabindex="-1">
            <div class="exam-feedback-status">
              <strong>${iconCheck({ size: 15 })} Sessão de Revisão Concluída</strong>
              <span>${this.hitsCount} de ${this.completedCount} acertos (${pct}%)</span>
            </div>
          </div>
          <p class="inspector-lead" style="margin-top:12px;">
            As estruturas dominadas avançaram automaticamente na escada de repetição espaçada (1d → 3d → 7d → 15d → 30d), e os itens com erro foram reagendados.
          </p>
          <div class="daily-review-actions">
            <button type="button" id="btn-daily-more-new" class="exam-primary-btn">
              ${iconRotateCcw({ size: 14 })} Nova Rodada / Estruturas Novas
            </button>
            <button type="button" id="btn-daily-finish-close" class="mini-btn">Concluir e Voltar ao 3D</button>
          </div>
        `,
        { title: 'Revisão Concluída' }
      );
      this.rootEl.querySelector('#btn-daily-more-new')?.addEventListener('click', () => {
        this.open({ includeNewStructures: true });
      });
      this.rootEl.querySelector('#btn-daily-finish-close')?.addEventListener('click', () => {
        this.close();
      });
      applyPostRenderFocus(this.rootEl, focusTarget || autoRestoreSelector);
      return;
    }

    const item = this.queue[this.currentIndex];
    if (item.kind === 'structure3d') {
      this._renderStructure3dItem(item);
    } else if (item.kind === 'dsm_question') {
      this._renderDsmQuestionItem(item);
    } else if (item.kind === 'bases_question') {
      this._renderBasesQuestionItem(item);
    } else if (item.kind === 'bases_flashcard') {
      this._renderBasesFlashcardItem(item);
    }
    applyPostRenderFocus(this.rootEl, focusTarget || autoRestoreSelector);
  }

  _renderStructure3dItem(item) {
    const nextDays = getNextSrsIntervalDays(item.sid, true);
    const contextName = item.context?.submodule?.label || 'Exploração Anatômica';
    const bodyHtml = !this.itemState.revealed
      ? `
        <div class="daily-peek-card">
          <div class="daily-peek-meta">
            <span class="pill pill-accent">Estrutura 3D · ${escapeHtml(contextName)}</span>
            <span class="exam-counter-pill">${this.currentIndex + 1} / ${this.queue.length}</span>
          </div>
          <p id="daily-item-heading" class="daily-peek-prompt" tabindex="-1">Qual é o nome anatômico da estrutura destacada com <strong>???</strong> no cérebro 3D?</p>
          <div class="daily-review-actions">
            <button type="button" id="btn-daily-reveal-3d" class="exam-primary-btn">Revelar Resposta</button>
          </div>
        </div>
      `
      : `
        <div id="daily-revealed-box" class="daily-peek-card" tabindex="-1">
          <div class="daily-peek-meta">
            <span class="pill pill-accent">${escapeHtml(item.atlas)}</span>
            <span class="exam-counter-pill">${this.currentIndex + 1} / ${this.queue.length}</span>
          </div>
          <h3 class="daily-peek-answer">${escapeHtml(item.name)}</h3>
          <div class="daily-review-actions">
            <button type="button" id="btn-daily-3d-miss" class="exam-primary-btn is-danger">Revisar Amanhã</button>
            <button type="button" id="btn-daily-3d-hit" class="exam-primary-btn is-success">Dominada (Próxima em ${nextDays}d)</button>
          </div>
        </div>
      `;

    this._renderShell(bodyHtml, { title: 'Revisão 3D — Estrutura Agendada' });

    this.rootEl.querySelector('#btn-daily-reveal-3d')?.addEventListener('click', () => {
      this.itemState.revealed = true;
      this.onActivate3dTarget?.(item, { revealed: true });
      announcePolite(`Estrutura revelada: ${item.name}. Pressione 1 para Dominada ou 2 para Revisar amanhã.`);
      this._render({ focusTarget: '#daily-revealed-box' });
    });

    const grade3d = (hit) => {
      if (hit) soundEngine.playAnswerCorrect();
      else soundEngine.playAnswerWrong();
      recordStructureSrsReview(item.sid, hit, item.subId);
      this.completedCount += 1;
      if (hit) this.hitsCount += 1;
      this.onProgressChanged?.();
      this._advance();
    };

    this.rootEl.querySelector('#btn-daily-3d-miss')?.addEventListener('click', () => grade3d(false));
    this.rootEl.querySelector('#btn-daily-3d-hit')?.addEventListener('click', () => grade3d(true));
  }

  _renderDsmQuestionItem(item) {
    const q = item.question;
    const { answered, selectedLetter, isCorrect } = this.itemState;
    const optionsHtml = normalizeQuestionOptions(q)
      .map(({ letter, text }, optIdx) => {
        const cls = ['exam-opt-wrap'];
        if (answered) {
          if (q.correctOption === letter) cls.push('is-correct-choice');
          else if (selectedLetter === letter) cls.push('is-wrong-choice');
        }
        const suffix = answered
          ? q.correctOption === letter && selectedLetter === letter
            ? ' — Sua resposta, correta'
            : q.correctOption === letter
            ? ' — Gabarito correto'
            : selectedLetter === letter
            ? ' — Sua resposta, incorreta'
            : ''
          : '';
        return `
          <div class="${cls.join(' ')}">
            <button type="button" class="exam-opt-btn" data-daily-letter="${letter}" aria-label="${escapeHtml(`Alternativa ${letter}: ${text}${suffix}`)}" ${answered ? 'aria-disabled="true"' : `aria-keyshortcuts="${letter} ${optIdx + 1}"`}>
              <span class="exam-opt-letter" aria-hidden="true">${letter}</span>
              <span class="exam-opt-text">${escapeHtml(text)}</span>
            </button>
          </div>
        `;
      })
      .join('');

    const has3dLink =
      (q.focusStructureIds?.length > 0) ||
      Boolean(q.focusPathwayName) ||
      Boolean(q.focusSubmoduleId);

    const feedbackHtml = answered
      ? `
        <div id="daily-feedback-banner" class="exam-feedback-banner ${isCorrect ? 'is-correct' : 'is-wrong'}" role="status" tabindex="-1">
          <div class="exam-feedback-status">
            <strong>${isCorrect ? 'Correta — removida do Caderno de Erros' : `Incorreta — Gabarito: ${escapeHtml(q.correctOption)}`}</strong>
          </div>
        </div>
        <div class="exam-justification-box">
          <div class="exam-just-heading">Comentário Clínico</div>
          <div class="exam-just-body">${formatParagraphsHtml(q.justification || q.explanation || '')}</div>
        </div>
        <div class="daily-review-actions">
          ${has3dLink ? '<button type="button" id="btn-daily-view-3d" class="mini-btn">Ver Circuito no 3D</button>' : ''}
          <button type="button" id="btn-daily-next" class="exam-primary-btn">Próximo Item ${iconChevronRight({ size: 14 })}</button>
        </div>
      `
      : '';

    this._renderShell(
      `
        <div class="exam-runner-head-right" style="margin-bottom:10px;">
          <span class="pill pill-accent">${escapeHtml(item.exam?.title || 'DSM-5-TR')}</span>
          <span class="exam-counter-pill">Item ${this.currentIndex + 1} de ${this.queue.length}</span>
        </div>
        <h3 id="daily-item-heading" class="visually-hidden" tabindex="-1">Item ${this.currentIndex + 1} de ${this.queue.length}</h3>
        <div class="exam-q-stem">${formatParagraphsHtml(q.stem)}</div>
        <div class="exam-options-list" role="group" aria-labelledby="daily-item-heading">${optionsHtml}</div>
        ${feedbackHtml}
      `
    );

    wireOptionListKeyboard(this.rootEl.querySelector('.exam-options-list'), {
      optionSelector: '.exam-opt-btn',
    });

    this.rootEl.querySelectorAll('.exam-opt-btn[data-daily-letter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (this.itemState.answered) return;
        const letter = btn.dataset.dailyLetter;
        const ok = letter === q.correctOption;
        if (ok) soundEngine.playAnswerCorrect();
        else soundEngine.playAnswerWrong();
        recordExamQuestionAnswer({
          examId: null,
          questionId: q.id,
          selectedLetter: letter,
          isCorrect: ok,
          isDynamicSession: true,
          removeWrongOnCorrect: true,
        });
        this.itemState = {
          revealed: true,
          answered: true,
          selectedLetter: letter,
          isCorrect: ok,
        };
        this.completedCount += 1;
        if (ok) this.hitsCount += 1;
        announcePolite(ok ? `Resposta ${letter} correta.` : `Resposta ${letter} incorreta. Gabarito: ${q.correctOption}.`);
        this.onProgressChanged?.();
        this._render({ focusTarget: '#daily-feedback-banner' });
      });
    });

    this.rootEl.querySelector('#btn-daily-view-3d')?.addEventListener('click', () => {
      this.close();
      this.onViewDsmIn3D?.(q);
    });
    this.rootEl.querySelector('#btn-daily-next')?.addEventListener('click', () => this._advance());
  }

  _renderBasesQuestionItem(item) {
    const q = item.question;
    const sl = (this.datasets.basesSlicesAtlas?.slices || []).find((s) => s.id === q.sliceId) ||
      (this.datasets.basesSlicesAtlas?.slices || [])[0];
    const st = this.datasets.basesSlicesAtlas?.structures?.[q.targetAbk];
    const isMental = q.type === 'mental';
    const { answered, revealed, selectedLetter, isCorrect } = this.itemState;
    const sliceRevealed = isMental ? revealed || answered : answered;

    const sliceHtml = this._renderSliceHtml(sl, q.targetAbk, sliceRevealed ? st?.namePt || '' : '', {
      lockedBeforeReveal: !sliceRevealed,
    });

    let interactionHtml = '';
    if (!isMental) {
      const optionsHtml = normalizeQuestionOptions(q)
        .map(({ letter, text: optText }, optIdx) => {
          const cls = ['exam-opt-wrap'];
          if (answered) {
            if (q.correctOption === letter) cls.push('is-correct-choice');
            else if (selectedLetter === letter) cls.push('is-wrong-choice');
          }
          const suffix = answered
            ? q.correctOption === letter && selectedLetter === letter
              ? ' — Sua resposta, correta'
              : q.correctOption === letter
              ? ' — Gabarito correto'
              : selectedLetter === letter
              ? ' — Sua resposta, incorreta'
              : ''
            : '';
          return `
            <div class="${cls.join(' ')}">
              <button type="button" class="exam-opt-btn" data-daily-bletter="${letter}" aria-label="${escapeHtml(`Alternativa ${letter}: ${optText}${suffix}`)}" ${answered ? 'aria-disabled="true"' : `aria-keyshortcuts="${letter} ${optIdx + 1}"`}>
                <span class="exam-opt-letter" aria-hidden="true">${letter}</span>
                <span class="exam-opt-text">${escapeHtml(optText)}</span>
              </button>
            </div>
          `;
        })
        .join('');

      const fbHtml = answered
        ? `
          <div id="daily-feedback-banner" class="exam-feedback-banner ${isCorrect ? 'is-correct' : 'is-wrong'}" role="status" tabindex="-1">
            <div class="exam-feedback-status">
              <strong>${isCorrect ? 'Correta' : `Incorreta — Gabarito: ${escapeHtml(q.correctOption)}`}</strong>
            </div>
          </div>
          <div class="exam-justification-box">
            <div class="exam-just-heading">Gabarito Comentado</div>
            <div class="exam-just-body">${formatParagraphsHtml(q.justification || q.explanation || '')}</div>
          </div>
          <div class="daily-review-actions">
            <button type="button" id="btn-daily-next" class="exam-primary-btn">Próximo Item ${iconChevronRight({ size: 14 })}</button>
          </div>
        `
        : '';

      interactionHtml = `<div class="exam-options-list" role="group" aria-labelledby="daily-item-heading">${optionsHtml}</div>${fbHtml}`;
    } else {
      interactionHtml = !revealed
        ? `
          <div class="daily-review-actions">
            <button type="button" id="btn-daily-reveal-mental" class="exam-primary-btn">Ver Espelho de Resposta</button>
          </div>
        `
        : `
          <div id="daily-revealed-box" class="bases-mental-answer-box" tabindex="-1">
            <div class="exam-just-heading">Espelho de Resposta</div>
            <div class="exam-just-body">${formatParagraphsHtml(q.mentalAnswer)}</div>
          </div>
          <div class="exam-justification-box">
            <div class="exam-just-heading">Gabarito Comentado</div>
            <div class="exam-just-body">${formatParagraphsHtml(q.explanation)}</div>
          </div>
          <div class="daily-review-actions">
            <button type="button" id="btn-daily-bmental-miss" class="exam-primary-btn is-danger">Errei (manter revisão)</button>
            <button type="button" id="btn-daily-bmental-hit" class="exam-primary-btn is-success">Acertei na cabeça</button>
          </div>
        `;
    }

    this._renderShell(
      `
        <div class="exam-runner-head-right" style="margin-bottom:10px;">
          <span class="pill pill-accent">${escapeHtml(item.axis?.shortTitle || 'Prática Seccional MNI152')}</span>
          <span class="exam-counter-pill">Item ${this.currentIndex + 1} de ${this.queue.length}</span>
        </div>
        <div class="bases-split-body">
          ${sliceHtml}
          <div class="bases-question-pane">
            <h3 id="daily-item-heading" class="visually-hidden" tabindex="-1">Item ${this.currentIndex + 1} de ${this.queue.length}</h3>
            <div class="exam-q-stem">${formatParagraphsHtml(q.stem)}</div>
            <div class="bases-q-command">${escapeHtml(q.command || '')}</div>
            ${interactionHtml}
          </div>
        </div>
      `
    );

    wireOptionListKeyboard(this.rootEl.querySelector('.exam-options-list'), {
      optionSelector: '.exam-opt-btn',
    });

    this.rootEl.querySelectorAll('.exam-opt-btn[data-daily-bletter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (this.itemState.answered) return;
        const letter = btn.dataset.dailyBletter;
        const ok = letter === q.correctOption;
        if (ok) soundEngine.playAnswerCorrect();
        else soundEngine.playAnswerWrong();
        recordBasesQuestionAnswer({
          examId: null,
          questionId: q.id,
          answerValue: letter,
          isCorrect: ok,
          isDynamicSession: true,
          removeWrongOnCorrect: true,
        });
        this.itemState = { revealed: true, answered: true, selectedLetter: letter, isCorrect: ok };
        this.completedCount += 1;
        if (ok) this.hitsCount += 1;
        announcePolite(ok ? `Resposta ${letter} correta.` : `Resposta ${letter} incorreta. Gabarito: ${q.correctOption}.`);
        this.onProgressChanged?.();
        this._render({ focusTarget: '#daily-feedback-banner' });
      });
    });

    this.rootEl.querySelector('#btn-daily-reveal-mental')?.addEventListener('click', () => {
      this.itemState.revealed = true;
      announcePolite('Espelho de resposta revelado. Pressione 1 para Acertei ou 2 para Errei.');
      this._render({ focusTarget: '#daily-revealed-box' });
    });

    const gradeMental = (hit) => {
      if (hit) soundEngine.playAnswerCorrect();
      else soundEngine.playAnswerWrong();
      recordBasesQuestionAnswer({
        examId: null,
        questionId: q.id,
        answerValue: hit ? 'MENTAL_HIT' : 'MENTAL_MISS',
        isCorrect: hit,
        isDynamicSession: true,
        removeWrongOnCorrect: true,
      });
      this.completedCount += 1;
      if (hit) this.hitsCount += 1;
      this.onProgressChanged?.();
      this._advance();
    };
    this.rootEl.querySelector('#btn-daily-bmental-miss')?.addEventListener('click', () => gradeMental(false));
    this.rootEl.querySelector('#btn-daily-bmental-hit')?.addEventListener('click', () => gradeMental(true));
    this.rootEl.querySelector('#btn-daily-next')?.addEventListener('click', () => this._advance());
    this._bindDailySliceEvents();
  }

  _renderBasesFlashcardItem(item) {
    const st = item.structureInfo || {};
    const { revealed } = this.itemState;
    const sliceHtml = this._renderSliceHtml(item.slice, item.abk, revealed ? st.namePt || '' : '');

    const cardBody = !revealed
      ? `
        <p id="daily-item-heading" class="inspector-lead" tabindex="-1">Identifique na prancha axial MNI152 a estrutura indicada pela <strong>seta vermelha</strong>.</p>
        <div class="daily-review-actions">
          <button type="button" id="btn-daily-fc-reveal" class="exam-primary-btn">Revelar Estrutura</button>
        </div>
      `
      : `
        <div id="daily-revealed-box" class="bases-mental-answer-box" tabindex="-1">
          <div class="exam-just-heading">Estrutura do Atlas</div>
          <p style="font-size:16px;font-weight:700;margin:4px 0;">${escapeHtml(st.namePt || '')}</p>
          ${st.region ? `<p style="color:var(--text-secondary);margin:0;">Região: ${escapeHtml(st.region)}</p>` : ''}
        </div>
        <div class="daily-review-actions">
          <button type="button" id="btn-daily-fc-miss" class="exam-primary-btn is-danger">Errei (Revisar Depois)</button>
          <button type="button" id="btn-daily-fc-hit" class="exam-primary-btn is-success">Acertei</button>
        </div>
      `;

    this._renderShell(
      `
        <div class="exam-runner-head-right" style="margin-bottom:10px;">
          <span class="pill pill-accent">Flashcard Seccional MNI152</span>
          <span class="exam-counter-pill">Item ${this.currentIndex + 1} de ${this.queue.length}</span>
        </div>
        <div class="bases-split-body">
          ${sliceHtml}
          <div class="bases-question-pane">${cardBody}</div>
        </div>
      `
    );

    this.rootEl.querySelector('#btn-daily-fc-reveal')?.addEventListener('click', () => {
      this.itemState.revealed = true;
      announcePolite(`Estrutura revelada: ${st.namePt || 'estrutura'}. Pressione 1 para Acertei ou 2 para Errei.`);
      this._render({ focusTarget: '#daily-revealed-box' });
    });

    const gradeFc = (hit) => {
      if (hit) soundEngine.playAnswerCorrect();
      else soundEngine.playAnswerWrong();
      recordBasesFlashcardOutcome(item.abk, hit);
      this.completedCount += 1;
      if (hit) this.hitsCount += 1;
      this.onProgressChanged?.();
      this._advance();
    };
    this.rootEl.querySelector('#btn-daily-fc-miss')?.addEventListener('click', () => gradeFc(false));
    this.rootEl.querySelector('#btn-daily-fc-hit')?.addEventListener('click', () => gradeFc(true));
    this._bindDailySliceEvents();
  }

  _bindDailySliceEvents() {
    wireRovingFocusGroup(
      this.rootEl.querySelector('.bases-slice-mod-pills'),
      '[data-daily-smod]',
      { focusgroupValue: 'toolbar wrap' }
    );
    wireRovingFocusGroup(
      this.rootEl.querySelector('.bases-slice-viewmode-pills'),
      '[data-daily-sview]',
      { focusgroupValue: 'toolbar wrap' }
    );

    this.rootEl.querySelectorAll('.bases-mini-seg[data-daily-smod]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.slicePhotoModality = btn.dataset.dailySmod;
        announcePolite(`Modalidade alterada para ${btn.textContent?.trim()}.`);
        this._render({ focusTarget: `[data-daily-smod="${this.slicePhotoModality}"]` });
      });
    });
    this.rootEl.querySelectorAll('.bases-mini-seg[data-daily-sview]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.sliceViewMode = btn.dataset.dailySview;
        announcePolite(`Visualização alterada para ${btn.textContent?.trim()}.`);
        this._render({ focusTarget: `[data-daily-sview="${this.sliceViewMode}"]` });
      });
    });
  }

  _renderSliceHtml(sl, targetAbk, revealedName = '', { lockedBeforeReveal = false } = {}) {
    if (!sl) {
      return '<div class="bases-slice-pane"><p class="empty-msg">Corte axial indisponível.</p></div>';
    }
    const arrowUrl = resolveAsset('icbm_slices/arrow.png');
    const pts = (targetAbk && sl.markers?.[targetAbk]) || [];
    const buildArrows = (coordKey) =>
      pts
        .map(
          (pt) =>
            `<div class="bases-arrow-marker" style="left:${pt[coordKey] ?? pt.photoXPct}%;top:${pt.yPct}%"><img src="${arrowUrl}" alt="" />${
              revealedName ? `<span class="bases-arrow-tag">${escapeHtml(revealedName)}</span>` : ''
            }</div>`
        )
        .join('');

    const sidPad = String(sl.id || 1).padStart(2, '0');
    const photoUrl =
      this.slicePhotoModality === 'opt3'
        ? resolveAsset(sl.postmortemOpt3 || `icbm_slices/slice_${sidPad}_postmortem_opt3.webp`)
        : resolveAsset(sl.photo);
    const photoCaption =
      this.slicePhotoModality === 'opt3' ? 'Post-Mortem' : 'RM MNI152 T1';
    const w = sl.width || 512;
    const h = sl.height || 608;
    const ratio = (w / h).toFixed(5);
    const stageStyle = `style="--slice-ratio:${ratio};aspect-ratio:${w} / ${h};"`;
    const showPhoto = this.sliceViewMode === 'photo' || this.sliceViewMode === 'both';
    const showDiagram = this.sliceViewMode === 'diagram' || this.sliceViewMode === 'both';
    const isTwoCols = this.sliceViewMode === 'both';

    const pt = pts[0] || null;
    const buildArrowSrDesc = (coordKey) => {
      if (!pt) return '';
      const zone2d = describe2dSliceZone(pt[coordKey] ?? pt.photoXPct, pt.yPct, 'axial');
      const rasDesc =
        Array.isArray(pt.rasMm) && pt.rasMm.length === 3
          ? describeRasTopography({ center: { x: pt.rasMm[0], y: pt.rasMm[1], z: pt.rasMm[2] } })
          : '';
      if (revealedName) return `Seta indicando ${revealedName} em ${zone2d}.`;
      return `Seta vermelha apontando para ${zone2d}${rasDesc ? ` (${rasDesc})` : ''}.`;
    };

    const viewSwitchHtml = `
          <div class="bases-slice-view-pills bases-slice-viewmode-pills" role="group" aria-label="Visualização do Corte">
            <button type="button" class="bases-mini-seg ${this.sliceViewMode === 'photo' ? 'is-active' : ''}" data-daily-sview="photo" aria-pressed="${this.sliceViewMode === 'photo' ? 'true' : 'false'}">Corte</button>
            <button type="button" class="bases-mini-seg ${this.sliceViewMode === 'both' ? 'is-active' : ''}" data-daily-sview="both" aria-pressed="${this.sliceViewMode === 'both' ? 'true' : 'false'}">Corte + Atlas</button>
            <button type="button" class="bases-mini-seg ${this.sliceViewMode === 'diagram' ? 'is-active' : ''}" data-daily-sview="diagram" aria-pressed="${this.sliceViewMode === 'diagram' ? 'true' : 'false'}">Atlas</button>
          </div>`;

    const modControlHtml = lockedBeforeReveal
      ? `<span class="bases-slice-mod-badge">${photoCaption}</span>${viewSwitchHtml}`
      : `
          <div class="bases-slice-view-pills bases-slice-mod-pills" role="group" aria-label="Modalidade da Imagem">
            <button type="button" class="bases-mini-seg ${this.slicePhotoModality === 't1' ? 'is-active' : ''}" data-daily-smod="t1" aria-pressed="${this.slicePhotoModality === 't1' ? 'true' : 'false'}">RM T1</button>
            <button type="button" class="bases-mini-seg ${this.slicePhotoModality === 'opt3' ? 'is-active' : ''}" data-daily-smod="opt3" aria-pressed="${this.slicePhotoModality === 'opt3' ? 'true' : 'false'}">Post-Mortem</button>
          </div>
          ${viewSwitchHtml}`;

    const photoCardHtml = showPhoto
      ? `
            <figure class="bases-slice-card bases-slice-panel">
              <figcaption>${photoCaption}</figcaption>
              <div class="bases-slice-card-body">
                <div class="bases-slice-stage" ${stageStyle}>
                  <img src="${photoUrl}" alt="${escapeHtml(`Corte axial ${photoCaption}. ${buildArrowSrDesc('photoXPct')}`)}" />
                  <div class="bases-marker-layer">${buildArrows('photoXPct')}</div>
                </div>
              </div>
            </figure>`
      : '';

    const diagramCardHtml = showDiagram
      ? `
            <figure class="bases-slice-card bases-slice-panel">
              <figcaption>Atlas Seccional</figcaption>
              <div class="bases-slice-card-body">
                <div class="bases-slice-stage" ${stageStyle}>
                  <img src="${resolveAsset(sl.diagram)}" alt="${escapeHtml(`Diagrama anatômico seccional. ${buildArrowSrDesc('diagramXPct')}`)}" />
                  <div class="bases-marker-layer">${buildArrows('diagramXPct')}</div>
                </div>
              </div>
            </figure>`
      : '';

    return `
      <div class="bases-slice-pane is-daily-slice">
        <div class="bases-slice-toolbar">
          <span class="bases-slice-title-badge">${escapeHtml(sl.title || sl.label)}</span>
          ${modControlHtml}
        </div>
        <div class="bases-slice-viewport">
          <div class="bases-slice-panels ${isTwoCols ? 'is-two-cols' : 'is-one-col'}">
            ${photoCardHtml}
            ${diagramCardHtml}
          </div>
        </div>
      </div>
    `;
  }
}
