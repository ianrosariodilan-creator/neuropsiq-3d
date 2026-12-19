/**
 * Motor procedural de feedback sonoro tátil via Web Audio API (0 KB externos).
 * Timbres curtos e filtrados em passa-baixa para remeter a instrumentos de
 * precisão médica/científica sem distrair em sessões longas de estudo.
 */

const LOCAL_SOUND_MIRROR_KEY = 'neuropsiq_ui_sound_v1';

function readInitialMirror() {
  try {
    const raw = window.localStorage.getItem(LOCAL_SOUND_MIRROR_KEY);
    if (raw === '0') return false;
    if (raw === '1') return true;
  } catch {
    // Ignore storage restrictions
  }
  return true;
}

class SoundEngine {
  constructor() {
    this._ctx = null;
    this._masterGain = null;
    this._masterFilter = null;
    this._noiseBuffer = null;
    this._enabled = readInitialMirror();
    this._bootReady = false;
    this._narrationCheck = null;
    this._cooldowns = new Map();
    this._lastSliderKey = '';
    this._unlockBound = false;

    this._onFirstGesture = () => {
      this._ensureContext(true);
    };

    if (typeof window !== 'undefined' && typeof document !== 'undefined') {
      this._bindUnlockListeners();
    }
  }

  _bindUnlockListeners() {
    if (this._unlockBound) return;
    this._unlockBound = true;
    window.addEventListener('pointerdown', this._onFirstGesture, { passive: true });
    window.addEventListener('keydown', this._onFirstGesture, { passive: true });
  }

