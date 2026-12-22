/**
 * Infraestrutura central de acessibilidade do NeuroPsiq 3D (WCAG 2.2 AA).
 * Gerencia live regions (compatíveis com <dialog> nativo), preferência de movimento,
 * título dinâmico, dialogs/overlays com inert + retorno de foco, roving tabindex
 * (fallback para focusgroup), descrições topográficas sem spoiler e guarda de atalhos.
 */

const APP_BASE_TITLE = 'NeuroPsiq 3D';
const DEFAULT_TITLE_SUFFIX = 'MNI152 ICBM 2009c · DSM-5-TR';

let politeRegionEl = null;
let assertiveRegionEl = null;
let announceTimer = null;
let lastPoliteText = '';
let lastAssertiveText = '';
let politeToggle = false;
let assertiveToggle = false;

const reducedMotionQuery =
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;

export function prefersReducedMotion() {
  return Boolean(reducedMotionQuery?.matches);
}

export function getScrollBehavior() {
  return prefersReducedMotion() ? 'auto' : 'smooth';
}

export function subscribeReducedMotion(cb) {
  if (!reducedMotionQuery || typeof cb !== 'function') return () => {};
  const handler = (e) => cb(Boolean(e.matches));
  if (typeof reducedMotionQuery.addEventListener === 'function') {
    reducedMotionQuery.addEventListener('change', handler);
    return () => reducedMotionQuery.removeEventListener('change', handler);
  }
  reducedMotionQuery.addListener?.(handler);
  return () => reducedMotionQuery.removeListener?.(handler);
}

export function initLiveAnnouncer() {
  if (typeof document === 'undefined') return;
  if (!politeRegionEl || !document.body.contains(politeRegionEl)) {
    politeRegionEl = document.getElementById('a11y-live-polite');
    if (!politeRegionEl) {
      politeRegionEl = document.createElement('div');
      politeRegionEl.id = 'a11y-live-polite';
      politeRegionEl.className = 'visually-hidden';
      politeRegionEl.setAttribute('role', 'status');
      politeRegionEl.setAttribute('aria-live', 'polite');
      politeRegionEl.setAttribute('aria-atomic', 'true');
      document.body.appendChild(politeRegionEl);
    }
  }
  if (!assertiveRegionEl || !document.body.contains(assertiveRegionEl)) {
    assertiveRegionEl = document.getElementById('a11y-live-assertive');
    if (!assertiveRegionEl) {
      assertiveRegionEl = document.createElement('div');
      assertiveRegionEl.id = 'a11y-live-assertive';
      assertiveRegionEl.className = 'visually-hidden';
      assertiveRegionEl.setAttribute('role', 'alert');
      assertiveRegionEl.setAttribute('aria-live', 'assertive');
      assertiveRegionEl.setAttribute('aria-atomic', 'true');
      document.body.appendChild(assertiveRegionEl);
    }
  }
}

function getTargetLiveRegion(kind = 'polite') {
  initLiveAnnouncer();
  const openModal = document.querySelector('dialog:modal');
  if (openModal) {
    const sel = kind === 'assertive' ? '[data-dialog-live="assertive"]' : '[data-dialog-live="polite"]';
    let inner = openModal.querySelector(sel);
    if (!inner) {
      inner = document.createElement('div');
      inner.className = 'visually-hidden';
      inner.dataset.dialogLive = kind;
      inner.setAttribute('role', kind === 'assertive' ? 'alert' : 'status');
      inner.setAttribute('aria-live', kind);
      inner.setAttribute('aria-atomic', 'true');
      openModal.appendChild(inner);
    }
    return inner;
  }
  return kind === 'assertive' ? assertiveRegionEl : politeRegionEl;
}

