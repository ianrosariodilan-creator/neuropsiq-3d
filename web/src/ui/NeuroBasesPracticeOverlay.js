import { resolveAsset } from '../utils/assets.js';
import { mriDataLoader } from '../viewer/MriDataLoader.js';
import { STRUCTURE_COLORS } from '../viewer/materials.js';
import {
  finalizeBasesExamAttempt,
  getBasesExamAttempt,
  getBasesFlaggedQuestionIds,
  getBasesFlashcardFlaggedAbks,
  getBasesFlashcardWrongAbks,
  getBasesWrongQuestionIds,
  isBasesFlashcardFlagged,
  isBasesQuestionFlagged,
  recordBasesFlashcardOutcome,
  recordBasesQuestionAnswer,
  resetBasesExamAttempt,
  setBasesExamCurrentIndex,
  syncBasesDatasetVersion,
  toggleBasesExamEliminatedOption,
  toggleBasesFlashcardFlag,
  toggleBasesQuestionFlag,
} from '../utils/studyProgress.js';
import { renderCircuitWatermarkHtml } from './circuitWatermark.js';
import {
  iconActivity,
  iconArrowLeft,
  iconCheck,
  iconChecklist,
  iconClose,
  iconFlag,
  iconLayers,
  iconRotateCcw,
  iconSearch,
  iconShuffle,
  iconTargetReticle,
} from './icons.js';
import { soundEngine } from '../utils/soundEngine.js';
import {
  announcePolite,
  describe2dSliceZone,
  shouldIgnoreGlobalShortcut,
} from '../utils/a11y.js';

const PLANE_FALLBACK_META = {
  coronal: { min_mm: -112, max_mm: 76, phys_w: 192, phys_h: 192, center_ras: [0, 18], tile_w: 385, tile_h: 385 },
  sagittal: { min_mm: -76, max_mm: 75, phys_w: 228, phys_h: 192, center_ras: [-18, 18], tile_w: 457, tile_h: 385 },
};

function hexToRgb(intHex) {
  return [(intHex >> 16) & 255, (intHex >> 8) & 255, intHex & 255];
}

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

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function sanitizeHintRole(roleText, st) {
  let cleaned = String(roleText || '');
  const stopWords = new Set([
    'do',
    'da',
    'de',
    'dos',
    'das',
    'no',
    'na',
    'em',
    'e',
    'ou',
    'para',
    'parte',
    'giro',
    'lobo',
  ]);
  const tokens = [
    st.abk,
    ...String(st.namePt || '')
      .replace(/[()/,]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 4 && !stopWords.has(w.toLowerCase())),
  ];
  for (const tok of tokens) {
    if (!tok) continue;
    const esc = tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    cleaned = cleaned.replace(new RegExp(`\\b${esc}\\w*`, 'gi'), '[estrutura]');
  }
  return cleaned;
}

