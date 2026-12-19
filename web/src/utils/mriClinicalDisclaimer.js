import { resolveAsset } from './assets.js';

export const MRI_DISCLAIMER_SHORT = 'Nenhuma imagem fecha diagnóstico';
export const MRI_DISCLAIMER_DETAIL =
  'Atlas anatômico normal (MNI152) · Diagnóstico psiquiátrico é sempre clínico';
export const MRI_DISCLAIMER_AUDIO_PATH = 'audio/mri_clinical_disclaimer.mp3';

const SESSION_VISUAL_DISMISSED_KEY = 'neuropsiq_mri_visual_dismissed_session_v1';
const VIDEO_FIRST_SEEN_KEY = 'neuropsiq_video_mri_first_seen_v1';
const VIDEO_MUTED_FOREVER_KEY = 'neuropsiq_video_mri_audio_muted_forever_v1';

let sharedAudio = null;
let playing = false;
let activeOnEnded = null;
const listeners = new Set();

export function isNormalMriDisclaimerDismissed() {
  try {
    return window.sessionStorage.getItem(SESSION_VISUAL_DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

export function dismissNormalMriDisclaimerForSession() {
  try {
    window.sessionStorage.setItem(SESSION_VISUAL_DISMISSED_KEY, '1');
  } catch {
    // ignore storage errors
  }
  notifyListeners();
}

export function hasSeenFirstVideoMri() {
  try {
    return window.localStorage.getItem(VIDEO_FIRST_SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

export function markFirstVideoMriSeen() {
  let changed = false;
  try {
    changed = window.localStorage.getItem(VIDEO_FIRST_SEEN_KEY) !== '1';
    window.localStorage.setItem(VIDEO_FIRST_SEEN_KEY, '1');
  } catch {
    // ignore storage errors
  }
  if (changed) notifyListeners();
}

export function isVideoMriAudioMutedForever() {
  try {
    return window.localStorage.getItem(VIDEO_MUTED_FOREVER_KEY) === '1';
  } catch {
    return false;
  }
}

export function muteVideoMriAudioForever() {
  try {
    window.localStorage.setItem(VIDEO_MUTED_FOREVER_KEY, '1');
  } catch {
    // ignore storage errors
  }
  if (playing) {
    stopMriDisclaimerAudio({ reason: 'muted-forever' });
  } else {
    notifyListeners();
  }
}

export function getMriDisclaimerState() {
  return {
    playing,
    normalDismissed: isNormalMriDisclaimerDismissed(),
    videoFirstSeen: hasSeenFirstVideoMri(),
    videoMutedForever: isVideoMriAudioMutedForever(),
  };
}

function notifyListeners() {
  const snapshot = getMriDisclaimerState();
  for (const fn of listeners) {
    try {
      fn(snapshot);
    } catch {
      // ignore listener errors
    }
  }
}

export function isMriDisclaimerPlaying() {
  return playing;
}

export function subscribeMriDisclaimerState(listener) {
  listeners.add(listener);
  listener(getMriDisclaimerState());
  return () => listeners.delete(listener);
}

function ensureAudio() {
  if (!sharedAudio) {
    const audio = new Audio(resolveAsset(MRI_DISCLAIMER_AUDIO_PATH));
    audio.preload = 'auto';
    audio.addEventListener('ended', () => {
      playing = false;
      const cb = activeOnEnded;
      activeOnEnded = null;
      notifyListeners();
      cb?.('ended');
    });
    audio.addEventListener('error', () => {
      playing = false;
      const cb = activeOnEnded;
      activeOnEnded = null;
      notifyListeners();
      cb?.('error');
    });
    sharedAudio = audio;
  }
  return sharedAudio;
}

export function stopMriDisclaimerAudio({ reason = 'stopped' } = {}) {
  const cb = activeOnEnded;
  activeOnEnded = null;
  if (sharedAudio) {
    try {
      sharedAudio.pause();
      sharedAudio.currentTime = 0;
    } catch {
      // ignore
    }
  }
  if (playing) {
    playing = false;
    notifyListeners();
  }
  cb?.(reason);
}

export async function playMriDisclaimerAudio({
  onEnded = null,
  onBeforePlay = null,
} = {}) {
  stopMriDisclaimerAudio({ reason: 'restarted' });
  onBeforePlay?.();

  const audio = ensureAudio();
  activeOnEnded = onEnded;
  try {
    audio.currentTime = 0;
  } catch {
    // ignore if metadata not yet loaded
  }

  try {
    await audio.play();
    playing = true;
    notifyListeners();
    return true;
  } catch {
    playing = false;
    activeOnEnded = null;
    notifyListeners();
    return false;
  }
}

export async function toggleMriDisclaimerAudio({ onBeforePlay = null, onEnded = null } = {}) {
  if (playing) {
    stopMriDisclaimerAudio({ reason: 'user-stop' });
    return false;
  }
  return playMriDisclaimerAudio({ onBeforePlay, onEnded });
}