function writeLiveText(el, text, isAssertive = false) {
  if (!el) return;
  const clean = String(text || '').trim();
  if (!clean) {
    el.textContent = '';
    return;
  }
  // Alterna espaço não-quebrável invisível para forçar releitura de mensagens iguais consecutivas
  let output = clean;
  if (isAssertive) {
    if (clean === lastAssertiveText) {
      assertiveToggle = !assertiveToggle;
      if (assertiveToggle) output = `${clean}\u200B`;
    }
    lastAssertiveText = clean;
  } else {
    if (clean === lastPoliteText) {
      politeToggle = !politeToggle;
      if (politeToggle) output = `${clean}\u200B`;
    }
    lastPoliteText = clean;
  }
  el.textContent = '';
  window.requestAnimationFrame(() => {
    el.textContent = output;
  });
}

export function announcePolite(message, { debounceMs = 0 } = {}) {
  if (typeof document === 'undefined') return;
  if (announceTimer !== null) {
    window.clearTimeout(announceTimer);
    announceTimer = null;
  }
  if (debounceMs > 0) {
    announceTimer = window.setTimeout(() => {
      announceTimer = null;
      writeLiveText(getTargetLiveRegion('polite'), message, false);
    }, debounceMs);
    return;
  }
  writeLiveText(getTargetLiveRegion('polite'), message, false);
}

export function announceAssertive(message) {
  if (typeof document === 'undefined') return;
  writeLiveText(getTargetLiveRegion('assertive'), message, true);
}

export function updateDocumentTitle(context = '') {
  if (typeof document === 'undefined') return;
  const clean = String(context || '').trim();
  document.title = clean
    ? `${clean} — ${APP_BASE_TITLE}`
    : `${APP_BASE_TITLE} — ${DEFAULT_TITLE_SUFFIX}`;
}

const lightDismissBound = new WeakSet();
const dialogInvokers = new WeakMap();

export function installDialogLightDismissFallback(dialogEl) {
  if (!dialogEl || lightDismissBound.has(dialogEl)) return;
  lightDismissBound.add(dialogEl);

  // Restaura foco automaticamente ao fechar via script ou Esc (seguro se o invoker ainda existir)
  dialogEl.addEventListener('close', () => {
    dialogEl.returnValue = '';
    const invoker = dialogInvokers.get(dialogEl);
    dialogInvokers.delete(dialogEl);
    if (
      invoker &&
      invoker.isConnected &&
      typeof invoker.focus === 'function' &&
      !invoker.closest('[inert]') &&
      !invoker.disabled
    ) {
      window.requestAnimationFrame(() => {
        try {
          invoker.focus({ preventScroll: false });
        } catch {
          // ignora erro de foco
        }
      });
    }
  });

  if (
    typeof HTMLDialogElement !== 'undefined' &&
    'closedBy' in HTMLDialogElement.prototype
  ) {
    return;
  }

  if (dialogEl.getAttribute('closedby') !== 'any') return;

  const isOutside = (e) => {
    const r = dialogEl.getBoundingClientRect();
    return (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    );
  };
  let pressedOutside = false;
  dialogEl.addEventListener('pointerdown', (e) => {
    pressedOutside = isOutside(e);
  });
  dialogEl.addEventListener('pointerup', (e) => {
    if (pressedOutside && isOutside(e)) {
      dialogEl.close();
    }
    pressedOutside = false;
  });
}

export function openNativeModalDialog(dialogEl, { focusEl = null, invokerEl = null } = {}) {
  if (!dialogEl || typeof dialogEl.showModal !== 'function') return;
  installDialogLightDismissFallback(dialogEl);
  const opener = invokerEl || (document.activeElement instanceof HTMLElement ? document.activeElement : null);
  if (opener && !dialogEl.contains(opener)) {
    dialogInvokers.set(dialogEl, opener);
  }
  if (!dialogEl.open) {
    dialogEl.showModal();
  }
  if (focusEl && typeof focusEl.focus === 'function') {
    window.requestAnimationFrame(() => {
      try {
        focusEl.focus();
      } catch {
        // ignora erro de foco
      }
    });
  }
}

export function closeNativeModalDialog(dialogEl) {
  if (!dialogEl) return;
  if (dialogEl.open && typeof dialogEl.close === 'function') {
    dialogEl.close();
  }
}

export function focusElementSafely(el) {
  if (!el || typeof el.focus !== 'function') return;
  try {
    el.focus();
  } catch {
    // ignora
  }
}