  _ensureContext(allowCreate = false) {
    if (typeof window === 'undefined') return null;
    if (!this._ctx && !allowCreate) return null;
    if (!this._ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        const ctx = new AudioCtx();
        const masterGain = ctx.createGain();
        masterGain.gain.value = 0.28;

        const masterFilter = ctx.createBiquadFilter();
        masterFilter.type = 'lowpass';
        masterFilter.frequency.value = 2900;
        masterFilter.Q.value = 0.7;

        masterGain.connect(masterFilter);
        masterFilter.connect(ctx.destination);

        // Pre-allocate short mono white noise buffer (~0.09 s) once per AudioContext
        const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * 0.09));
        const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < sampleCount; i += 1) {
          data[i] = Math.random() * 2 - 1;
        }

        this._ctx = ctx;
        this._masterGain = masterGain;
        this._masterFilter = masterFilter;
        this._noiseBuffer = buffer;
      } catch {
        return null;
      }
    }

    if (this._ctx.state === 'suspended') {
      this._ctx.resume().catch(() => {});
    }
    return this._ctx;
  }

  _canPlay(cueKey, minIntervalMs = 35, forceEvenBeforeBoot = false) {
    if (!this._enabled) return false;
    if (!forceEvenBeforeBoot && !this._bootReady) return false;
    if (this._narrationCheck && this._narrationCheck()) return false;

    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const last = this._cooldowns.get(cueKey) || 0;
    if (now - last < minIntervalMs) return false;
    this._cooldowns.set(cueKey, now);
    return true;
  }

  _connectTemp(node) {
    if (!this._masterGain) return;
    node.connect(this._masterGain);
  }

  _cleanupNode(sourceNode, nodesToDisconnect = []) {
    sourceNode.onended = () => {
      try {
        sourceNode.disconnect();
      } catch {
        // Ignore already disconnected nodes
      }
      for (const n of nodesToDisconnect) {
        try {
          n.disconnect();
        } catch {
          // Ignore already disconnected nodes
        }
      }
    };
  }

  _playTone({
    type = 'sine',
    freqStart = 440,
    freqEnd = null,
    startOffset = 0,
    duration = 0.05,
    gainPeak = 0.22,
    attack = 0.004,
    filterFreq = null,
    filterType = 'lowpass',
    filterQ = 0.9,
  }) {
    const ctx = this._ensureContext(true);
    if (!ctx || !this._masterGain) return;

    const t0 = ctx.currentTime + startOffset;
    const tEnd = t0 + Math.max(0.012, duration);

    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freqStart), t0);
    if (freqEnd !== null && freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), tEnd);
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(gainPeak, t0 + Math.min(attack, duration * 0.45));
    gain.gain.exponentialRampToValueAtTime(0.0001, tEnd);

    const extra = [gain];
    let tail = gain;

    if (filterFreq !== null) {
      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(filterFreq, t0);
      filter.Q.value = filterQ;
      osc.connect(filter);
      filter.connect(gain);
      extra.push(filter);
    } else {
      osc.connect(gain);
    }

    this._connectTemp(tail);
    this._cleanupNode(osc, extra);
    osc.start(t0);
    osc.stop(tEnd + 0.012);
  }

  _playNoiseBurst({
    freqStart = 1200,
    freqEnd = null,
    q = 3.2,
    duration = 0.03,
    gainPeak = 0.12,
    attack = 0.003,
    startOffset = 0,
  }) {
    const ctx = this._ensureContext(true);
    if (!ctx || !this._masterGain || !this._noiseBuffer) return;

    const t0 = ctx.currentTime + startOffset;
    const tEnd = t0 + Math.min(0.088, Math.max(0.008, duration));

    const src = ctx.createBufferSource();
    src.buffer = this._noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = q;
    filter.frequency.setValueAtTime(Math.max(80, freqStart), t0);
    if (freqEnd !== null && freqEnd !== freqStart) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(80, freqEnd), tEnd);
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(gainPeak, t0 + Math.min(attack, duration * 0.4));
    gain.gain.exponentialRampToValueAtTime(0.0001, tEnd);

    src.connect(filter);
    filter.connect(gain);
    this._connectTemp(gain);
    this._cleanupNode(src, [filter, gain]);
    src.start(t0);
    src.stop(tEnd + 0.01);
  }

  isEnabled() {
    return this._enabled;
  }

  setEnabled(enabled, { playConfirm = false } = {}) {
    this._enabled = Boolean(enabled);
    try {
      window.localStorage.setItem(LOCAL_SOUND_MIRROR_KEY, this._enabled ? '1' : '0');
    } catch {
      // Ignore storage restrictions
    }
    if (this._enabled && playConfirm) {
      this._playConfirmToggle();
    }
  }

  setBootReady(ready) {
    this._bootReady = Boolean(ready);
  }

  setNarrationCheck(fn) {
    this._narrationCheck = typeof fn === 'function' ? fn : null;
  }

  _playConfirmToggle() {
    if (!this._canPlay('toggle_confirm', 60, true)) return;
    this._playTone({
      type: 'sine',
      freqStart: 460,
      freqEnd: 620,
      duration: 0.048,
      gainPeak: 0.17,
    });
  }

  playUiClick() {
    if (!this._canPlay('ui_click', 35)) return;
    this._playTone({
      type: 'triangle',
      freqStart: 470,
      freqEnd: 195,
      duration: 0.016,
      gainPeak: 0.13,
      attack: 0.002,
      filterFreq: 1800,
    });
  }

  playTabSwitch() {
    if (!this._canPlay('tab_switch', 45)) return;
    this._playTone({
      type: 'sine',
      freqStart: 380,
      freqEnd: 510,
      duration: 0.026,
      gainPeak: 0.14,
      attack: 0.003,
    });
  }

  playAccordionToggle(willOpen = true) {
    if (!this._canPlay('accordion', 45)) return;
    this._playTone({
      type: 'sine',
      freqStart: willOpen ? 265 : 355,
      freqEnd: willOpen ? 365 : 245,
      duration: 0.034,
      gainPeak: 0.12,
      attack: 0.004,
      filterFreq: 1200,
    });
  }

  playSelectStructure() {
    if (!this._canPlay('select_struct', 40)) return;
    this._playTone({
      type: 'sine',
      freqStart: 587.33,
      freqEnd: 587.33,
      duration: 0.058,
      gainPeak: 0.18,
      attack: 0.003,
    });
    this._playTone({
      type: 'sine',
      freqStart: 1174.66,
      freqEnd: 1174.66,
      duration: 0.044,
      gainPeak: 0.032,
      attack: 0.003,
    });
  }

  playSelectPathway() {
    if (!this._canPlay('select_pathway', 45)) return;
    this._playTone({
      type: 'triangle',
      freqStart: 440,
      freqEnd: 440,
      duration: 0.076,
      gainPeak: 0.14,
      attack: 0.005,
      filterFreq: 1450,
    });
    this._playTone({
      type: 'sine',
      freqStart: 659.25,
      freqEnd: 659.25,
      duration: 0.076,
      gainPeak: 0.1,
      attack: 0.006,
      filterFreq: 1450,
    });
  }

  playDissectCut() {
    if (!this._canPlay('dissect_cut', 60)) return;
    this._playNoiseBurst({
      freqStart: 2350,
      freqEnd: 720,
      q: 3.2,
      duration: 0.058,
      gainPeak: 0.24,
      attack: 0.004,
    });
    this._playTone({
      type: 'triangle',
      freqStart: 185,
      freqEnd: 92,
      duration: 0.026,
      gainPeak: 0.18,
      attack: 0.002,
      filterFreq: 750,
    });
  }

  playDissectRestore() {
    if (!this._canPlay('dissect_restore', 55)) return;
    this._playTone({
      type: 'sine',
      freqStart: 250,
      freqEnd: 475,
      duration: 0.046,
      gainPeak: 0.16,
      attack: 0.004,
      filterFreq: 1600,
    });
  }

  playPharmaModulate(isApplying = true) {
    if (!this._canPlay('pharma', 60)) return;
    if (isApplying) {
      this._playTone({
        type: 'sine',
        freqStart: 392,
        freqEnd: 392,
        duration: 0.092,
        gainPeak: 0.15,
        attack: 0.006,
      });
      this._playTone({
        type: 'sine',
        freqStart: 523.25,
        freqEnd: 523.25,
        startOffset: 0.028,
        duration: 0.092,
        gainPeak: 0.13,
        attack: 0.006,
      });
    } else {
      this._playTone({
        type: 'sine',
        freqStart: 440,
        freqEnd: 330,
        duration: 0.062,
        gainPeak: 0.14,
        attack: 0.005,
        filterFreq: 1200,
      });
    }
  }

  playSliderTick(valueKey = '') {
    const keyStr = valueKey !== undefined && valueKey !== null ? String(valueKey) : '';
    if (keyStr && keyStr === this._lastSliderKey) return;
    if (!this._canPlay('slider_tick', 48)) return;
    if (keyStr) this._lastSliderKey = keyStr;
    this._playNoiseBurst({
      freqStart: 980,
      freqEnd: 980,
      q: 3.2,
      duration: 0.01,
      gainPeak: 0.065,
      attack: 0.001,
    });
  }

  playStepAdvance(direction = 1) {
    if (!this._canPlay('step_advance', 40)) return;
    const forward = direction >= 0;
    this._playTone({
      type: 'sine',
      freqStart: forward ? 370 : 465,
      freqEnd: forward ? 485 : 350,
      duration: 0.038,
      gainPeak: 0.14,
      attack: 0.003,
      filterFreq: 1600,
    });
  }

  playAnswerCorrect() {
    if (!this._canPlay('answer_feedback', 60)) return;
    this._playTone({
      type: 'sine',
      freqStart: 523.25,
      freqEnd: 523.25,
      duration: 0.085,
      gainPeak: 0.18,
      attack: 0.004,
    });
    this._playTone({
      type: 'sine',
      freqStart: 659.25,
      freqEnd: 659.25,
      startOffset: 0.045,
      duration: 0.125,
      gainPeak: 0.19,
      attack: 0.004,
    });
  }

  playAnswerWrong() {
    if (!this._canPlay('answer_feedback', 60)) return;
    this._playTone({
      type: 'triangle',
      freqStart: 220,
      freqEnd: 220,
      duration: 0.075,
      gainPeak: 0.19,
      attack: 0.005,
      filterFreq: 620,
    });
    this._playTone({
      type: 'triangle',
      freqStart: 185,
      freqEnd: 175,
      startOffset: 0.048,
      duration: 0.115,
      gainPeak: 0.18,
      attack: 0.005,
      filterFreq: 620,
    });
  }
}

export const soundEngine = new SoundEngine();
