import {
  GLOBAL_SEARCH_CATEGORIES,
  queryGlobalSearchIndex,
} from '../utils/globalSearchIndex.js';
import { iconClose, iconSearch } from './icons.js';
import {
  announcePolite,
  closeNativeModalDialog,
  installDialogLightDismissFallback,
  openNativeModalDialog,
  wireRovingFocusGroup,
} from '../utils/a11y.js';

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export class GlobalSearchModal {
  constructor(rootEl, { onSelectItem, isBlocked } = {}) {
    this.rootEl = rootEl;
    this.onSelectItem = onSelectItem;
    this.isBlocked = isBlocked || (() => false);

    this.index = { items: [] };
    this.isOpen = false;
    this.activeCategory = 'all';
    this.query = '';
    this.results = [];
    this.highlightIdx = 0;

    this._onGlobalKeyDown = (e) => {
      const k = (e.key || '').toLowerCase();
      if ((e.ctrlKey || e.metaKey) && (k === 'q' || k === 'k')) {
        e.preventDefault();
        if (this.isOpen) {
          this.close();
        } else if (!this.isBlocked()) {
          this.open();
        }
      }
    };
    document.addEventListener('keydown', this._onGlobalKeyDown);
    if (this.rootEl && this.rootEl.tagName === 'DIALOG') {
      installDialogLightDismissFallback(this.rootEl);
      this.rootEl.addEventListener('close', () => {
        this.isOpen = false;
        this.rootEl.innerHTML = '';
      });
    }
  }

  setIndex(indexObj) {
    this.index = indexObj || { items: [] };
    if (this.isOpen) {
      this._updateResults();
    }
  }

  open(initialQuery = '') {
    if (this.isBlocked()) return;
    this.isOpen = true;
    this.activeCategory = 'all';
    this.query = String(initialQuery || '');
    this.highlightIdx = 0;
    this._render();
    const input = this.rootEl.querySelector('#spotlight-search-input');
    if (this.rootEl.tagName === 'DIALOG') {
      openNativeModalDialog(this.rootEl, { focusEl: input });
    } else {
      this.rootEl.hidden = false;
      if (input) input.focus();
    }
    if (input) {
      const len = input.value.length;
      try {
        input.setSelectionRange(len, len);
      } catch {
        // ignora
      }
    }
  }

  close() {
    if (this.rootEl.tagName === 'DIALOG') {
      if (this.rootEl.open) {
        closeNativeModalDialog(this.rootEl);
      }
      this.isOpen = false;
      return;
    }
    if (!this.isOpen && this.rootEl.hidden) return;
    this.isOpen = false;
    this.rootEl.hidden = true;
    this.rootEl.innerHTML = '';
  }

  dispose() {
    document.removeEventListener('keydown', this._onGlobalKeyDown);
    this.close();
  }

  _render() {
    const filtersHtml = GLOBAL_SEARCH_CATEGORIES.map(
      (cat) => `
      <button
        type="button"
        role="tab"
        aria-selected="${this.activeCategory === cat.id}"
        class="spotlight-filter-pill ${this.activeCategory === cat.id ? 'is-active' : ''}"
        data-cat-id="${cat.id}"
      >${escapeHtml(cat.label)}</button>`
    ).join('');

    this.rootEl.innerHTML = `
      <div class="modal-card spotlight-card">
        <div class="spotlight-input-row">
          <span class="spotlight-input-icon" aria-hidden="true">${iconSearch({ size: 17 })}</span>
          <input
            type="search"
            id="spotlight-search-input"
            class="spotlight-input"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded="true"
            aria-controls="spotlight-results"
            aria-label="Buscar estrutura, fármaco, via ou capítulo"
            value="${escapeHtml(this.query)}"
            placeholder="Buscar estrutura, fármaco (ex: escetamina, lítio, prolactina), via ou capítulo…"
            autocomplete="off"
          />
          <button type="button" id="btn-spotlight-close" class="mini-btn" aria-label="Fechar busca">
            ${iconClose({ size: 14 })}
          </button>
        </div>
        <div class="spotlight-filters" role="tablist" focusgroup="tablist wrap" aria-label="Filtrar categoria">
          ${filtersHtml}
        </div>
        <div id="spotlight-results" class="spotlight-results" role="listbox" aria-label="Resultados da busca global"></div>
        <div class="spotlight-footer-hint">
          <span>↑↓ navegar · Enter abrir explicação 3D · Esc fechar</span>
          <span>Ctrl+Q</span>
        </div>
      </div>
    `;

    const input = this.rootEl.querySelector('#spotlight-search-input');
    input?.addEventListener('input', (e) => {
      this.query = e.target.value;
      this.highlightIdx = 0;
      this._updateResults();
    });

    input?.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (this.results.length > 0) {
          this.highlightIdx = (this.highlightIdx + 1) % this.results.length;
          this._syncHighlight();
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (this.results.length > 0) {
          this.highlightIdx = (this.highlightIdx - 1 + this.results.length) % this.results.length;
          this._syncHighlight();
        }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const chosen = this.results[this.highlightIdx];
        if (chosen) {
          this.close();
          this.onSelectItem?.(chosen);
        }
      }
    });

    this.rootEl.querySelector('#btn-spotlight-close')?.addEventListener('click', () => this.close());
    if (this.rootEl.tagName !== 'DIALOG') {
      this.rootEl.onclick = (e) => {
        if (e.target === this.rootEl) this.close();
      };
    }

    this.rootEl.querySelectorAll('.spotlight-filter-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeCategory = btn.dataset.catId;
        this.highlightIdx = 0;
        this.rootEl.querySelectorAll('.spotlight-filter-pill').forEach((b) => {
          const act = b.dataset.catId === this.activeCategory;
          b.classList.toggle('is-active', act);
          b.setAttribute('aria-selected', String(act));
        });
        this._updateResults();
        input?.focus();
      });
    });
    wireRovingFocusGroup(this.rootEl.querySelector('.spotlight-filters'), '.spotlight-filter-pill', {
      focusgroupValue: 'tablist wrap',
    });

    this._updateResults();
  }

  _syncHighlight() {
    const input = this.rootEl.querySelector('#spotlight-search-input');
    const listEl = this.rootEl.querySelector('#spotlight-results');
    if (!listEl) return;
    let activeId = '';
    listEl.querySelectorAll('.spotlight-item-btn').forEach((btn, idx) => {
      const active = idx === this.highlightIdx;
      btn.classList.toggle('is-highlighted', active);
      btn.setAttribute('aria-selected', String(active));
      if (active) {
        activeId = btn.id;
        btn.scrollIntoView({ block: 'nearest' });
      }
    });
    if (input) {
      if (activeId) input.setAttribute('aria-activedescendant', activeId);
      else input.removeAttribute('aria-activedescendant');
    }
  }

  _updateResults() {
    const input = this.rootEl.querySelector('#spotlight-search-input');
    const listEl = this.rootEl.querySelector('#spotlight-results');
    if (!listEl) return;

    this.results = queryGlobalSearchIndex(this.index, this.query, {
      category: this.activeCategory,
      limit: 24,
    });

    if (this.results.length === 0) {
      listEl.innerHTML =
        '<div class="spotlight-empty" role="status">Nenhum resultado encontrado para este termo. Tente buscar por estrutura, fármaco, via ou capítulo.</div>';
      input?.removeAttribute('aria-activedescendant');
      announcePolite('Nenhum resultado encontrado.', { debounceMs: 300 });
      return;
    }

    const headingPrefix = !this.query.trim()
      ? '<div class="spotlight-group-heading" role="presentation">Acesso Rápido — Explicações do Dia a Dia</div>'
      : '';

    const itemsHtml = this.results
      .map(
        (item, idx) => `
        <button
          type="button"
          id="spotlight-opt-${idx}"
          role="option"
          aria-selected="${idx === this.highlightIdx}"
          class="spotlight-item-btn ${idx === this.highlightIdx ? 'is-highlighted' : ''}"
          data-res-idx="${idx}"
        >
          <div class="spotlight-item-main">
            <div class="spotlight-item-title">${escapeHtml(item.title)}</div>
            <div class="spotlight-item-sub">${escapeHtml(item.subtitle || '')}</div>
          </div>
          <span class="spotlight-item-cat">${escapeHtml(item.categoryLabel)}</span>
        </button>`
      )
      .join('');

    listEl.innerHTML = headingPrefix + itemsHtml;
    this._syncHighlight();
    announcePolite(
      `${this.results.length} resultado${this.results.length > 1 ? 's' : ''} disponíve${this.results.length > 1 ? 'is' : 'l'}.`,
      { debounceMs: 320 }
    );
    listEl.querySelectorAll('.spotlight-item-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const chosen = this.results[Number(btn.dataset.resIdx)];
        if (chosen) {
          this.close();
          this.onSelectItem?.(chosen);
        }
      });
    });
  }
}