export function createOverlayFocusController({ getBackgroundElements = () => [] } = {}) {
  const stack = [];

  const syncInert = () => {
    const shouldInert = stack.some((entry) => entry.isModal());
    for (const bg of getBackgroundElements()) {
      if (bg) {
        bg.inert = shouldInert;
      }
    }
  };

  return {
    open(id, { isModal = () => true, initialFocusEl = null, overlayEl = null, invokerEl = null } = {}) {
      const existingIdx = stack.findIndex((e) => e.id === id);
      if (existingIdx >= 0) {
        const entry = stack[existingIdx];
        const wasModal = Boolean(entry.isModal());
        entry.isModal = isModal;
        const nowModal = Boolean(entry.isModal());
        syncInert();
        if (wasModal && !nowModal) {
          const peekTarget = overlayEl?.querySelector('#btn-return-from-3d, button:not([disabled])');
          if (peekTarget) {
            window.requestAnimationFrame(() => focusElementSafely(peekTarget));
          }
        } else if (!wasModal && nowModal) {
          const modalTarget =
            initialFocusEl ||
            overlayEl?.querySelector('h1, h2, h3, [autofocus], button:not([disabled])') ||
            null;
          if (modalTarget) {
            if (/^H[1-6]$/.test(modalTarget.tagName) && !modalTarget.hasAttribute('tabindex')) {
              modalTarget.setAttribute('tabindex', '-1');
            }
            window.requestAnimationFrame(() => focusElementSafely(modalTarget));
          }
        }
        return;
      }

      const savedInvoker =
        invokerEl ||
        (document.activeElement instanceof HTMLElement &&
        (!overlayEl || !overlayEl.contains(document.activeElement))
          ? document.activeElement
          : null);

      stack.push({ id, isModal, invoker: savedInvoker });
      syncInert();

      const target =
        initialFocusEl ||
        overlayEl?.querySelector('h1, h2, h3, [autofocus], button:not([disabled])') ||
        null;
      if (target) {
        if (/^H[1-6]$/.test(target.tagName) && !target.hasAttribute('tabindex')) {
          target.setAttribute('tabindex', '-1');
        }
        window.requestAnimationFrame(() => focusElementSafely(target));
      }
    },

    update(id, { isModal } = {}) {
      const entry = stack.find((e) => e.id === id);
      if (entry && typeof isModal === 'function') {
        entry.isModal = isModal;
      }
      syncInert();
    },

    close(id) {
      const idx = stack.findIndex((e) => e.id === id);
      if (idx === -1) return;
      const [removed] = stack.splice(idx, 1);
      syncInert();
      if (
        removed?.invoker &&
        removed.invoker.isConnected &&
        !removed.invoker.closest('[inert]') &&
        !removed.invoker.disabled
      ) {
        window.requestAnimationFrame(() => focusElementSafely(removed.invoker));
      }
    },

    hasActiveModal() {
      return stack.some((e) => e.isModal());
    },

    sync() {
      syncInert();
    },

    reset() {
      stack.length = 0;
      syncInert();
    },
  };
}

const rovingBound = new WeakSet();

