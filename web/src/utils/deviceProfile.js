const listeners = new Set();
let initialized = false;
let targetShellEl = null;
let cachedGpuTier = null;

let currentProfile = {
  width: typeof window !== 'undefined' ? window.innerWidth : 1440,
  height: typeof window !== 'undefined' ? window.innerHeight : 900,
  formFactor: 'desktop',
  isPortrait: false,
  isTouch: false,
  gpuTier: 'high',
};

function detectTouchCapability() {
  if (typeof window === 'undefined') return false;
  const coarse = window.matchMedia?.('(pointer: coarse)')?.matches;
  const noHover = window.matchMedia?.('(hover: none)')?.matches;
  const maxTouch = typeof navigator !== 'undefined' ? navigator.maxTouchPoints > 0 : false;
  return Boolean(coarse || noHover || (maxTouch && window.innerWidth <= 1280));
}

function detectGpuTier(formFactor, isTouch) {
  if (cachedGpuTier) return cachedGpuTier;
  if (typeof navigator === 'undefined') {
    cachedGpuTier = 'high';
    return cachedGpuTier;
  }

  const mem = Number(navigator.deviceMemory || 0);
  const cores = Number(navigator.hardwareConcurrency || 0);

  let rendererStr = '';
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (gl) {
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      if (dbg) {
        rendererStr = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '').toLowerCase();
      }
    }
  } catch {
    rendererStr = '';
  }

  const looksLowGpu =
    /swiftshader|llvmpipe|software|adreno\s*(3|4|5)\d\d|mali-4|mali-t|powervr\s*sgx|videocore/.test(
      rendererStr
    );

  if (looksLowGpu || (mem > 0 && mem <= 2) || (cores > 0 && cores <= 2)) {
    cachedGpuTier = 'low';
  } else if (
    formFactor === 'phone' ||
    (isTouch && ((mem > 0 && mem <= 4) || (cores > 0 && cores <= 4)))
  ) {
    cachedGpuTier = 'medium';
  } else {
    cachedGpuTier = 'high';
  }
  return cachedGpuTier;
}

function computeProfile() {
  if (typeof window === 'undefined') return { ...currentProfile };
  const vv = window.visualViewport;
  const width = Math.round(vv?.width || window.innerWidth || 1440);
  const height = Math.round(vv?.height || window.innerHeight || 900);

  let formFactor = 'desktop';
  if (width < 768) {
    formFactor = 'phone';
  } else if (width <= 1180) {
    formFactor = 'tablet';
  }

  const isPortrait = height > width;
  const isTouch = detectTouchCapability();
  const gpuTier = detectGpuTier(formFactor, isTouch);

  return {
    width,
    height,
    formFactor,
    isPortrait,
    isTouch,
    gpuTier,
  };
}

function applyClasses(profile) {
  if (typeof document === 'undefined') return;
  const targets = [document.documentElement];
  if (targetShellEl) targets.push(targetShellEl);

  for (const el of targets) {
    el.classList.toggle('device-phone', profile.formFactor === 'phone');
    el.classList.toggle('device-tablet', profile.formFactor === 'tablet');
    el.classList.toggle('device-desktop', profile.formFactor === 'desktop');
    el.classList.toggle('is-touch-device', profile.isTouch);
    el.classList.toggle('is-portrait', profile.isPortrait);
    el.classList.toggle('is-landscape', !profile.isPortrait);
    el.classList.toggle('gpu-tier-low', profile.gpuTier === 'low');
  }
}

function refreshProfile() {
  const next = computeProfile();
  const changed =
    next.formFactor !== currentProfile.formFactor ||
    next.isPortrait !== currentProfile.isPortrait ||
    next.isTouch !== currentProfile.isTouch ||
    next.gpuTier !== currentProfile.gpuTier ||
    Math.abs(next.width - currentProfile.width) > 4 ||
    Math.abs(next.height - currentProfile.height) > 4;

  currentProfile = next;
  applyClasses(currentProfile);

  if (changed) {
    for (const fn of listeners) {
      try {
        fn(getDeviceProfile());
      } catch (err) {
        console.warn('deviceProfile listener error:', err);
      }
    }
  }
}

export function initDeviceProfile(appShellEl = null) {
  if (appShellEl) {
    targetShellEl = appShellEl;
  }
  currentProfile = computeProfile();
  applyClasses(currentProfile);

  if (!initialized && typeof window !== 'undefined') {
    initialized = true;
    const onViewportChange = () => refreshProfile();
    window.addEventListener('resize', onViewportChange, { passive: true });
    window.addEventListener('orientationchange', onViewportChange, { passive: true });
    window.visualViewport?.addEventListener('resize', onViewportChange, { passive: true });
  }
  return getDeviceProfile();
}

export function getDeviceProfile() {
  return { ...currentProfile };
}

export function subscribeDeviceProfile(fn) {
  if (typeof fn !== 'function') return () => {};
  listeners.add(fn);
  return () => listeners.delete(fn);
}