export class NeuroBasesPracticeOverlay {
  constructor(rootEl, { onProgressChanged, onClose } = {}) {
    this.rootEl = rootEl;
    this.onProgressChanged = onProgressChanged;
    this.onClose = onClose;

    this.slicesAtlas = null;
    this.simuladosBank = null;
    this.slicesById = new Map();
    this.questionById = new Map();

    this.isOpen = false;
    this.activeTab = 'launcher'; // 'launcher' | 'simulados' | 'fc_identify' | 'fc_pinquiz'
    this.activeAxisId = null;

    // Simulados state
    this.simMode = 'hub'; // 'hub' | 'runner' | 'results'
    this.scopeFilter = 'all';
    this.session = null;
    this.resultsFilter = 'all';

    // Slice viewer shared options
    this.sliceViewMode = 'photo'; // 'photo' | 'diagram' | 'both'
    this.slicePhotoModality = 'opt3'; // 't1' | 'opt3'
    this.sliceZoom = false;
    this.bilateral = true;
    this.fcPlane = 'axial'; // 'axial' | 'coronal' | 'sagittal'
    this.fcFilterExpanded = false;
    this.fcShowPinTargets = false;
    this._mriMeta = null;
    this._mriCanvasReqId = 0;
    this._pendingMultiplaneRender = null;

    // Flashcards state (shared filters + per-tab deck state)
    this.fcDisorderIds = new Set();
    this.fcDeckSource = 'all'; // 'all' | 'wrong' | 'flagged'
    this.fcOnlyGabarito = false;
    this.fcDeck = [];
    this.fcIndex = 0;
    this.fcHits = 0;
    this.fcMisses = 0;
    this.fcStreak = 0;
    this.fcRevealed = false;
    this.fcHintShown = false;
    this.fcHadMiss = false;
    this.fcWrongPinKeys = new Set();
    this.fcPinFeedback = null;

    this._onKeyDown = (e) => {
      if (!this.isOpen) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        this.close();
        return;
      }
      if (shouldIgnoreGlobalShortcut(e)) return;
      const key = (e.key || '').toLowerCase();

      if (this.activeTab === 'fc_identify') {
        const card = this._getActiveFlashcard();
        if (!card) return;
        if (!this.fcRevealed && (e.code === 'Space' || key === 'r')) {
          e.preventDefault();
          this.fcRevealed = true;
          const stName = this.slicesAtlas?.structures?.[card.abk]?.namePt || card.abk;
          announcePolite(`Estrutura revelada: ${stName}. Pressione 1 para Acertei ou 2 para Errei.`);
          this._render({ preserveBodyScroll: true });
        } else if (this.fcRevealed && (key === '1' || key === '2')) {
          e.preventDefault();
          const btnId = key === '1' ? '#btn-bases-fc-hit' : '#btn-bases-fc-miss';
          this.rootEl.querySelector(btnId)?.click();
        } else if (key === 'f') {
          e.preventDefault();
          this.rootEl.querySelector('#btn-bases-fc-flag')?.click();
        }
        return;
      }

      if (this.activeTab === 'simulados' && this.simMode === 'runner' && this.session) {
        const s = this.session;
        const q = s.questions?.[s.currentIndex];
        if (!q) return;
        const isAnswered = Boolean(this._getSessionAnswers()[q.id]);
        if (q.type === 'mental') {
          const isRev = s.mentalRevealedIds?.has(q.id);
          if (!isRev && !isAnswered && key === 'r') {
            e.preventDefault();
            this.rootEl.querySelector('#btn-bases-reveal-mental')?.click();
          } else if (isRev && !isAnswered && (key === '1' || key === '2')) {
            e.preventDefault();
            this.rootEl.querySelector(key === '1' ? '#btn-bases-mental-hit' : '#btn-bases-mental-miss')?.click();
          }
        } else if (!isAnswered && (key === 'a' || key === 'b' || key === 'c' || key === 'd' || key === '1' || key === '2' || key === '3' || key === '4')) {
          const idxMap = { a: 0, b: 1, c: 2, d: 3, 1: 0, 2: 1, 3: 2, 4: 3 };
          const opt = q.options?.[idxMap[key]];
          if (opt) {
            e.preventDefault();
            const ok = opt.letter === q.correctOption;
            this._recordAnswer(q, opt.letter, ok);
            announcePolite(ok ? `Resposta ${opt.letter} correta.` : `Resposta ${opt.letter} incorreta. Gabarito: ${q.correctOption}.`);
          }
        }
        if (key === 'f') {
          e.preventDefault();
          this.rootEl.querySelector('#btn-bases-flag-q')?.click();
        } else if (key === 'n' && isAnswered) {
          e.preventDefault();
          const btn = this.rootEl.querySelector('#btn-bases-next, #btn-bases-finish');
          btn?.click();
        }
      }
    };
    document.addEventListener('keydown', this._onKeyDown);
  }

  setData({ slicesAtlas = null, simuladosBank = null } = {}) {
    this.slicesAtlas = slicesAtlas;
    this.simuladosBank = simuladosBank;

    this.slicesById.clear();
    for (const sl of slicesAtlas?.slices || []) {
      this.slicesById.set(sl.id, sl);
    }

    if (this.fcDisorderIds.size === 0 && slicesAtlas?.disorders) {
      const defaults = slicesAtlas.disorders
        .filter((d) => d.group === 'prova')
        .map((d) => d.id);
      this.fcDisorderIds = new Set(
        defaults.length > 0 ? defaults : slicesAtlas.disorders.map((d) => d.id)
      );
    }

    this.questionById.clear();
    const axesList = simuladosBank?.axes || simuladosBank?.roteiros || [];
    for (const rot of axesList) {
      for (const q of rot.questions || []) {
        const qid = q.id || `bases_${rot.id}_q${q.number}`;
        q.id = qid;
        this.questionById.set(qid, { question: q, axis: rot });
      }
    }

    if (simuladosBank?.meta?.datasetVersion) {
      syncBasesDatasetVersion(simuladosBank.meta.datasetVersion);
    }

    if (this.isOpen) {
      if (this.activeTab !== 'simulados' && this.fcDeck.length === 0) {
        this._buildFlashcardDeck(false);
      }
      this._render();
    }
  }

  refreshIfOpen() {
    if (this.isOpen) {
      this._render({ preserveBodyScroll: true });
    }
  }

  open({ activeAxisId = null, initialTab = 'launcher' } = {}) {
    this.activeAxisId = activeAxisId || null;
    this.scopeFilter = activeAxisId || 'all';
    this.activeTab = ['launcher', 'simulados', 'fc_identify', 'fc_pinquiz'].includes(initialTab)
      ? initialTab
      : 'launcher';
    this.sliceViewMode = 'photo';
    this.fcShowPinTargets = false;
    if (this.activeTab === 'simulados') {
      this.simMode = 'hub';
      this.session = null;
    } else if (this.activeTab === 'fc_identify' || this.activeTab === 'fc_pinquiz') {
      this._buildFlashcardDeck(false);
    }
    this.isOpen = true;
    this.rootEl.hidden = false;
    this.rootEl.setAttribute('role', 'dialog');
    this.rootEl.setAttribute('aria-modal', 'true');
    this.rootEl.setAttribute('aria-label', 'Prática Seccional e Flashcards de Bases Neuroanatômicas');
    this._render({ resetBodyScroll: true });
    mriDataLoader
      .getMeta()
      .then((meta) => {
        this._mriMeta = meta;
      })
      .catch(() => {});
  }

  close() {
    if (!this.isOpen && this.rootEl.hidden) return;
    this._mriCanvasReqId += 1;
    this.isOpen = false;
    this.session = null;
    this.rootEl.hidden = true;
    this.rootEl.innerHTML = '';
    this.onClose?.();
  }

  dispose() {
    this._mriCanvasReqId += 1;
    document.removeEventListener('keydown', this._onKeyDown);
    this.isOpen = false;
    this.session = null;
    this.rootEl.hidden = true;
    this.rootEl.innerHTML = '';
  }

  _rollQuestionModality() {
    this.slicePhotoModality = Math.random() < 0.5 ? 't1' : 'opt3';
  }

  // ---------------------------------------------------------------------------
  // Simulados helpers
  // ---------------------------------------------------------------------------

  _getSessionAnswers() {
    if (!this.session) return {};
    if (this.session.type === 'exam') {
      return getBasesExamAttempt(this.session.id).answers;
    }
    return this.session.answers;
  }

  _getSessionEliminated() {
    if (!this.session) return {};
    if (this.session.type === 'exam') {
      return getBasesExamAttempt(this.session.id).eliminated;
    }
    return this.session.eliminated;
  }

  _isQuestionCorrect(q, ans) {
    if (!q || !ans) return false;
    if (q.type === 'mental') return ans === 'MENTAL_HIT';
    return ans === q.correctOption;
  }

  _getAxes() {
    return this.simuladosBank?.axes || this.simuladosBank?.roteiros || [];
  }

  _getAxisMeta(axisId) {
    return this._getAxes().find((a) => a.id === axisId) || null;
  }

  _filterQuestionIdsByScope(qids, scopeId) {
    const out = [];
    for (const qid of qids) {
      const entry = this.questionById.get(qid);
      if (!entry) continue;
      const entryAxisId = entry.question.axisId || entry.question.roteiroId || entry.axis?.id;
      if (scopeId !== 'all' && entryAxisId !== scopeId) continue;
      out.push(entry);
    }
    return out;
  }

  _startRegularExam(axisId, { restart = false, initialIndex = null } = {}) {
    const rot = this._getAxisMeta(axisId);
    if (!rot) return;
    if (restart) {
      resetBasesExamAttempt(rot.id);
      this.onProgressChanged?.();
    }
    const attempt = getBasesExamAttempt(rot.id);
    const total = rot.questions.length;
    const rawIdx = initialIndex !== null ? initialIndex : attempt.currentIndex;
    const safeIdx = Math.max(0, Math.min(Math.max(0, total - 1), rawIdx));

    this.session = {
      type: 'exam',
      id: rot.id,
      title: rot.title,
      subtitle: rot.subtitle || rot.shortTitle,
      axis: rot,
      questions: rot.questions,
      removedFromWrongIds: new Set(),
      mentalRevealedIds: new Set(),
      currentIndex: safeIdx,
    };
    this.activeTab = 'simulados';
    this.simMode = 'runner';
    this.sliceViewMode = 'photo';
    this._rollQuestionModality();
    this._render({ resetBodyScroll: true });
  }

  _startSimuladao() {
    const axes = this._getAxes();
    if (axes.length === 0) return;
    const picked = [];
    for (const rot of axes) {
      const shuffled = shuffleArray(rot.questions || []);
      picked.push(...shuffled.slice(0, 4));
    }
    const questions = shuffleArray(picked);
    this._startDynamicSession({
      type: 'simuladao',
      title: 'Simuladão Embaralhado (5 Eixos)',
      subtitle: '20 questões sorteadas e embaralhadas dos 5 eixos (objetivas A–D e mentais).',
      questions,
    });
  }

  _startDynamicSession({ type, title, subtitle, questions, sourceExamId = null }) {
    if (!questions || questions.length === 0) return;
    this.session = {
      type,
      id: type,
      title,
      subtitle,
      sourceExamId,
      questions,
      answers: {},
      eliminated: {},
      removedFromWrongIds: new Set(),
      mentalRevealedIds: new Set(),
      currentIndex: 0,
    };
    this.activeTab = 'simulados';
    this.simMode = 'runner';
    this.sliceViewMode = 'photo';
    this._rollQuestionModality();
    this._render({ resetBodyScroll: true });
  }

  _goToQuestion(idx) {
    if (!this.session) return;
    const clamped = Math.max(0, Math.min(this.session.questions.length - 1, idx));
    this.session.currentIndex = clamped;
    if (this.session.type === 'exam') {
      setBasesExamCurrentIndex(this.session.id, clamped);
    }
    this.sliceViewMode = 'photo';
    this._rollQuestionModality();
    this._render({ resetBodyScroll: true });
  }

  _toggleEliminated(question, letter) {
    if (!this.session || !question || question.type === 'mental') return;
    const answers = this._getSessionAnswers();
    if (answers[question.id]) return;

    const norm = String(letter).toUpperCase();
    if (this.session.type === 'exam') {
      toggleBasesExamEliminatedOption(this.session.id, question.id, norm);
    } else {
      const prev = this.session.eliminated[question.id] || [];
      const idx = prev.indexOf(norm);
      if (idx >= 0) prev.splice(idx, 1);
      else prev.push(norm);
      this.session.eliminated[question.id] = prev;
    }
    this._render({ preserveBodyScroll: true });
  }

  _recordAnswer(question, answerValue, isCorrect) {
    if (!this.session || !question) return;
    const answers = this._getSessionAnswers();
    if (answers[question.id]) return;

    const norm = String(answerValue).toUpperCase();
    if (isCorrect) {
      soundEngine.playAnswerCorrect();
    } else {
      soundEngine.playAnswerWrong();
    }
    const isDynamic = this.session.type !== 'exam';
    if (isDynamic) {
      this.session.answers[question.id] = norm;
    }

    const res = recordBasesQuestionAnswer({
      examId: this.session.type === 'exam' ? this.session.id : null,
      questionId: question.id,
      answerValue: norm,
      isCorrect,
      isDynamicSession: isDynamic,
      removeWrongOnCorrect: true,
    });

    if (res.removedFromWrong) {
      this.session.removedFromWrongIds.add(question.id);
    }
    this.onProgressChanged?.();
    this._render({ preserveBodyScroll: true });
  }

  _finishSession() {
    if (!this.session) return;
    if (this.session.type === 'exam') {
      finalizeBasesExamAttempt(this.session.id, this.session.questions);
      this.onProgressChanged?.();
    }
    this.resultsFilter = 'all';
    this.simMode = 'results';
    this._render({ resetBodyScroll: true });
  }

  // ---------------------------------------------------------------------------
  // Flashcards helpers
  // ---------------------------------------------------------------------------

  _pickSliceForStructure(abk, matchingDisorders) {
    const st = this.slicesAtlas?.structures?.[abk];
    if (!st || !Array.isArray(st.plates) || st.plates.length === 0) return 6;
    const preferred = st.plates.filter((p) => p >= 4 && p <= 9);
    const pool = preferred.length > 0 ? preferred : st.plates;
    const hasBorderlineCg =
      abk === 'CG' && matchingDisorders.some((m) => m.disorderId === 'borderline');
    if (hasBorderlineCg) {
      const cgAnt = pool.filter((p) => p >= 5 && p <= 7);
      if (cgAnt.length > 0) return cgAnt[Math.floor(Math.random() * cgAnt.length)];
    }
    return pool[Math.floor(Math.random() * pool.length)];
  }

  _getAllFlashcardEntriesByAbk() {
    const byAbk = new Map();
    for (const d of this.slicesAtlas?.disorders || []) {
      for (const item of d.structures || []) {
        if (!byAbk.has(item.abk)) {
          byAbk.set(item.abk, []);
        }
        byAbk.get(item.abk).push({
          disorderId: d.id,
          shortName: d.shortName,
          color: d.color,
          isExamHighlight: Boolean(item.isExamHighlight),
          role: item.role,
        });
      }
    }
    return byAbk;
  }

  _buildFlashcardDeck(resetScores = false) {
    if (resetScores) {
      this.fcHits = 0;
      this.fcMisses = 0;
      this.fcStreak = 0;
    }
    if (!this.slicesAtlas) {
      this.fcDeck = [];
      return;
    }

    const wrongSet = new Set(getBasesFlashcardWrongAbks());
    const flaggedSet = new Set(getBasesFlashcardFlaggedAbks());
    const allByAbk = this._getAllFlashcardEntriesByAbk();

    const byAbk = new Map();
    for (const d of this.slicesAtlas.disorders || []) {
      if (!this.fcDisorderIds.has(d.id)) continue;
      for (const item of d.structures || []) {
        if (this.fcOnlyGabarito && !item.isExamHighlight) continue;
        if (!byAbk.has(item.abk)) {
          byAbk.set(item.abk, []);
        }
        byAbk.get(item.abk).push({
          disorderId: d.id,
          shortName: d.shortName,
          color: d.color,
          isExamHighlight: Boolean(item.isExamHighlight),
          role: item.role,
        });
      }
    }

    const cards = [];
    for (const [abk, disordersMatching] of byAbk.entries()) {
      if (this.fcDeckSource === 'wrong' && !wrongSet.has(abk)) continue;
      if (this.fcDeckSource === 'flagged' && !flaggedSet.has(abk)) continue;
      cards.push({
        abk,
        sliceId: this._pickSliceForStructure(abk, disordersMatching),
        disordersMatching,
      });
    }

    // Also store global counts matching deck source regardless of disorder filter
    this._allWrongFcCount = [...wrongSet].filter((abk) => allByAbk.has(abk)).length;
    this._allFlaggedFcCount = [...flaggedSet].filter((abk) => allByAbk.has(abk)).length;

    this.fcDeck = shuffleArray(cards);
    this.fcIndex = 0;
    this._resetCurrentFlashcardState();
  }

  _resetCurrentFlashcardState() {
    this.fcRevealed = false;
    this.fcHintShown = false;
    this.fcHadMiss = false;
    this.fcWrongPinKeys = new Set();
    this.fcPinFeedback = null;
  }

  _getActiveFlashcard() {
    if (!this.fcDeck.length) return null;
    return this.fcDeck[this.fcIndex] || null;
  }

  _advanceFlashcard(delta = 1) {
    if (!this.fcDeck.length) return;
    if (delta < 0) {
      this.fcIndex = Math.max(0, this.fcIndex - 1);
    } else if (this.fcIndex + 1 < this.fcDeck.length) {
      this.fcIndex += 1;
    } else {
      this._buildFlashcardDeck(false);
    }
    this._resetCurrentFlashcardState();
    this._render({ preserveBodyScroll: true });
  }

  _handlePinClick(clickedAbk, pinIdx) {
    if (this.activeTab !== 'fc_pinquiz' || this.fcRevealed) return;
    const card = this._getActiveFlashcard();
    if (!card) return;
    const clickedSt = this.slicesAtlas?.structures?.[clickedAbk];
    if (!clickedSt) return;

    if (clickedAbk === card.abk) {
      soundEngine.playAnswerCorrect();
      if (!this.fcHadMiss) {
        this.fcHits += 1;
        this.fcStreak += 1;
        recordBasesFlashcardOutcome(card.abk, true);
        this.onProgressChanged?.();
      }
      this.fcRevealed = true;
      this.fcPinFeedback = {
        type: 'correct',
        text: `Correto! ${clickedSt.namePt}${clickedSt.region ? ` (${clickedSt.region})` : ''}.`,
      };
      announcePolite(`Correto! ${clickedSt.namePt}.`);
    } else {
      soundEngine.playAnswerWrong();
      if (!this.fcHadMiss) {
        this.fcHadMiss = true;
        this.fcMisses += 1;
        this.fcStreak = 0;
        recordBasesFlashcardOutcome(card.abk, false);
        this.onProgressChanged?.();
      }
      this.fcWrongPinKeys.add(`${clickedAbk}:${pinIdx}`);
      this.fcPinFeedback = {
        type: 'wrong',
        text: `Você clicou em: ${clickedSt.namePt}. Tente outro alvo!`,
      };
      announcePolite(`Incorreto. Esse alvo corresponde a ${clickedSt.namePt}. Tente outro alvo.`);
    }
    this._render({ preserveBodyScroll: true });
  }

  // ---------------------------------------------------------------------------
  // Shared Multiplane Slice Viewer Rendering (Axial / Coronal / Sagittal)
  // ---------------------------------------------------------------------------

  _getAllRasPointsForAbk(abk, preferredSliceId = null) {
    const out = [];
    for (const sl of this.slicesAtlas?.slices || []) {
      const pts = sl.markers?.[abk] || [];
      pts.forEach((pt, idx) => {
        if (Array.isArray(pt.rasMm) && pt.rasMm.length === 3) {
          out.push({
            abk,
            rasMm: pt.rasMm,
            sliceId: sl.id,
            isPreferred: sl.id === preferredSliceId,
            idx,
          });
        }
      });
    }
    return out;
  }

  _projectRasToPlanePct(rasMm, plane, planeMeta) {
    const [cx, cy] = planeMeta.center_ras;
    const pw = planeMeta.phys_w;
    const ph = planeMeta.phys_h;
    if (plane === 'coronal') {
      return {
        xPct: Math.max(2, Math.min(98, (0.5 - (rasMm[0] - cx) / pw) * 100)),
        yPct: Math.max(2, Math.min(98, (0.5 - (rasMm[2] - cy) / ph) * 100)),
      };
    }
    // sagittal: Anterior on left, Posterior on right
    return {
      xPct: Math.max(2, Math.min(98, (0.5 - (rasMm[1] - cx) / pw) * 100)),
      yPct: Math.max(2, Math.min(98, (0.5 - (rasMm[2] - cy) / ph) * 100)),
    };
  }

  _resolveMultiplaneData({ plane, targetAbk, preferredSliceId, pinMode }) {
    const planeMeta = this._mriMeta?.planes?.[plane] || PLANE_FALLBACK_META[plane];
    const axisIdx = plane === 'coronal' ? 1 : 0;
    const targetPts = this._getAllRasPointsForAbk(targetAbk, preferredSliceId);
    const refPt =
      targetPts.find((p) => p.isPreferred) ||
      targetPts[Math.floor(targetPts.length / 2)] ||
      { abk: targetAbk, rasMm: [0, 0, 0] };

    const rawMm = Math.round(refPt.rasMm[axisIdx]);
    const sliceMm = Math.max(planeMeta.min_mm, Math.min(planeMeta.max_mm, rawMm));

    const targetMarkers = [];
    const sameSideTol = 5;
    if (plane === 'coronal') {
      const nearTarget = targetPts.filter((p) => Math.abs(p.rasMm[axisIdx] - sliceMm) <= sameSideTol);
      const source = nearTarget.length > 0 ? nearTarget : [refPt];
      let pickedLeft = null;
      let pickedRight = null;
      for (const p of source) {
        if (p.rasMm[0] < 0) {
          if (!pickedLeft || Math.abs(p.rasMm[axisIdx] - sliceMm) < Math.abs(pickedLeft.rasMm[axisIdx] - sliceMm)) {
            pickedLeft = p;
          }
        } else {
          if (!pickedRight || Math.abs(p.rasMm[axisIdx] - sliceMm) < Math.abs(pickedRight.rasMm[axisIdx] - sliceMm)) {
            pickedRight = p;
          }
        }
      }
      if (pickedLeft) targetMarkers.push({ abk: targetAbk, ...this._projectRasToPlanePct(pickedLeft.rasMm, plane, planeMeta) });
      if (pickedRight) targetMarkers.push({ abk: targetAbk, ...this._projectRasToPlanePct(pickedRight.rasMm, plane, planeMeta) });
      if (targetMarkers.length === 0) {
        targetMarkers.push({ abk: targetAbk, ...this._projectRasToPlanePct(refPt.rasMm, plane, planeMeta) });
      }
    } else {
      targetMarkers.push({ abk: targetAbk, ...this._projectRasToPlanePct(refPt.rasMm, plane, planeMeta) });
    }

    const pinMarkers = [];
    if (pinMode) {
      for (const tm of targetMarkers) {
        pinMarkers.push(tm);
      }
      const usedAbks = new Set([targetAbk]);
      const farEnough = (cand) =>
        pinMarkers.every((m) => Math.hypot(m.xPct - cand.xPct, m.yPct - cand.yPct) >= 5.5);

      const tolerances = [6, 10, 15, 22];
      for (const tol of tolerances) {
        if (usedAbks.size >= 9) break;
        const candidates = [];
        for (const sl of this.slicesAtlas?.slices || []) {
          for (const [abk, pts] of Object.entries(sl.markers || {})) {
            if (usedAbks.has(abk)) continue;
            if (!this.slicesAtlas?.structures?.[abk]) continue;
            for (const pt of pts) {
              if (!Array.isArray(pt.rasMm)) continue;
              const dist = Math.abs(pt.rasMm[axisIdx] - sliceMm);
              if (dist <= tol) {
                candidates.push({ abk, dist, rasMm: pt.rasMm });
              }
            }
          }
        }
        candidates.sort((a, b) => a.dist - b.dist);
        for (const c of candidates) {
          if (usedAbks.size >= 11) break;
          if (usedAbks.has(c.abk)) continue;
          const proj = this._projectRasToPlanePct(c.rasMm, plane, planeMeta);
          if (farEnough(proj)) {
            usedAbks.add(c.abk);
            pinMarkers.push({ abk: c.abk, ...proj });
          }
        }
      }
    }

    return { planeMeta, sliceMm, targetMarkers, pinMarkers };
  }

  _hydrateMultiplaneCanvases({ plane, sliceMm, modality, showPhoto, showDiagram }) {
    const reqId = ++this._mriCanvasReqId;
    const photoCanvas = this.rootEl.querySelector('canvas[data-mri-canvas="photo"]');
    const diagramCanvas = this.rootEl.querySelector('canvas[data-mri-canvas="diagram"]');
    if (!photoCanvas && !diagramCanvas) return;

    (async () => {
      const meta = this._mriMeta || (await mriDataLoader.getMeta());
      this._mriMeta = meta;
      if (reqId !== this._mriCanvasReqId || !this.isOpen) return;

      const planeMeta = meta.planes?.[plane];
      if (!planeMeta) return;
      const slicesMm = planeMeta.slices_mm || [];
      let sliceIndex = 0;
      let bestDiff = Infinity;
      for (let i = 0; i < slicesMm.length; i += 1) {
        const d = Math.abs(slicesMm[i] - sliceMm);
        if (d < bestDiff) {
          bestDiff = d;
          sliceIndex = i;
        }
      }

      const { pageIndex, localIndex } = mriDataLoader.getPageAndLocalIndex(planeMeta, sliceIndex);
      const col = localIndex % planeMeta.cols;
      const row = Math.floor(localIndex / planeMeta.cols);
      const tw = planeMeta.tile_w;
      const th = planeMeta.tile_h;
      const sx = col * tw;
      const sy = row * th;

      const drawFlippedImage = (canvas, sheetImg) => {
        if (!canvas || !sheetImg) return;
        canvas.width = tw;
        canvas.height = th;
        const ctx = canvas.getContext('2d');
        ctx.save();
        ctx.clearRect(0, 0, tw, th);
        ctx.translate(tw, 0);
        ctx.scale(-1, 1);
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(sheetImg, sx, sy, tw, th, 0, 0, tw, th);
        ctx.restore();
      };

      const tasks = [];
      if (showPhoto && photoCanvas) {
        const mriMod = modality === 'opt3' ? 'postmortem' : 't1';
        tasks.push(
          mriDataLoader
            .getSheetImage(mriMod, plane, pageIndex)
            .catch(() => mriDataLoader.getSheetImage('t1', plane, pageIndex))
            .then((img) => {
              if (reqId === this._mriCanvasReqId) drawFlippedImage(photoCanvas, img);
            })
        );
      }

      if (showDiagram && diagramCanvas) {
        tasks.push(
          Promise.all([
            mriDataLoader.getSheetImage('t1', plane, pageIndex),
            mriDataLoader.getSegmentationSheets(plane),
          ]).then(([t1Img, segSheets]) => {
            if (reqId !== this._mriCanvasReqId) return;
            diagramCanvas.width = tw;
            diagramCanvas.height = th;
            const ctx = diagramCanvas.getContext('2d');
            ctx.save();
            ctx.clearRect(0, 0, tw, th);
            ctx.translate(tw, 0);
            ctx.scale(-1, 1);
            ctx.filter = 'brightness(0.58) contrast(1.08)';
            ctx.drawImage(t1Img, sx, sy, tw, th, 0, 0, tw, th);
            ctx.filter = 'none';

            const segLayers = Array.isArray(meta.seg_layers) ? meta.seg_layers : [];
            const segCols = planeMeta.seg_cols ?? planeMeta.cols;
            const segTw = planeMeta.seg_tile_w ?? tw;
            const segTh = planeMeta.seg_tile_h ?? th;
            const segSx = (sliceIndex % segCols) * segTw;
            const segSy = Math.floor(sliceIndex / segCols) * segTh;

            const overlayImg = ctx.createImageData(segTw, segTh);
            const out = overlayImg.data;
            for (const layer of segLayers) {
              const sheetData = segSheets?.[layer.sheet];
              if (!sheetData) continue;
              const src = sheetData.data;
              const sw = sheetData.width;
              const ch = layer.channel ?? 0;
              const ids = layer.ids || {};
              for (let y = 0; y < segTh; y += 1) {
                for (let x = 0; x < segTw; x += 1) {
                  const val = src[((segSy + y) * sw + segSx + x) * 4 + ch];
                  if (!val) continue;
                  const sid = ids[String(val)];
                  if (!sid) continue;
                  const hex = STRUCTURE_COLORS[sid];
                  if (hex === undefined) continue;
                  const [r, g, b] = hexToRgb(hex);
                  const isEdge =
                    (x > 0 && src[((segSy + y) * sw + segSx + x - 1) * 4 + ch] !== val) ||
                    (x + 1 < segTw && src[((segSy + y) * sw + segSx + x + 1) * 4 + ch] !== val) ||
                    (y > 0 && src[((segSy + y - 1) * sw + segSx + x) * 4 + ch] !== val) ||
                    (y + 1 < segTh && src[((segSy + y + 1) * sw + segSx + x) * 4 + ch] !== val);
                  const di = (y * segTw + x) * 4;
                  if (isEdge) {
                    out[di] = Math.min(255, r + 40);
                    out[di + 1] = Math.min(255, g + 40);
                    out[di + 2] = Math.min(255, b + 40);
                    out[di + 3] = 225;
                  } else {
                    out[di] = r;
                    out[di + 1] = g;
                    out[di + 2] = b;
                    out[di + 3] = 105;
                  }
                }
              }
            }
            const off = document.createElement('canvas');
            off.width = segTw;
            off.height = segTh;
            off.getContext('2d').putImageData(overlayImg, 0, 0);
            ctx.drawImage(off, 0, 0, tw, th);
            ctx.restore();
          })
        );
      }

      await Promise.all(tasks);
    })().catch(() => {});
  }

  _renderPinButtonHtml({
    code,
    idx,
    xPct,
    yPct,
    revealed,
    targetAbk,
    pinOrder = 1,
    totalPins = 1,
    plane = 'axial',
  }) {
    const key = `${code}:${idx}`;
    let cls = 'bases-pin-dot';
    let stateNote = '';
    if (revealed && code === targetAbk) {
      cls += ' is-pin-correct';
      const targetName = this.slicesAtlas?.structures?.[targetAbk]?.namePt || 'correto';
      stateNote = ` — Alvo correto: ${targetName}`;
    } else if (this.fcWrongPinKeys.has(key)) {
      cls += ' is-pin-wrong';
      const wrongName = this.slicesAtlas?.structures?.[code]?.namePt || '';
      stateNote = wrongName ? ` — Já tentado: ${wrongName}` : ' — Já tentado';
    }
    const zoneDesc = describe2dSliceZone(xPct, yPct, plane);
    const ariaLabel = `Alvo ${pinOrder} de ${totalPins}, ${zoneDesc}${stateNote}`;
    return `<button type="button" class="${cls}" data-pin-abk="${escapeHtml(code)}" data-pin-idx="${idx}" style="left:${xPct}%;top:${yPct}%" aria-label="${escapeHtml(ariaLabel)}">${iconTargetReticle({ size: 22, className: 'bases-reticle-svg' })}</button>`;
  }

  _renderSlicePaneHtml({
    sliceId,
    targetAbk,
    revealed = false,
    pinMode = false,
    captionText = '',
    allowPlaneSwitch = false,
    lockedBeforeReveal = false,
    forcePlane = null,
  }) {
    this._pendingMultiplaneRender = null;
    const plane = forcePlane || (allowPlaneSwitch ? this.fcPlane : 'axial');
    const isMultiplane = plane === 'coronal' || plane === 'sagittal';
    const sl = this.slicesById.get(sliceId) || (this.slicesAtlas?.slices || [])[0];
    if (!sl && !isMultiplane) {
      return '<div class="bases-slice-pane"><p class="empty-msg">Corte indisponível.</p></div>';
    }

    const arrowUrl = resolveAsset('icbm_slices/arrow.png');
    const effectiveViewMode = this.sliceViewMode;
    const showPhoto = effectiveViewMode === 'photo' || effectiveViewMode === 'both';
    const showDiagram = effectiveViewMode === 'diagram' || effectiveViewMode === 'both';
    const modality = this.slicePhotoModality;

    const planeSwitchHtml = allowPlaneSwitch
      ? `
        <div class="bases-slice-view-pills bases-slice-plane-pills" role="group" aria-label="Plano Anatômico">
          <button type="button" class="bases-mini-seg ${plane === 'axial' ? 'is-active' : ''}" data-fc-plane="axial">Axial</button>
          <button type="button" class="bases-mini-seg ${plane === 'coronal' ? 'is-active' : ''}" data-fc-plane="coronal">Coronal</button>
          <button type="button" class="bases-mini-seg ${plane === 'sagittal' ? 'is-active' : ''}" data-fc-plane="sagittal">Sagital</button>
        </div>`
      : '';

    const photoCaption = modality === 'opt3' ? 'Post-Mortem' : 'RM T1 (MNI152)';
    const viewSwitchHtml = `
        <div class="bases-slice-view-pills" role="group" aria-label="Visualização do Corte">
          <button type="button" class="bases-mini-seg ${this.sliceViewMode === 'photo' ? 'is-active' : ''}" data-sview="photo">Corte</button>
          <button type="button" class="bases-mini-seg ${this.sliceViewMode === 'both' ? 'is-active' : ''}" data-sview="both">Corte + Atlas</button>
          <button type="button" class="bases-mini-seg ${this.sliceViewMode === 'diagram' ? 'is-active' : ''}" data-sview="diagram">Atlas</button>
        </div>`;
    const modControlsHtml = lockedBeforeReveal
      ? `<span class="bases-slice-mod-badge">${photoCaption}</span>${viewSwitchHtml}`
      : `
        <div class="bases-slice-view-pills bases-slice-mod-pills" role="group" aria-label="Modalidade da Imagem">
          <button type="button" class="bases-mini-seg ${modality === 't1' ? 'is-active' : ''}" data-smod="t1">RM T1</button>
          <button type="button" class="bases-mini-seg ${modality === 'opt3' ? 'is-active' : ''}" data-smod="opt3">Post-Mortem</button>
        </div>
        ${viewSwitchHtml}`;

    let titleBadge = '';
    let panelsHtml = '';

    if (isMultiplane) {
      const mp = this._resolveMultiplaneData({
        plane,
        targetAbk,
        preferredSliceId: sliceId,
        pinMode,
      });
      const axisChar = plane === 'coronal' ? 'Y' : 'X';
      const sign = mp.sliceMm > 0 ? '+' : '';
      titleBadge = `Corte ${plane === 'coronal' ? 'Coronal' : 'Sagital'} · ${axisChar} = ${sign}${mp.sliceMm} mm`;

      const orientHtml =
        plane === 'coronal'
          ? '<span class="bases-mp-orient is-top">S</span><span class="bases-mp-orient is-bottom">I</span><span class="bases-mp-orient is-left">D</span><span class="bases-mp-orient is-right">E</span>'
          : '<span class="bases-mp-orient is-top">S</span><span class="bases-mp-orient is-bottom">I</span><span class="bases-mp-orient is-left">A</span><span class="bases-mp-orient is-right">P</span>';

      const w = mp.planeMeta.phys_w;
      const h = mp.planeMeta.phys_h;
      const ratio = (w / h).toFixed(5);
      const stageStyle = `style="--slice-ratio:${ratio};aspect-ratio:${w} / ${h};"`;

      const buildMpMarkers = () => {
        if (pinMode) {
          let html = '';
          const perAbkIdx = new Map();
          const totalMpPins = mp.pinMarkers.length;
          mp.pinMarkers.forEach((pm, pIdx) => {
            const idx = perAbkIdx.get(pm.abk) || 0;
            perAbkIdx.set(pm.abk, idx + 1);
            html += this._renderPinButtonHtml({
              code: pm.abk,
              idx,
              xPct: pm.xPct,
              yPct: pm.yPct,
              revealed,
              targetAbk,
              pinOrder: pIdx + 1,
              totalPins: totalMpPins,
              plane,
            });
          });
          if (revealed && targetAbk) {
            const showPts = this.bilateral ? mp.targetMarkers : mp.targetMarkers.slice(0, 1);
            const revealedName = this.slicesAtlas?.structures?.[targetAbk]?.namePt || '';
            for (const pt of showPts) {
              html += `<div class="bases-arrow-marker" style="left:${pt.xPct}%;top:${pt.yPct}%"><img src="${arrowUrl}" alt="" />${
                revealedName ? `<span class="bases-arrow-tag">${escapeHtml(revealedName)}</span>` : ''
              }</div>`;
            }
          }
          return html;
        }
        const showPts = this.bilateral ? mp.targetMarkers : mp.targetMarkers.slice(0, 1);
        const revealedName = revealed && targetAbk ? this.slicesAtlas?.structures?.[targetAbk]?.namePt || '' : '';
        return showPts
          .map(
            (pt) =>
              `<div class="bases-arrow-marker" style="left:${pt.xPct}%;top:${pt.yPct}%"><img src="${arrowUrl}" alt="" />${
                revealedName ? `<span class="bases-arrow-tag">${escapeHtml(revealedName)}</span>` : ''
              }</div>`
          )
          .join('');
      };

      const markersHtml = buildMpMarkers();
      panelsHtml = `
        ${
          showPhoto
            ? `
          <figure class="bases-slice-card">
            <figcaption>${photoCaption}</figcaption>
            <div class="bases-slice-card-body">
              <div class="bases-slice-stage" ${stageStyle}>
                <canvas class="bases-mri-plane-canvas" data-mri-canvas="photo"></canvas>
                ${orientHtml}
                <div class="bases-marker-layer">${markersHtml}</div>
              </div>
            </div>
          </figure>`
            : ''
        }
        ${
          showDiagram
            ? `
          <figure class="bases-slice-card">
            <figcaption>Parcelação MNI152 (${plane === 'coronal' ? 'Coronal' : 'Sagital'})</figcaption>
            <div class="bases-slice-card-body">
              <div class="bases-slice-stage" ${stageStyle}>
                <canvas class="bases-mri-plane-canvas" data-mri-canvas="diagram"></canvas>
                ${orientHtml}
                <div class="bases-marker-layer">${markersHtml}</div>
              </div>
            </div>
          </figure>`
            : ''
        }
      `;

      this._pendingMultiplaneRender = {
        plane,
        sliceMm: mp.sliceMm,
        modality,
        showPhoto,
        showDiagram,
      };
    } else {
      titleBadge = sl.title || sl.label;
      const w = sl.width || 512;
      const h = sl.height || 608;
      const ratio = (w / h).toFixed(5);
      const stageStyle = `style="--slice-ratio:${ratio};aspect-ratio:${w} / ${h};"`;

      const buildMarkersHtml = (coordKey) => {
        if (pinMode) {
          let html = '';
          const flatPins = [];
          for (const [code, pts] of Object.entries(sl.markers || {})) {
            pts.forEach((pt, idx) => {
              flatPins.push({ code, pt, idx });
            });
          }
          const totalAxPins = flatPins.length;
          flatPins.forEach(({ code, pt, idx }, pIdx) => {
            html += this._renderPinButtonHtml({
              code,
              idx,
              xPct: pt[coordKey],
              yPct: pt.yPct,
              revealed,
              targetAbk,
              pinOrder: pIdx + 1,
              totalPins: totalAxPins,
              plane: 'axial',
            });
          });
          if (revealed && targetAbk && sl.markers?.[targetAbk]) {
            const pts = sl.markers[targetAbk];
            const showPts = this.bilateral ? pts : pts.slice(0, 1);
            const revealedName = this.slicesAtlas?.structures?.[targetAbk]?.namePt || '';
            for (const pt of showPts) {
              html += `<div class="bases-arrow-marker" style="left:${pt[coordKey]}%;top:${pt.yPct}%"><img src="${arrowUrl}" alt="" />${
                revealedName ? `<span class="bases-arrow-tag">${escapeHtml(revealedName)}</span>` : ''
              }</div>`;
            }
          }
          return html;
        }

        const pts = (targetAbk && sl.markers?.[targetAbk]) || [];
        const showPts = this.bilateral ? pts : pts.slice(0, 1);
        const revealedName = revealed && targetAbk ? this.slicesAtlas?.structures?.[targetAbk]?.namePt || '' : '';
        return showPts
          .map(
            (pt) =>
              `<div class="bases-arrow-marker" style="left:${pt[coordKey]}%;top:${pt.yPct}%"><img src="${arrowUrl}" alt="" />${
                revealedName ? `<span class="bases-arrow-tag">${escapeHtml(revealedName)}</span>` : ''
              }</div>`
          )
          .join('');
      };

      const sidPad = String(sl.id || 1).padStart(2, '0');
      const photoUrl =
        modality === 'opt3'
          ? resolveAsset(sl.postmortemOpt3 || `icbm_slices/slice_${sidPad}_postmortem_opt3.webp`)
          : resolveAsset(sl.photo);
      const diagramUrl = resolveAsset(sl.diagram);
      const photoAlt =
        modality === 't1'
          ? `${escapeHtml(sl.label)} — RM T1 MNI152`
          : `${escapeHtml(sl.label)} — Post-Mortem MNI152`;

      panelsHtml = `
        ${
          showPhoto
            ? `
          <figure class="bases-slice-card">
            <figcaption>${photoCaption}</figcaption>
            <div class="bases-slice-card-body">
              <div class="bases-slice-stage" ${stageStyle}>
                <img src="${photoUrl}" alt="${photoAlt}" />
                <div class="bases-marker-layer">${buildMarkersHtml('photoXPct')}</div>
              </div>
            </div>
          </figure>`
            : ''
        }
        ${
          showDiagram
            ? `
          <figure class="bases-slice-card">
            <figcaption>Parcelação Neuroanatômica MNI152</figcaption>
            <div class="bases-slice-card-body">
              <div class="bases-slice-stage" ${stageStyle}>
                <img src="${diagramUrl}" alt="${escapeHtml(sl.label)} — parcelação MNI152" />
                <div class="bases-marker-layer">${buildMarkersHtml('diagramXPct')}</div>
              </div>
            </div>
          </figure>`
            : ''
        }
      `;
    }

    const isTwoCols = effectiveViewMode === 'both' && !this.sliceZoom;
    const togglePinsBtnHtml = pinMode
      ? `<button type="button" class="bases-mini-seg ${this.fcShowPinTargets ? 'is-active' : ''}" id="btn-bases-toggle-pins" aria-pressed="${this.fcShowPinTargets ? 'true' : 'false'}" title="Mostrar ou ocultar todas as miras sobre o corte">${iconTargetReticle({ size: 12 })} ${this.fcShowPinTargets ? 'Ocultar Alvos' : 'Mostrar Alvos'}</button>`
      : '';

    return `
      <div class="bases-slice-pane ${pinMode && this.fcShowPinTargets ? 'is-pins-visible' : ''}">
        <div class="bases-slice-toolbar">
          <span class="bases-slice-title-badge">${escapeHtml(titleBadge)}</span>
          ${planeSwitchHtml}
          ${modControlsHtml}
          <div class="bases-slice-extra-btns">
            ${togglePinsBtnHtml}
            <button type="button" class="bases-mini-seg ${this.bilateral ? 'is-active' : ''}" id="btn-bases-bilateral" title="Mostrar nos dois hemisférios">E/D</button>
            <button type="button" class="bases-mini-seg ${this.sliceZoom ? 'is-active' : ''}" id="btn-bases-zoom">${iconSearch({ size: 11 })} ${this.sliceZoom ? '100%' : 'Ampliar'}</button>
          </div>
        </div>

        <div class="bases-slice-viewport ${this.sliceZoom ? 'is-zoomed' : ''}">
          <div class="bases-slice-panels ${isTwoCols ? 'is-two-cols' : 'is-one-col'}">
            ${panelsHtml}
          </div>
        </div>

        <div class="bases-slice-caption ${revealed ? 'is-revealed' : ''}">
          ${captionText}
        </div>
      </div>
    `;
  }

  _bindSlicePaneEvents() {
    this.rootEl.querySelectorAll('.bases-mini-seg[data-fc-plane]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextPlane = btn.dataset.fcPlane;
        if (nextPlane === this.fcPlane) return;
        this.fcPlane = nextPlane;
        this.fcWrongPinKeys = new Set();
        this.fcPinFeedback = null;
        this._render({ preserveBodyScroll: true });
      });
    });
    this.rootEl.querySelectorAll('.bases-mini-seg[data-smod]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.slicePhotoModality = btn.dataset.smod;
        this._render({ preserveBodyScroll: true });
      });
    });
    this.rootEl.querySelectorAll('.bases-mini-seg[data-sview]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.sliceViewMode = btn.dataset.sview;
        this._render({ preserveBodyScroll: true });
      });
    });
    this.rootEl.querySelector('#btn-bases-toggle-pins')?.addEventListener('click', () => {
      this.fcShowPinTargets = !this.fcShowPinTargets;
      this._render({ preserveBodyScroll: true });
    });
    this.rootEl.querySelector('#btn-bases-bilateral')?.addEventListener('click', () => {
      this.bilateral = !this.bilateral;
      this._render({ preserveBodyScroll: true });
    });
    this.rootEl.querySelector('#btn-bases-zoom')?.addEventListener('click', () => {
      this.sliceZoom = !this.sliceZoom;
      this._render({ preserveBodyScroll: true });
    });
    this.rootEl.querySelectorAll('.bases-pin-dot[data-pin-abk]').forEach((pin) => {
      pin.addEventListener('click', (e) => {
        e.stopPropagation();
        this._handlePinClick(pin.dataset.pinAbk, Number(pin.dataset.pinIdx));
      });
    });

    if (this._pendingMultiplaneRender) {
      const spec = this._pendingMultiplaneRender;
      this._pendingMultiplaneRender = null;
      this._hydrateMultiplaneCanvases(spec);
    }
  }

  // ---------------------------------------------------------------------------
  // Top Chrome, Mode Launcher & Render Dispatcher
  // ---------------------------------------------------------------------------

  _renderHeaderShell(bodyHtml, { wideSplit = false } = {}) {
    const modeLabelMap = {
      launcher: 'Escolha um modo de prática',
      simulados: 'Simulados & Revisão',
      fc_identify: 'Flashcards: Qual estrutura é essa?',
      fc_pinquiz: 'Flashcards: Aperte no alvo',
    };
    const isHubOrResults = this.activeTab === 'simulados' && this.simMode !== 'runner';
    const isLauncher = this.activeTab === 'launcher';

    this.rootEl.innerHTML = `
      ${renderCircuitWatermarkHtml({ variant: 'overlay' })}
      <div class="exam-modal-card ${wideSplit && !isHubOrResults && !isLauncher ? 'is-bases-split' : 'is-bases-wide'}">
        <div class="exam-modal-header">
          <div>
            <div class="exam-modal-kicker">Bases Neuroanatômicas · ${escapeHtml(modeLabelMap[this.activeTab] || 'Prática Seccional')}</div>
            <h2>${iconLayers({ size: 17 })} Prática Seccional &amp; Flashcards</h2>
          </div>
          <div class="bases-header-actions">
            ${
              !isLauncher
                ? `<button type="button" id="btn-bases-switch-mode" class="mini-btn">${iconArrowLeft({ size: 13 })} Trocar Modo</button>`
                : ''
            }
            <button type="button" id="btn-bases-close" class="mini-btn">${iconClose({ size: 13 })} Voltar ao NeuroPsiq 3D</button>
          </div>
        </div>

        ${bodyHtml}
      </div>
    `;

    this.rootEl.querySelector('#btn-bases-close')?.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.close();
    });
    this.rootEl.querySelector('#btn-bases-switch-mode')?.addEventListener('click', () => {
      this._mriCanvasReqId += 1;
      this.activeTab = 'launcher';
      this.session = null;
      this.sliceViewMode = 'photo';
      this._render({ resetBodyScroll: true });
    });
  }

  _renderModeLauncher() {
    const totalSimErrors = getBasesWrongQuestionIds().length;
    const fcWrongCount = getBasesFlashcardWrongAbks().length;
    const totalQuestions = this._getAxes().reduce(
      (sum, rot) => sum + (rot.questions?.length || 0),
      0
    );

    this._renderHeaderShell(`
      <div class="exam-scroll-body bases-launcher-body">
        <div class="bases-launcher-intro">
          <h3>Selecione como deseja praticar</h3>
          <p>Cada modo abre em tela ampla para manter o corte anatômico sempre inteiro e nítido.</p>
        </div>
        <div class="bases-launcher-grid">
          <button type="button" class="bases-launcher-card" data-launch-tab="simulados">
            <div class="bases-launcher-card-top">
              <span class="bases-launcher-icon">${iconChecklist({ size: 22 })}</span>
              ${
                totalSimErrors > 0
                  ? `<span class="bases-tab-badge is-err">${totalSimErrors} erro${totalSimErrors > 1 ? 's' : ''}</span>`
                  : `<span class="pill pill-neutral">${totalQuestions} questões</span>`
              }
            </div>
            <h4>Simulados &amp; Revisão</h4>
            <p>Questões clínicas objetivas A–D e mentais nos 5 eixos, com sorteio automático entre RM T1 e Post-Mortem, Simuladão e Caderno de Erros.</p>
            <span class="bases-launcher-cta">Abrir Simulados</span>
          </button>

          <button type="button" class="bases-launcher-card" data-launch-tab="fc_identify">
            <div class="bases-launcher-card-top">
              <span class="bases-launcher-icon">${iconLayers({ size: 22 })}</span>
              ${
                fcWrongCount > 0
                  ? `<span class="bases-tab-badge is-err">${fcWrongCount} pendente${fcWrongCount > 1 ? 's' : ''}</span>`
                  : '<span class="pill pill-accent">3 planos</span>'
              }
            </div>
            <h4>Flashcards: Qual estrutura é essa?</h4>
            <p>Identifique a estrutura apontada pela seta nos planos Axial, Coronal ou Sagital (escolha livre entre RM T1 e Post-Mortem) com dicas sem spoiler.</p>
            <span class="bases-launcher-cta">Iniciar Flashcards</span>
          </button>

          <button type="button" class="bases-launcher-card" data-launch-tab="fc_pinquiz">
            <div class="bases-launcher-card-top">
              <span class="bases-launcher-icon">${iconTargetReticle({ size: 22 })}</span>
              <span class="pill pill-accent">Mira 3 planos</span>
            </div>
            <h4>Flashcards: Aperte no alvo</h4>
            <p>Localize a estrutura pedida clicando diretamente na mira de 4 barras sobre cortes Axial, Coronal ou Sagital em RM T1 ou Post-Mortem.</p>
            <span class="bases-launcher-cta">Iniciar Desafio</span>
          </button>
        </div>
      </div>
    `);

    this.rootEl.querySelectorAll('.bases-launcher-card[data-launch-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextTab = btn.dataset.launchTab;
        this.activeTab = nextTab;
        this.sliceViewMode = 'photo';
        if (nextTab === 'simulados') {
          this.simMode = 'hub';
          this.session = null;
        } else {
          this._buildFlashcardDeck(false);
        }
        this._render({ resetBodyScroll: true });
      });
    });
  }

  _render({ resetBodyScroll = false, preserveBodyScroll = false } = {}) {
    if (!this.isOpen) return;

    const prevQuestionPane = this.rootEl.querySelector('.bases-question-pane');
    const prevScrollEl = prevQuestionPane || this.rootEl.querySelector('.exam-scroll-body');
    const prevScrollTop = preserveBodyScroll && prevScrollEl ? prevScrollEl.scrollTop : 0;

    if (!this.slicesAtlas || !this.simuladosBank) {
      this._renderHeaderShell(
        '<div class="exam-scroll-body"><p class="empty-msg">Carregando banco de Neurobiologia & Circuitos (RM MNI152)...</p></div>'
      );
      return;
    }

    if (this.activeTab === 'launcher') {
      this._renderModeLauncher();
    } else if (this.activeTab === 'simulados') {
      if (this.simMode === 'runner' && this.session) {
        this._renderSimRunner();
      } else if (this.simMode === 'results' && this.session) {
        this._renderSimResults();
      } else {
        this.simMode = 'hub';
        this._renderSimHub();
      }
    } else {
      this._renderFlashcardsTab();
    }

    const nextQuestionPane = this.rootEl.querySelector('.bases-question-pane');
    const nextScrollEl = nextQuestionPane || this.rootEl.querySelector('.exam-scroll-body');
    if (nextScrollEl) {
      if (resetBodyScroll) nextScrollEl.scrollTop = 0;
      else if (preserveBodyScroll) nextScrollEl.scrollTop = prevScrollTop;
    }
  }

  // ---------------------------------------------------------------------------
  // Tab 1: Simulados Hub / Runner / Results
  // ---------------------------------------------------------------------------

  _renderSimHub() {
    const axes = this._getAxes();
    const scopePills = [
      { id: 'all', label: `Todos os Eixos (Eixo 1–${axes.length})` },
      ...axes.map((r) => ({
        id: r.id,
        label: `Eixo ${r.number}${r.id === this.activeAxisId ? ' · Atual' : ''}`,
        title: r.title,
      })),
    ];

    const scopeHtml = scopePills
      .map(
        (sp) => `
        <button
          type="button"
          class="exam-scope-pill ${this.scopeFilter === sp.id ? 'is-active' : ''}"
          data-mscope-id="${sp.id}"
          ${sp.title ? `title="${escapeHtml(sp.title)}"` : ''}
        >${escapeHtml(sp.label)}</button>
      `
      )
      .join('');

    const allWrongIds = getBasesWrongQuestionIds();
    const scopedWrongEntries = this._filterQuestionIdsByScope(allWrongIds, this.scopeFilter);
    const allFlaggedIds = getBasesFlaggedQuestionIds();
    const scopedFlaggedEntries = this._filterQuestionIdsByScope(allFlaggedIds, this.scopeFilter);

    const isFiltered = this.scopeFilter !== 'all';
    const wrongHint =
      isFiltered && allWrongIds.length > scopedWrongEntries.length
        ? ` (${allWrongIds.length} no total)`
        : '';
    const flaggedHint =
      isFiltered && allFlaggedIds.length > scopedFlaggedEntries.length
        ? ` (${allFlaggedIds.length} no total)`
        : '';

    const specialCardsHtml = `
      <div class="exam-special-cards bases-special-cards">
        <div class="exam-special-card is-simuladao">
          <div class="exam-special-top">
            <span class="exam-special-badge">Prova Mista · 5 Eixos</span>
            <strong>20 questões</strong>
          </div>
          <h3>${iconShuffle({ size: 15 })} Simuladão Embaralhado</h3>
          <p>
            Sorteia 4 questões de cada um dos 5 eixos misturando objetivas A–D e mentais em ordem aleatória.
          </p>
          <button type="button" id="btn-bases-simuladao" class="exam-primary-btn is-amber">
            Gerar Simuladão (20 questões)
          </button>
        </div>

        <div class="exam-special-card is-wrong-notebook">
          <div class="exam-special-top">
            <span class="exam-special-badge">Caderno de Erros</span>
            <strong>${scopedWrongEntries.length} pendente${scopedWrongEntries.length === 1 ? '' : 's'}${wrongHint}</strong>
          </div>
          <h3>Refazer Só as que Errei</h3>
          <p>
            Reúne as questões erradas nos eixos (objetivas e mentais). Ao acertar aqui, sai da fila de pendências.
          </p>
          <button
            type="button"
            id="btn-bases-wrong-notebook"
            class="exam-primary-btn is-danger"
            ${scopedWrongEntries.length === 0 ? 'disabled' : ''}
          >
            ${
              scopedWrongEntries.length > 0
                ? `${iconRotateCcw({ size: 13 })} Refazer Erros (${scopedWrongEntries.length})`
                : '✓ Nenhum erro pendente neste filtro'
            }
          </button>
        </div>

        <div class="exam-special-card is-flagged-review">
          <div class="exam-special-top">
            <span class="exam-special-badge">Revisão Dirigida</span>
            <strong>${scopedFlaggedEntries.length} marcada${scopedFlaggedEntries.length === 1 ? '' : 's'}${flaggedHint}</strong>
          </div>
          <h3>Marcadas com Bandeirinha</h3>
          <p>
            Questões sinalizadas por você com bandeirinha durante os simulados para revisar antes da prova prática.
          </p>
          <button
            type="button"
            id="btn-bases-flagged-review"
            class="exam-primary-btn is-amber"
            ${scopedFlaggedEntries.length === 0 ? 'disabled' : ''}
          >
            ${
              scopedFlaggedEntries.length > 0
                ? `${iconFlag({ size: 13 })} Revisar Marcadas (${scopedFlaggedEntries.length})`
                : 'Nenhuma questão marcada neste filtro'
            }
          </button>
        </div>
      </div>
    `;

    const visibleAxes =
      this.scopeFilter === 'all'
        ? axes
        : axes.filter((r) => r.id === this.scopeFilter);

    const cardsHtml = visibleAxes
      .map((rot) => {
        const attempt = getBasesExamAttempt(rot.id);
        const answeredCount = Object.keys(attempt.answers).length;
        const total = rot.questions.length;
        const mcqCount = (rot.questions || []).filter((q) => q.type !== 'mental').length;
        const mentalCount = (rot.questions || []).filter((q) => q.type === 'mental').length;
        const pct = total > 0 ? Math.round((answeredCount / total) * 100) : 0;
        const scoreHtml = attempt.lastScore
          ? `<span class="exam-score-pill">${attempt.lastScore.correct}/${attempt.lastScore.total} · ${attempt.lastScore.percent}%</span>`
          : '<span class="exam-score-pill is-muted">Sem nota</span>';

        let mainBtnLabel = 'Iniciar Prova';
        let restart = false;
        if (attempt.completed) {
          mainBtnLabel = 'Refazer Prova';
          restart = true;
        } else if (answeredCount > 0) {
          mainBtnLabel = `Continuar (Q${Math.min(attempt.currentIndex + 1, total)}/${total})`;
        }

        const resultBtnHtml =
          attempt.completed || answeredCount >= total
            ? `<button type="button" class="mini-btn bases-view-res-btn" data-mrot-id="${rot.id}">Ver Resultado</button>`
            : '';

        return `
          <article class="exam-card track-neuro">
            <div class="exam-card-top">
              <span class="exam-track-badge">${mcqCount} A–D · ${mentalCount} Mentais · Cortes Axiais MNI152</span>
              ${scoreHtml}
            </div>
            <h4>${escapeHtml(rot.shortTitle || rot.title)}</h4>
            <p class="exam-card-sub">${escapeHtml(rot.subtitle || '')}</p>
            <div class="exam-progress-meta">
              <span>Progresso: <strong>${answeredCount}/${total}</strong> questões</span>
              <span>${pct}%</span>
            </div>
            <div class="exam-progress-bar">
              <div class="exam-progress-fill" style="width:${pct}%"></div>
            </div>
            <div class="exam-card-actions">
              <button
                type="button"
                class="exam-primary-btn bases-start-rot-btn"
                data-mrot-id="${rot.id}"
                data-restart="${restart ? 'true' : 'false'}"
              >${mainBtnLabel}</button>
              ${resultBtnHtml}
            </div>
          </article>
        `;
      })
      .join('');

    const totalAllQuestions = axes.reduce((acc, ax) => acc + (ax.questions?.length || 0), 0);

    this._renderHeaderShell(`
      <div class="exam-scope-bar" role="tablist" aria-label="Filtrar Simulados por Eixo">
        ${scopeHtml}
      </div>
      <div class="exam-scroll-body">
        ${specialCardsHtml}
        <section class="exam-problem-group">
          <div class="exam-problem-head">
            <h3>Simulados por Eixo (${axes.length} Eixos · ${totalAllQuestions} Questões · RM MNI152)</h3>
          </div>
          <div class="exam-hub-grid">${cardsHtml}</div>
        </section>
      </div>
    `);

    this.rootEl.querySelectorAll('.exam-scope-pill[data-mscope-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.scopeFilter = btn.dataset.mscopeId;
        this._renderSimHub();
      });
    });

    this.rootEl.querySelector('#btn-bases-simuladao')?.addEventListener('click', () => {
      this._startSimuladao();
    });

    this.rootEl.querySelector('#btn-bases-wrong-notebook')?.addEventListener('click', () => {
      const entries = this._filterQuestionIdsByScope(
        getBasesWrongQuestionIds(),
        this.scopeFilter
      );
      if (entries.length === 0) return;
      this._startDynamicSession({
        type: 'wrong_notebook',
        title: 'Caderno de Erros — Bases Neuroanatômicas',
        subtitle:
          this.scopeFilter === 'all'
            ? 'Todos os Eixos (Eixo 1–5)'
            : this._getAxisMeta(this.scopeFilter)?.shortTitle || '',
        questions: entries.map((e) => e.question),
      });
    });

    this.rootEl.querySelector('#btn-bases-flagged-review')?.addEventListener('click', () => {
      const entries = this._filterQuestionIdsByScope(
        getBasesFlaggedQuestionIds(),
        this.scopeFilter
      );
      if (entries.length === 0) return;
      this._startDynamicSession({
        type: 'flagged_review',
        title: 'Marcadas com Bandeirinha — Bases Neuroanatômicas',
        subtitle:
          this.scopeFilter === 'all'
            ? 'Todos os Eixos (Eixo 1–5)'
            : this._getAxisMeta(this.scopeFilter)?.shortTitle || '',
        questions: entries.map((e) => e.question),
      });
    });

    this.rootEl.querySelectorAll('.bases-start-rot-btn[data-mrot-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._startRegularExam(btn.dataset.mrotId, {
          restart: btn.dataset.restart === 'true',
        });
      });
    });

    this.rootEl.querySelectorAll('.bases-view-res-btn[data-mrot-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rot = this._getAxisMeta(btn.dataset.mrotId);
        if (!rot) return;
        this.session = {
          type: 'exam',
          id: rot.id,
          title: rot.title,
          subtitle: rot.subtitle || rot.shortTitle,
          axis: rot,
          questions: rot.questions,
          removedFromWrongIds: new Set(),
          mentalRevealedIds: new Set(),
          currentIndex: 0,
        };
        this.resultsFilter = 'all';
        this.simMode = 'results';
        this._render({ resetBodyScroll: true });
      });
    });
  }

  _renderSimRunner() {
    const s = this.session;
    const questions = s.questions || [];
    const total = questions.length;
    const idx = Math.max(0, Math.min(total - 1, s.currentIndex));
    s.currentIndex = idx;
    const q = questions[idx];

    const answers = this._getSessionAnswers();
    const eliminated = this._getSessionEliminated();
    const ans = answers[q.id] || null;
    const isAnswered = Boolean(ans);
    const isCorrect = isAnswered && this._isQuestionCorrect(q, ans);
    const isMental = q.type === 'mental';
    const mentalRevealed = isMental && (isAnswered || s.mentalRevealedIds.has(q.id));
    const sliceRevealed = isMental ? mentalRevealed : isAnswered;

    const elimSet = new Set(eliminated[q.id] || []);
    const flagged = isBasesQuestionFlagged(q.id);
    const answeredTotal = questions.filter((item) => Boolean(answers[item.id])).length;

    const st = this.slicesAtlas?.structures?.[q.targetAbk];
    const captionHtml =
      sliceRevealed && st
        ? `<span class="bases-swatch-dot" style="background:${st.color}"></span><strong>${escapeHtml(st.namePt)}</strong>${st.region ? ` <small>(${escapeHtml(st.region)})</small>` : ''}`
        : '<span>Identifique a estrutura apontada pela <strong>seta vermelha</strong> no corte axial.</span>';

    const slicePaneHtml = this._renderSlicePaneHtml({
      sliceId: q.sliceId,
      targetAbk: q.targetAbk,
      revealed: sliceRevealed,
      pinMode: false,
      captionText: captionHtml,
      allowPlaneSwitch: false,
      lockedBeforeReveal: !sliceRevealed,
      forcePlane: 'axial',
    });

    const navDotsHtml = questions
      .map((item, qIdx) => {
        const itemAns = answers[item.id];
        let stateCls = 'is-pending';
        if (itemAns) {
          stateCls = this._isQuestionCorrect(item, itemAns) ? 'is-correct' : 'is-wrong';
        }
        const currCls = qIdx === idx ? 'is-current' : '';
        const flagCls = isBasesQuestionFlagged(item.id) ? 'is-flagged' : '';
        const mentalCls = item.type === 'mental' ? 'is-mental-dot' : '';
        return `
          <button
            type="button"
            class="exam-nav-dot ${stateCls} ${currCls} ${flagCls} ${mentalCls}"
            data-mq-idx="${qIdx}"
            title="Questão ${qIdx + 1}${item.type === 'mental' ? ' (Resposta Mental)' : ''}"
          >${qIdx + 1}</button>
        `;
      })
      .join('');

    const removedTagHtml =
      isCorrect && s.removedFromWrongIds?.has(q.id)
        ? '<span class="exam-removed-wrong-tag">✓ Removida do Caderno de Erros</span>'
        : '';

    let interactionHtml = '';
    if (!isMental) {
      const optionsHtml = ['A', 'B', 'C', 'D']
        .map((letter) => {
          const optText = q.options?.[letter] || '';
          const isElim = elimSet.has(letter);
          const isChosen = ans === letter;
          const isRightOpt = q.correctOption === letter;

          const classes = ['exam-opt-wrap'];
          if (!isAnswered && isElim) classes.push('is-eliminated');
          if (isAnswered && isElim) classes.push('was-eliminated');
          if (isAnswered) {
            if (isRightOpt) classes.push('is-correct-choice');
            else if (isChosen) classes.push('is-wrong-choice');
          }

          const strikeTitle = isAnswered
            ? 'Alternativa travada após resposta'
            : isElim
            ? 'Desfazer risco desta alternativa'
            : 'Riscar / descartar alternativa (sem enviar resposta)';

          return `
            <div class="${classes.join(' ')}">
              <button
                type="button"
                class="exam-opt-btn"
                data-mletter="${letter}"
                ${isAnswered ? 'disabled' : ''}
              >
                <span class="exam-opt-letter">${letter}</span>
                <span class="exam-opt-text">${escapeHtml(optText)}</span>
              </button>
              <button
                type="button"
                class="exam-opt-strike"
                data-mstrike="${letter}"
                title="${strikeTitle}"
                aria-label="${strikeTitle}"
                aria-pressed="${isElim ? 'true' : 'false'}"
                ${isAnswered ? 'disabled' : ''}
              >✂</button>
            </div>
          `;
        })
        .join('');

      const feedbackHtml = isAnswered
        ? `
          <div class="exam-feedback-banner ${isCorrect ? 'is-correct' : 'is-wrong'}" role="status">
            <div class="exam-feedback-status">
              <strong>${isCorrect ? '✓ Resposta Correta' : `✕ Incorreta — Gabarito: ${escapeHtml(q.correctOption)}`}</strong>
              ${removedTagHtml}
            </div>
          </div>
          <div class="exam-justification-box">
            <div class="exam-just-heading">Gabarito Comentado</div>
            <div class="exam-just-body">${formatParagraphsHtml(q.explanation)}</div>
          </div>
        `
        : '';

      interactionHtml = `
        <div class="exam-opt-hint">
          Dica: clique em <strong>✂</strong> à direita (ou botão direito) para riscar alternativas antes de responder. Clique direto na alternativa para responder.
        </div>
        <div class="exam-options-list">${optionsHtml}</div>
        ${feedbackHtml}
      `;
    } else {
      const revealBtnHtml = !mentalRevealed
        ? `
          <button type="button" id="btn-bases-reveal-mental" class="exam-primary-btn bases-reveal-btn">
            Ver Espelho de Resposta
          </button>
        `
        : '';

      const mirrorHtml = mentalRevealed
        ? `
          <div class="bases-mental-answer-box">
            <div class="exam-just-heading">Espelho de Resposta</div>
            <div class="exam-just-body">${formatParagraphsHtml(q.mentalAnswer)}</div>
          </div>
          <div class="exam-justification-box">
            <div class="exam-just-heading">Gabarito Comentado</div>
            <div class="exam-just-body">${formatParagraphsHtml(q.explanation)}</div>
          </div>
          ${
            !isAnswered
              ? `
                <div class="bases-selfgrade-row">
                  <button type="button" id="btn-bases-mental-miss" class="exam-primary-btn is-danger">
                    ✕ Errei (enviar p/ Caderno de Erros)
                  </button>
                  <button type="button" id="btn-bases-mental-hit" class="exam-primary-btn is-success">
                    ✓ Acertei na cabeça
                  </button>
                </div>
              `
              : `
                <div class="exam-feedback-banner ${isCorrect ? 'is-correct' : 'is-wrong'}" role="status">
                  <div class="exam-feedback-status">
                    <strong>${isCorrect ? '✓ Autoavaliação: Acertei na cabeça' : '✕ Autoavaliação: Errei — enviada para o Caderno de Erros'}</strong>
                    ${removedTagHtml}
                  </div>
                </div>
              `
          }
        `
        : '';

      interactionHtml = `
        <div class="bases-mental-prompt-box">
          <strong>Questão de Resposta Mental:</strong> responda na sua cabeça identificando a estrutura apontada pela seta vermelha e correlacionando com o comando acima (sem campo de digitação).
        </div>
        ${revealBtnHtml}
        ${mirrorHtml}
      `;
    }

    const isLast = idx >= total - 1;
    const rotMeta = q.axisTitle || this.questionById.get(q.id)?.axis?.shortTitle || '';

    this._renderHeaderShell(
      `
        <div class="bases-runner-subbar">
          <div class="exam-runner-head-left">
            <button type="button" id="btn-bases-back-hub" class="mini-btn">← Voltar às Provas</button>
            <div class="exam-runner-title-wrap">
              <div class="exam-modal-kicker">${escapeHtml(rotMeta || s.subtitle)}</div>
              <h3>${escapeHtml(s.title)}</h3>
            </div>
          </div>
          <div class="exam-runner-head-right">
            <span class="bases-type-pill ${isMental ? 'is-mental' : 'is-mcq'}">${isMental ? 'Resposta Mental' : 'Objetiva A–D'}</span>
            <span class="exam-counter-pill">Questão ${idx + 1} de ${total}</span>
            <button
              type="button"
              id="btn-bases-flag-q"
              class="exam-flag-btn ${flagged ? 'is-flagged' : ''}"
              aria-pressed="${flagged ? 'true' : 'false'}"
            >${iconFlag({ size: 13 })} ${flagged ? 'Marcada p/ revisar' : 'Marcar para revisar'}</button>
          </div>
        </div>

        <div class="exam-nav-strip" role="navigation" aria-label="Navegação das Questões">
          ${navDotsHtml}
        </div>

        <div class="bases-split-body">
          ${slicePaneHtml}
          <div class="bases-question-pane">
            <div class="exam-q-stem">${formatParagraphsHtml(q.stem)}</div>
            <div class="bases-q-command">${escapeHtml(q.command)}</div>
            ${interactionHtml}
          </div>
        </div>

        <div class="exam-runner-footer">
          <button type="button" id="btn-bases-prev" class="mini-btn" ${idx === 0 ? 'disabled' : ''}>
            ◀ Anterior
          </button>
          <span class="exam-answered-count">Respondidas: <strong>${answeredTotal}</strong> de ${total}</span>
          <div class="bases-footer-right">
            ${
              answeredTotal > 0 && !isLast
                ? '<button type="button" id="btn-bases-finish-early" class="mini-btn">Ver Resultado</button>'
                : ''
            }
            ${
              isLast
                ? '<button type="button" id="btn-bases-finish" class="exam-primary-btn">Finalizar e Ver Resultado</button>'
                : '<button type="button" id="btn-bases-next" class="exam-primary-btn">Próxima ▶</button>'
            }
          </div>
        </div>
      `,
      { wideSplit: true }
    );

    this._bindSlicePaneEvents();

    this.rootEl.querySelector('#btn-bases-back-hub')?.addEventListener('click', () => {
      this.simMode = 'hub';
      this.session = null;
      this._render({ resetBodyScroll: true });
    });

    this.rootEl.querySelector('#btn-bases-flag-q')?.addEventListener('click', () => {
      toggleBasesQuestionFlag(q.id);
      this.onProgressChanged?.();
      this._render({ preserveBodyScroll: true });
    });

    this.rootEl.querySelectorAll('.exam-nav-dot[data-mq-idx]').forEach((dot) => {
      dot.addEventListener('click', () => {
        this._goToQuestion(Number(dot.dataset.mqIdx));
      });
    });

    this.rootEl.querySelectorAll('.exam-opt-btn[data-mletter]').forEach((btn) => {
      const letter = btn.dataset.mletter;
      btn.addEventListener('click', () => {
        this._recordAnswer(q, letter, letter === q.correctOption);
      });
      btn.addEventListener('contextmenu', (e) => {
        if (!isAnswered) {
          e.preventDefault();
          this._toggleEliminated(q, letter);
        }
      });
    });

    this.rootEl.querySelectorAll('.exam-opt-strike[data-mstrike]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this._toggleEliminated(q, btn.dataset.mstrike);
      });
    });

    this.rootEl.querySelector('#btn-bases-reveal-mental')?.addEventListener('click', () => {
      s.mentalRevealedIds.add(q.id);
      this._render({ preserveBodyScroll: true });
    });

    this.rootEl.querySelector('#btn-bases-mental-hit')?.addEventListener('click', () => {
      this._recordAnswer(q, 'MENTAL_HIT', true);
    });
    this.rootEl.querySelector('#btn-bases-mental-miss')?.addEventListener('click', () => {
      this._recordAnswer(q, 'MENTAL_MISS', false);
    });

    this.rootEl.querySelector('#btn-bases-prev')?.addEventListener('click', () => {
      this._goToQuestion(idx - 1);
    });
    this.rootEl.querySelector('#btn-bases-next')?.addEventListener('click', () => {
      this._goToQuestion(idx + 1);
    });
    this.rootEl.querySelector('#btn-bases-finish')?.addEventListener('click', () => {
      this._finishSession();
    });
    this.rootEl.querySelector('#btn-bases-finish-early')?.addEventListener('click', () => {
      this._finishSession();
    });
  }

  _renderSimResults() {
    const s = this.session;
    const questions = s.questions || [];
    const answers = this._getSessionAnswers();

    let correctCount = 0;
    let wrongCount = 0;
    let blankCount = 0;
    const wrongQuestions = [];

    questions.forEach((q, qIdx) => {
      const ans = answers[q.id];
      if (!ans) {
        blankCount += 1;
      } else if (this._isQuestionCorrect(q, ans)) {
        correctCount += 1;
      } else {
        wrongCount += 1;
        wrongQuestions.push({ q, qIdx });
      }
    });

    const total = questions.length;
    const pct = total > 0 ? Math.round((correctCount / total) * 100) : 0;
    const flaggedCount = questions.filter((q) => isBasesQuestionFlagged(q.id)).length;

    const filteredItems = questions
      .map((q, qIdx) => ({
        q,
        qIdx,
        ans: answers[q.id] || null,
        flagged: isBasesQuestionFlagged(q.id),
      }))
      .filter((item) => {
        if (this.resultsFilter === 'wrong') {
          return item.ans && !this._isQuestionCorrect(item.q, item.ans);
        }
        if (this.resultsFilter === 'flagged') {
          return item.flagged;
        }
        return true;
      });

    const listHtml =
      filteredItems.length > 0
        ? filteredItems
            .map(({ q, qIdx, ans, flagged }) => {
              const isOk = Boolean(ans && this._isQuestionCorrect(q, ans));
              let statusLabel = 'Em branco';
              if (ans) {
                if (q.type === 'mental') {
                  statusLabel = isOk ? 'Mental: Acertou' : 'Mental: Errou';
                } else {
                  statusLabel = isOk
                    ? `Correta (${ans})`
                    : `Errou (${ans} · Gab: ${q.correctOption})`;
                }
              }
              const cls = !ans ? 'is-blank' : isOk ? 'is-ok' : 'is-err';
              const previewText = q.command || q.stem || '';
              const previewStem =
                previewText.length > 135 ? `${previewText.slice(0, 132)}...` : previewText;

              const stName = this.slicesAtlas?.structures?.[q.targetAbk]?.namePt || 'Estrutura';

              return `
                <button type="button" class="exam-res-item ${cls}" data-mopen-qidx="${qIdx}">
                  <div class="exam-res-item-head">
                    <strong>Questão ${qIdx + 1} · ${q.type === 'mental' ? 'Mental' : 'A–D'} (${escapeHtml(stName)})</strong>
                    <div class="exam-res-badges">
                      ${flagged ? `<span class="exam-res-flag">${iconFlag({ size: 11 })} Revisar</span>` : ''}
                      <span class="exam-res-status ${cls}">${statusLabel}</span>
                    </div>
                  </div>
                  <p>${escapeHtml(previewStem)}</p>
                </button>
              `;
            })
            .join('')
        : '<p class="empty-msg">Nenhuma questão corresponde a este filtro.</p>';

    this._renderHeaderShell(`
      <div class="exam-scroll-body">
        <div class="exam-results-summary">
          <div class="exam-score-hero ${pct >= 70 ? 'is-good' : pct >= 50 ? 'is-mid' : 'is-low'}">
            <strong>${correctCount}/${total}</strong>
            <span>${pct}% de acerto · ${escapeHtml(s.title)}</span>
          </div>
          <div class="exam-results-kpis">
            <div class="exam-kpi"><span>Acertos</span><strong class="txt-ok">${correctCount}</strong></div>
            <div class="exam-kpi"><span>Erros</span><strong class="txt-err">${wrongCount}</strong></div>
            <div class="exam-kpi"><span>Em branco</span><strong>${blankCount}</strong></div>
            <div class="exam-kpi"><span>Marcadas ${iconFlag({ size: 11 })}</span><strong class="txt-amber">${flaggedCount}</strong></div>
          </div>
        </div>

        <div class="exam-results-actions">
          <button
            type="button"
            id="btn-mresults-redo-wrong"
            class="exam-primary-btn is-danger"
            ${wrongQuestions.length === 0 ? 'disabled' : ''}
          >${iconRotateCcw({ size: 13 })} Refazer Só as que Errei (${wrongQuestions.length})</button>
          <button type="button" id="btn-mresults-redo-full" class="mini-btn">
            ↻ Refazer Prova Completa
          </button>
          <button type="button" id="btn-mresults-back-hub" class="mini-btn">
            ← Voltar às Bases
          </button>
        </div>

        <div class="exam-results-filter-bar" role="tablist">
          <button type="button" class="exam-scope-pill ${this.resultsFilter === 'all' ? 'is-active' : ''}" data-mres-filter="all">
            Todas (${total})
          </button>
          <button type="button" class="exam-scope-pill ${this.resultsFilter === 'wrong' ? 'is-active' : ''}" data-mres-filter="wrong">
            Erradas (${wrongCount})
          </button>
          <button type="button" class="exam-scope-pill ${this.resultsFilter === 'flagged' ? 'is-active' : ''}" data-mres-filter="flagged">
            Marcadas para Revisar (${flaggedCount})
          </button>
        </div>

        <div class="exam-results-list">${listHtml}</div>
      </div>
    `);

    this.rootEl.querySelector('#btn-mresults-back-hub')?.addEventListener('click', () => {
      this.simMode = 'hub';
      this.session = null;
      this._render({ resetBodyScroll: true });
    });

    this.rootEl.querySelector('#btn-mresults-redo-wrong')?.addEventListener('click', () => {
      if (wrongQuestions.length === 0) return;
      this._startDynamicSession({
        type: 'redo_wrong',
        title: `Refazendo Erros — ${s.title}`,
        subtitle: `${wrongQuestions.length} questão(ões) errada(s)`,
        sourceExamId: s.id,
        questions: wrongQuestions.map((w) => w.q),
      });
    });

    this.rootEl.querySelector('#btn-mresults-redo-full')?.addEventListener('click', () => {
      if (s.type === 'exam') {
        this._startRegularExam(s.id, { restart: true });
      } else if (s.type === 'simuladao') {
        this._startSimuladao();
      } else {
        this._startDynamicSession({
          type: s.type,
          title: s.title,
          subtitle: s.subtitle,
          sourceExamId: s.sourceExamId,
          questions: s.questions,
        });
      }
    });

    this.rootEl.querySelectorAll('[data-mres-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.resultsFilter = btn.dataset.mresFilter;
        this._renderSimResults();
      });
    });

    this.rootEl.querySelectorAll('.exam-res-item[data-mopen-qidx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.simMode = 'runner';
        this._goToQuestion(Number(btn.dataset.mopenQidx));
      });
    });
  }

  // ---------------------------------------------------------------------------
  // Tabs 2 & 3: Flashcards ("Qual estrutura é essa?" & "Aperte no alvo")
  // ---------------------------------------------------------------------------

  _renderFlashcardsTab() {
    const isPinMode = this.activeTab === 'fc_pinquiz';
    const wrongAbks = getBasesFlashcardWrongAbks();
    const flaggedAbks = getBasesFlashcardFlaggedAbks();
    const disorders = this.slicesAtlas?.disorders || [];

    // Compute total cards across selected disorders for "Todas do Filtro" pill
    const allDisorderAbks = new Set();
    for (const d of disorders) {
      if (!this.fcDisorderIds.has(d.id)) continue;
      for (const item of d.structures || []) {
        if (this.fcOnlyGabarito && !item.isExamHighlight) continue;
        allDisorderAbks.add(item.abk);
      }
    }

    const wrongInFilterCount = [...allDisorderAbks].filter((a) => wrongAbks.includes(a)).length;
    const flaggedInFilterCount = [...allDisorderAbks].filter((a) => flaggedAbks.includes(a)).length;

    const disorderChipsHtml = disorders
      .map((d) => {
        const checked = this.fcDisorderIds.has(d.id);
        return `
          <button
            type="button"
            class="bases-fc-disorder-chip ${checked ? 'is-checked' : ''}"
            data-fc-did="${escapeHtml(d.id)}"
            style="--chip-color:${d.color}"
          >
            <span class="bases-chip-dot" style="background:${d.color}"></span>
            <span>${escapeHtml(d.shortName)}</span>
          </button>
        `;
      })
      .join('');

    const filterStripHtml = `
      <div class="bases-fc-filter-bar">
        <div class="bases-fc-filter-top">
          <div class="bases-fc-source-pills" role="group" aria-label="Origem do Baralho">
            <button type="button" class="exam-scope-pill ${this.fcDeckSource === 'all' ? 'is-active' : ''}" data-fc-src="all">
              Todas do Filtro (${allDisorderAbks.size})
            </button>
            <button type="button" class="exam-scope-pill is-danger-pill ${this.fcDeckSource === 'wrong' ? 'is-active' : ''}" data-fc-src="wrong">
              ${iconRotateCcw({ size: 12 })} Só Erros (${wrongInFilterCount}${wrongAbks.length > wrongInFilterCount ? ` / ${wrongAbks.length}` : ''})
            </button>
            <button type="button" class="exam-scope-pill is-amber-pill ${this.fcDeckSource === 'flagged' ? 'is-active' : ''}" data-fc-src="flagged">
              ${iconFlag({ size: 12 })} Só Marcadas (${flaggedInFilterCount}${flaggedAbks.length > flaggedInFilterCount ? ` / ${flaggedAbks.length}` : ''})
            </button>
          </div>
          <div class="bases-fc-quick-actions">
            <label class="bases-fc-gab-check">
              <input type="checkbox" id="chk-bases-fc-gab" ${this.fcOnlyGabarito ? 'checked' : ''} />
              <span>★ Só Gabarito</span>
            </label>
            <button type="button" id="btn-bases-fc-prova" class="mini-btn">Da Prova</button>
            <button type="button" id="btn-bases-fc-all" class="mini-btn">Todos</button>
            <button type="button" id="btn-bases-fc-reshuffle" class="mini-btn">${iconShuffle({ size: 12 })} Embaralhar</button>
          </div>
        </div>
        <details class="bases-fc-disorder-fold" id="bases-fc-disorder-fold" ${this.fcFilterExpanded ? 'open' : ''}>
          <summary class="bases-fc-disorder-summary">Filtrar transtornos (${this.fcDisorderIds.size}/${disorders.length})</summary>
          <div class="bases-fc-disorder-row">${disorderChipsHtml}</div>
        </details>
      </div>
    `;

    const card = this._getActiveFlashcard();
    if (!card) {
      const hasAnyOther =
        (this.fcDeckSource === 'wrong' && wrongAbks.length > 0) ||
        (this.fcDeckSource === 'flagged' && flaggedAbks.length > 0);
      const emptyMsg =
        this.fcDeckSource === 'wrong'
          ? 'Nenhuma estrutura pendente no Caderno de Erros para os transtornos filtrados.'
          : this.fcDeckSource === 'flagged'
          ? 'Nenhuma estrutura marcada para revisão nos transtornos filtrados.'
          : 'Selecione pelo menos um transtorno acima para montar o baralho.';

      this._renderHeaderShell(
        `
          ${filterStripHtml}
          <div class="exam-scroll-body">
            <div class="bases-empty-deck">
              <p>${emptyMsg}</p>
              ${
                hasAnyOther
                  ? '<button type="button" id="btn-bases-fc-expand-all" class="exam-primary-btn">Mostrar de todos os transtornos</button>'
                  : this.fcDeckSource !== 'all'
                  ? '<button type="button" id="btn-bases-fc-back-all" class="exam-primary-btn">Voltar para Todas do Filtro</button>'
                  : ''
              }
            </div>
          </div>
        `
      );
      this._bindFlashcardFilterEvents();
      this.rootEl.querySelector('#btn-bases-fc-expand-all')?.addEventListener('click', () => {
        this.fcDisorderIds = new Set(disorders.map((d) => d.id));
        this.fcOnlyGabarito = false;
        this._buildFlashcardDeck(false);
        this._render({ resetBodyScroll: true });
      });
      this.rootEl.querySelector('#btn-bases-fc-back-all')?.addEventListener('click', () => {
        this.fcDeckSource = 'all';
        this._buildFlashcardDeck(false);
        this._render({ resetBodyScroll: true });
      });
      return;
    }

    const st = this.slicesAtlas.structures[card.abk];
    const isFlagged = isBasesFlashcardFlagged(card.abk);

    const roleCardsHtml = card.disordersMatching
      .map(
        (m) => `
          <div class="bases-role-card">
            <div class="bases-role-head">
              <span style="color:${m.color}">● ${escapeHtml(m.shortName)}</span>
              ${m.isExamHighlight ? '<span class="bases-gab-tag">★ Gabarito</span>' : ''}
            </div>
            <p>${escapeHtml(m.role)}</p>
          </div>
        `
      )
      .join('');

    const sliceCaptionHtml = isPinMode
      ? this.fcPinFeedback
        ? `<span>${escapeHtml(this.fcPinFeedback.text)}</span>`
        : `<span>Alvo atual: <strong>${escapeHtml(st.namePt)}</strong> — passe o mouse para ver as miras ou clique em <strong>Mostrar Alvos</strong>.</span>`
      : this.fcRevealed
      ? `<span class="bases-swatch-dot" style="background:${st.color}"></span><strong>${escapeHtml(st.namePt)}</strong>${st.region ? ` <small>(${escapeHtml(st.region)})</small>` : ''}`
      : '<span><strong>Qual estrutura é essa?</strong> Observe a seta vermelha e tente lembrar antes de revelar.</span>';

    const slicePaneHtml = this._renderSlicePaneHtml({
      sliceId: card.sliceId,
      targetAbk: card.abk,
      revealed: this.fcRevealed,
      pinMode: isPinMode,
      captionText: sliceCaptionHtml,
      allowPlaneSwitch: true,
      lockedBeforeReveal: false,
    });

    const scoreboardHtml = `
      <div class="bases-fc-score-head">
        <span class="exam-counter-pill">Card ${this.fcIndex + 1} de ${this.fcDeck.length}</span>
        <div class="bases-fc-stats">
          <span class="txt-ok">${iconCheck({ size: 12 })} ${this.fcHits}</span>
          <span class="txt-err">${iconClose({ size: 12 })} ${this.fcMisses}</span>
          <span class="txt-amber">${iconActivity({ size: 12 })} ${this.fcStreak}</span>
        </div>
        <button
          type="button"
          id="btn-bases-fc-flag"
          class="exam-flag-btn ${isFlagged ? 'is-flagged' : ''}"
          aria-pressed="${isFlagged ? 'true' : 'false'}"
        >${iconFlag({ size: 12 })} ${isFlagged ? 'Marcada' : 'Marcar'}</button>
      </div>
    `;

    let rightCardHtml = '';
    if (!isPinMode) {
      // Tab 2: "Qual estrutura é essa?"
      const disorderNames = card.disordersMatching.map((m) => m.shortName).join(', ');
      const safeHint = card.disordersMatching.length
        ? sanitizeHintRole(card.disordersMatching[0].role, st)
        : '';

      rightCardHtml = `
        <div class="bases-fc-card">
          ${scoreboardHtml}
          <h3 class="bases-fc-prompt">Qual estrutura anatômica está apontada pela seta vermelha?</h3>

          ${
            !this.fcRevealed
              ? `
                <div class="bases-fc-actions-row">
                  <button type="button" id="btn-bases-fc-hint" class="mini-btn">Dica Clínica (sem spoiler)</button>
                  <button type="button" id="btn-bases-fc-reveal" class="exam-primary-btn">Mostrar Resposta (Espaço)</button>
                </div>
                ${
                  this.fcHintShown
                    ? `
                      <div class="bases-fc-hint-box">
                        <div><strong>Região:</strong> ${escapeHtml(st.region)}</div>
                        <div><strong>Transtorno(s):</strong> ${escapeHtml(disorderNames)}</div>
                        <div><strong>Papel clínico:</strong> ${escapeHtml(safeHint)}</div>
                      </div>
                    `
                    : ''
                }
              `
              : `
                <div class="bases-fc-answer-card">
                  <div class="bases-fc-answer-head">
                    <span class="bases-swatch-lg" style="background:${st.color}"></span>
                    <div>
                      <h4>${escapeHtml(st.namePt)}</h4>
                      ${st.region ? `<div class="bases-fc-answer-en">${escapeHtml(st.region)}</div>` : ''}
                    </div>
                  </div>
                  <div class="bases-fc-plates">Aparece nos cortes: ${(st.plates || []).map((p) => String(p).padStart(2, '0')).join(', ')}</div>
                  <div class="bases-role-list">${roleCardsHtml}</div>
                </div>
                <div class="bases-selfgrade-row">
                  <button type="button" id="btn-bases-fc-miss" class="exam-primary-btn is-danger">
                    ✕ Errei (enviar p/ Erros)
                  </button>
                  <button type="button" id="btn-bases-fc-hit" class="exam-primary-btn is-success">
                    ✓ Acertei (dominada)
                  </button>
                </div>
              `
          }
          <div class="bases-fc-nav-row">
            <button type="button" id="btn-bases-fc-prev" class="mini-btn" ${this.fcIndex === 0 ? 'disabled' : ''}>◀ Anterior</button>
            <button type="button" id="btn-bases-fc-next" class="mini-btn">Pular / Próximo ▶</button>
          </div>
        </div>
      `;
    } else {
      // Tab 3: "Aperte no alvo"
      const disorderTags = card.disordersMatching
        .map(
          (m) =>
            `<span class="bases-mini-disorder-tag" style="border-color:${m.color}">${escapeHtml(m.shortName)}${m.isExamHighlight ? ' ★' : ''}</span>`
        )
        .join('');

      const feedbackBanner = this.fcPinFeedback
        ? `<div class="bases-pin-feedback ${this.fcPinFeedback.type === 'correct' ? 'is-ok' : 'is-err'}">${escapeHtml(this.fcPinFeedback.text)}</div>`
        : '<div class="bases-pin-feedback">Os alvos ficam transparentes por padrão: passe o mouse sobre o corte para vê-los, clique em <strong>Mostrar Alvos</strong> para exibir todos ou clique diretamente onde acredita ficar a estrutura. Erros permanecem marcados em vermelho.</div>';

      rightCardHtml = `
        <div class="bases-fc-card">
          ${scoreboardHtml}
          <div class="bases-pin-target-box">
            <div class="bases-pin-target-top">
              <span>Aperte no alvo correspondente a:</span>
            </div>
            <div class="bases-pin-target-title">
              <strong>${escapeHtml(st.namePt)}</strong>
            </div>
            <div class="bases-pin-disorder-tags">${disorderTags}</div>
          </div>

          ${feedbackBanner}

          ${this.fcRevealed ? `<div class="bases-role-list">${roleCardsHtml}</div>` : ''}

          <div class="bases-fc-nav-row">
            <button type="button" id="btn-bases-fc-prev" class="mini-btn" ${this.fcIndex === 0 ? 'disabled' : ''}>◀ Anterior</button>
            ${
              !this.fcRevealed
                ? '<button type="button" id="btn-bases-pin-giveup" class="mini-btn">Mostrar onde fica</button>'
                : ''
            }
            <button type="button" id="btn-bases-fc-next" class="exam-primary-btn">Próxima Estrutura ▶</button>
          </div>
        </div>
      `;
    }

    this._renderHeaderShell(
      `
        ${filterStripHtml}
        <div class="bases-split-body">
          ${slicePaneHtml}
          <div class="bases-question-pane">
            ${rightCardHtml}
          </div>
        </div>
      `,
      { wideSplit: true }
    );

    this._bindSlicePaneEvents();
    this._bindFlashcardFilterEvents();

    this.rootEl.querySelector('#btn-bases-fc-flag')?.addEventListener('click', () => {
      toggleBasesFlashcardFlag(card.abk);
      this.onProgressChanged?.();
      this._render({ preserveBodyScroll: true });
    });

    this.rootEl.querySelector('#btn-bases-fc-hint')?.addEventListener('click', () => {
      this.fcHintShown = true;
      this._render({ preserveBodyScroll: true });
    });

    this.rootEl.querySelector('#btn-bases-fc-reveal')?.addEventListener('click', () => {
      this.fcRevealed = true;
      this._render({ preserveBodyScroll: true });
    });

    this.rootEl.querySelector('#btn-bases-fc-hit')?.addEventListener('click', () => {
      soundEngine.playAnswerCorrect();
      this.fcHits += 1;
      this.fcStreak += 1;
      recordBasesFlashcardOutcome(card.abk, true);
      this.onProgressChanged?.();
      this._advanceFlashcard(1);
    });

    this.rootEl.querySelector('#btn-bases-fc-miss')?.addEventListener('click', () => {
      soundEngine.playAnswerWrong();
      this.fcMisses += 1;
      this.fcStreak = 0;
      recordBasesFlashcardOutcome(card.abk, false);
      this.onProgressChanged?.();
      this._advanceFlashcard(1);
    });

    this.rootEl.querySelector('#btn-bases-pin-giveup')?.addEventListener('click', () => {
      if (!this.fcHadMiss) {
        this.fcMisses += 1;
        this.fcStreak = 0;
        this.fcHadMiss = true;
        recordBasesFlashcardOutcome(card.abk, false);
        this.onProgressChanged?.();
      }
      this.fcRevealed = true;
      this.fcPinFeedback = {
        type: 'wrong',
        text: `Localização revelada: ${st.namePt}${st.region ? ` (${st.region})` : ''}.`,
      };
      this._render({ preserveBodyScroll: true });
    });

    this.rootEl.querySelector('#btn-bases-fc-prev')?.addEventListener('click', () => {
      this._advanceFlashcard(-1);
    });
    this.rootEl.querySelector('#btn-bases-fc-next')?.addEventListener('click', () => {
      this._advanceFlashcard(1);
    });
  }

  _bindFlashcardFilterEvents() {
    const disorders = this.slicesAtlas?.disorders || [];

    this.rootEl.querySelectorAll('.exam-scope-pill[data-fc-src]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.fcDeckSource = btn.dataset.fcSrc;
        this._buildFlashcardDeck(false);
        this._render({ resetBodyScroll: true });
      });
    });

    this.rootEl.querySelector('#chk-bases-fc-gab')?.addEventListener('change', (e) => {
      this.fcOnlyGabarito = Boolean(e.target.checked);
      this._buildFlashcardDeck(false);
      this._render({ resetBodyScroll: true });
    });

    this.rootEl.querySelector('#btn-bases-fc-prova')?.addEventListener('click', () => {
      this.fcDisorderIds = new Set(disorders.filter((d) => d.group === 'prova').map((d) => d.id));
      this._buildFlashcardDeck(false);
      this._render({ resetBodyScroll: true });
    });

    this.rootEl.querySelector('#btn-bases-fc-all')?.addEventListener('click', () => {
      this.fcDisorderIds = new Set(disorders.map((d) => d.id));
      this._buildFlashcardDeck(false);
      this._render({ resetBodyScroll: true });
    });

    this.rootEl.querySelector('#btn-bases-fc-reshuffle')?.addEventListener('click', () => {
      this._buildFlashcardDeck(false);
      this._render({ resetBodyScroll: true });
    });

    this.rootEl.querySelector('#bases-fc-disorder-fold')?.addEventListener('toggle', (e) => {
      this.fcFilterExpanded = Boolean(e.target.open);
    });

    this.rootEl.querySelectorAll('.bases-fc-disorder-chip[data-fc-did]').forEach((chip) => {
      chip.addEventListener('click', () => {
        const did = chip.dataset.fcDid;
        if (this.fcDisorderIds.has(did)) this.fcDisorderIds.delete(did);
        else this.fcDisorderIds.add(did);
        this._buildFlashcardDeck(false);
        this._render({ resetBodyScroll: true });
      });
    });
  }
}