export function wireRovingFocusGroup(
  container,
  itemSelector,
  { orientation = 'horizontal', focusgroupValue = 'toolbar wrap' } = {}
) {
  if (!container) return;
  if (!container.hasAttribute('focusgroup') && focusgroupValue) {
    container.setAttribute('focusgroup', focusgroupValue);
  }

  const getItems = () =>
    Array.from(container.querySelectorAll(itemSelector)).filter(
      (el) => !el.hidden && !el.disabled && el.getAttribute('aria-disabled') !== 'true'
    );

  // Fallback roving tabindex somente quando focusgroup nativo não existe
  const hasNativeFocusgroup =
    typeof HTMLElement !== 'undefined' && 'focusGroup' in HTMLElement.prototype;
  if (hasNativeFocusgroup) return;

  const syncInitialTabStops = () => {
    const items = getItems();
    if (items.length === 0) return;
    const preferred =
      items.find(
        (b) =>
          b.getAttribute('aria-selected') === 'true' ||
          b.getAttribute('aria-pressed') === 'true' ||
          b.classList.contains('is-active') ||
          b.classList.contains('active')
      ) || items[0];
    for (const btn of Array.from(container.querySelectorAll(itemSelector))) {
      btn.tabIndex = btn === preferred ? 0 : -1;
    }
  };

  syncInitialTabStops();

  if (rovingBound.has(container)) return;
  rovingBound.add(container);

  container.addEventListener('focusin', (e) => {
    const items = getItems();
    const target = e.target instanceof Element ? e.target.closest(itemSelector) : null;
    if (!target || !items.includes(target)) return;
    for (const btn of Array.from(container.querySelectorAll(itemSelector))) {
      btn.tabIndex = btn === target ? 0 : -1;
    }
  });

  container.addEventListener('keydown', (e) => {
    const items = getItems();
    if (items.length < 2) return;
    const current = e.target instanceof Element ? e.target.closest(itemSelector) : null;
    const idx = current ? items.indexOf(current) : -1;
    if (idx === -1) return;

    const isVertical =
      orientation === 'vertical' || container.getAttribute('aria-orientation') === 'vertical';
    const rtl = getComputedStyle(container).direction === 'rtl';

    let nextIdx = -1;
    if (e.key === 'Home') {
      nextIdx = 0;
    } else if (e.key === 'End') {
      nextIdx = items.length - 1;
    } else if (isVertical) {
      if (e.key === 'ArrowDown') nextIdx = (idx + 1) % items.length;
      else if (e.key === 'ArrowUp') nextIdx = (idx - 1 + items.length) % items.length;
    } else {
      const fwd = rtl ? -1 : 1;
      if (e.key === 'ArrowRight') nextIdx = (idx + fwd + items.length) % items.length;
      else if (e.key === 'ArrowLeft') nextIdx = (idx - fwd + items.length) % items.length;
    }

    if (nextIdx >= 0) {
      e.preventDefault();
      e.stopPropagation();
      const target = items[nextIdx];
      for (const btn of Array.from(container.querySelectorAll(itemSelector))) {
        btn.tabIndex = btn === target ? 0 : -1;
      }
      target.focus();
    }
  });
}

/**
 * Descreve a localização espacial de uma estrutura a partir do centroide MNI152 RAS
 * sem revelar o nome anatômico (uso seguro no modo Sem Spoiler / Clique no 3D).
 */
export function describeRasTopography(entry, hemisphere = null) {
  if (!entry) return 'região encefálica';
  const hasL = Boolean(entry.left);
  const hasR = Boolean(entry.right);
  const ref =
    hemisphere === 'left'
      ? entry.left || entry.center
      : hemisphere === 'right'
      ? entry.right || entry.center
      : entry.center || entry.left || entry.right;

  let laterality = 'linha média';
  const isBilateralPair =
    hasL && hasR && Math.abs((entry.right?.x ?? 0) - (entry.left?.x ?? 0)) >= 8;
  if (hemisphere === 'left') laterality = 'hemisfério esquerdo';
  else if (hemisphere === 'right') laterality = 'hemisfério direito';
  else if (isBilateralPair) {
    laterality = 'bilateral';
  } else if (ref && ref.x < -6) {
    laterality = 'hemisfério esquerdo';
  } else if (ref && ref.x > 6) {
    laterality = 'hemisfério direito';
  }

  if (!ref) return laterality;
  const absX = isBilateralPair && !hemisphere
    ? Math.max(Math.abs(entry.left?.x ?? 0), Math.abs(entry.right?.x ?? 0))
    : Math.abs(ref.x ?? 0);
  const y = ref.y ?? 0;
  const z = ref.z ?? 0;

  let heightDesc = 'nível médio';
  if (z >= 30) heightDesc = 'porção superior';
  else if (z >= 4) heightDesc = 'nível subcortical / cortical médio';
  else if (z >= -20) heightDesc = 'porção ventral / profunda';
  else heightDesc = 'nível inferior / tronco';

  let apDesc = 'central';
  if (y >= 22) apDesc = 'anterior';
  else if (y <= -24) apDesc = 'posterior';

  const mlDesc = absX <= 10 ? 'medial' : absX <= 28 ? 'intermediária' : 'lateral';

  return `${laterality}, ${heightDesc}, região ${apDesc} ${mlDesc}`;
}

/**
 * Descreve a posição de um pino no corte 2D de RM sem revelar a estrutura (uso no "Aperte no alvo").
 */
export function describe2dSliceZone(xPct, yPct, plane = 'axial') {
  const x = Number(xPct) || 50;
  const y = Number(yPct) || 50;

  let horiz = 'faixa central';
  if (x < 38) horiz = plane === 'sagittal' ? 'terço anterior' : 'metade esquerda da imagem (D)';
  else if (x > 62) horiz = plane === 'sagittal' ? 'terço posterior' : 'metade direita da imagem (E)';

  let vert = 'nível médio';
  if (y < 36) vert = 'terço superior';
  else if (y > 64) vert = 'terço inferior';

  return `${horiz}, ${vert}`;
}

const NAV_CONFLICT_KEYS = new Set([
  ' ',
  'Spacebar',
  'Enter',
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'Home',
  'End',
  'PageUp',
  'PageDown',
]);

/**
 * Blinda atalhos globais (Space, Setas, A-D, R, F, 1-4, ?) para nunca
 * interceptar campos de formulário, botões focados, widgets compostos ou canvas 3D.
 */
export function shouldIgnoreGlobalShortcut(e, { allowInButtons = false } = {}) {
  if (!e || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return true;
  const target = e.target instanceof Element ? e.target : null;
  if (!target) return false;

  if (target.closest('input, textarea, select, [contenteditable="true"]')) {
    return true;
  }

  const key = e.key || '';
  if (target.closest('canvas[data-a11y-canvas]')) {
    if (NAV_CONFLICT_KEYS.has(key) || e.code === 'Space') return true;
    const low = key.toLowerCase();
    if (low === 'd' || low === 'z' || low === '0' || key === '[' || key === ']' || key === '+' || key === '=' || key === '-' || key === '_') {
      return true;
    }
  }

  if (!allowInButtons && (NAV_CONFLICT_KEYS.has(key) || e.code === 'Space')) {
    if (
      target.closest(
        'button, a[href], summary, [role="tab"], [role="option"], [role="slider"], [role="toolbar"], [role="radiogroup"], [role="listbox"]'
      )
    ) {
      return true;
    }
  }

  return false;
}

const FOCUS_DATA_ATTRS = [
  'data-scope-id',
  'data-mscope-id',
  'data-track-id',
  'data-res-filter',
  'data-mres-filter',
  'data-q-idx',
  'data-mq-idx',
  'data-letter',
  'data-mletter',
  'data-strike-letter',
  'data-mstrike',
  'data-daily-letter',
  'data-daily-bletter',
  'data-fc-plane',
  'data-smod',
  'data-sview',
  'data-daily-smod',
  'data-daily-sview',
  'data-fc-src',
  'data-fc-did',
  'data-launch-tab',
  'data-exam-id',
  'data-mrot-id',
  'data-open-qidx',
  'data-mopen-qidx',
  'data-peek-sid',
];

function escapeCssAttrValue(value) {
  return String(value ?? '').replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

/**
 * Captura um seletor estável para restaurar o foco após re-renderização via innerHTML.
 */
export function captureFocusedControlSelector(rootEl) {
  if (typeof document === 'undefined' || !rootEl) return null;
  const active = document.activeElement;
  if (!(active instanceof HTMLElement) || !rootEl.contains(active)) return null;

  if (active.id) {
    return `#${escapeCssAttrValue(active.id)}`;
  }

  const pinAbk = active.getAttribute('data-pin-abk');
  const pinIdx = active.getAttribute('data-pin-idx');
  if (pinAbk !== null && pinIdx !== null) {
    return `.bases-pin-dot[data-pin-abk="${escapeCssAttrValue(pinAbk)}"][data-pin-idx="${escapeCssAttrValue(pinIdx)}"]:not([aria-hidden="true"])`;
  }

  for (const attr of FOCUS_DATA_ATTRS) {
    const val = active.getAttribute(attr);
    if (val !== null) {
      const classPrefix = active.classList.contains('exam-view-res-btn')
        ? '.exam-view-res-btn'
        : active.classList.contains('exam-start-btn')
        ? '.exam-start-btn'
        : active.classList.contains('bases-view-res-btn')
        ? '.bases-view-res-btn'
        : active.classList.contains('bases-start-rot-btn')
        ? '.bases-start-rot-btn'
        : '';
      return `${classPrefix}[${attr}="${escapeCssAttrValue(val)}"]`;
    }
  }

  return null;
}

/**
 * Move ou restaura foco após re-renderização. Aceita seletor CSS ou array ordenado de seletores.
 */
export function applyPostRenderFocus(rootEl, focusTarget) {
  if (typeof window === 'undefined' || !rootEl || !focusTarget) return;
  const selectors = Array.isArray(focusTarget) ? focusTarget : [focusTarget];

  window.requestAnimationFrame(() => {
    for (const sel of selectors) {
      if (!sel || typeof sel !== 'string') continue;
      let el = null;
      try {
        el = rootEl.querySelector(sel);
      } catch {
        el = null;
      }
      if (!el || el.hidden || el.disabled) continue;
      if (el.getAttribute('aria-hidden') === 'true') continue;
      if (
        /^H[1-6]$|^DIV$|^SECTION$|^ARTICLE$|^P$/.test(el.tagName) &&
        !el.hasAttribute('tabindex')
      ) {
        el.setAttribute('tabindex', '-1');
      }
      focusElementSafely(el);
      return;
    }
  });
}

/**
 * Navegação vertical por setas (↑/↓/Home/End) entre alternativas de questão
 * e tecla X / Delete / Backspace para riscar/descartar a alternativa focada.
 */
export function wireOptionListKeyboard(
  container,
  { optionSelector = '.exam-opt-btn', onEliminate = null } = {}
) {
  if (!container || rovingBound.has(container)) return;
  rovingBound.add(container);

  container.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const target = e.target instanceof Element ? e.target.closest(optionSelector) : null;
    if (!target || !container.contains(target)) return;

    const options = Array.from(container.querySelectorAll(optionSelector)).filter(
      (el) => !el.hidden && !el.disabled
    );
    const idx = options.indexOf(target);
    if (idx === -1) return;

    if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Home' || e.key === 'End') {
      if (options.length < 2) return;
      e.preventDefault();
      e.stopPropagation();
      let nextIdx = idx;
      if (e.key === 'ArrowDown') nextIdx = (idx + 1) % options.length;
      else if (e.key === 'ArrowUp') nextIdx = (idx - 1 + options.length) % options.length;
      else if (e.key === 'Home') nextIdx = 0;
      else if (e.key === 'End') nextIdx = options.length - 1;
      options[nextIdx]?.focus();
      return;
    }

    const low = (e.key || '').toLowerCase();
    if (
      typeof onEliminate === 'function' &&
      (low === 'x' || e.key === 'Delete' || e.key === 'Backspace') &&
      target.getAttribute('aria-disabled') !== 'true'
    ) {
      const letter =
        target.dataset.letter ||
        target.dataset.mletter ||
        target.dataset.dailyLetter ||
        target.dataset.dailyBletter ||
        null;
      if (letter) {
        e.preventDefault();
        e.stopPropagation();
        onEliminate(letter, target);
      }
    }
  });
}

/**
 * Determina se ArrowLeft / ArrowRight podem avançar ou voltar questão/card
 * sem conflitar com campos de texto, toolbars, tablists, sliders ou miras do corte.
 */
export function canUseRunnerArrowStep(e) {
  if (!e || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return false;
  const target = e.target instanceof Element ? e.target : null;
  if (!target) return true;
  if (
    target.closest(
      'input, textarea, select, [contenteditable="true"], [focusgroup], [role="toolbar"], [role="tablist"], [role="slider"], .bases-marker-layer, canvas[data-a11y-canvas]'
    )
  ) {
    return false;
  }
  return true;
}
