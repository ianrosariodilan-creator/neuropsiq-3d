import { isFirebaseConfigured, missingFirebaseEnvVars } from '../firebase.js';
import { isPreviewLoginEnabled } from '../authSession.js';
import { renderCircuitWatermarkHtml } from './circuitWatermark.js';
import { iconCheck } from './icons.js';

export const TERMS_ACCEPTED_STORAGE_KEY = 'neuropsiq_terms_accepted_v1';

export function hasAcceptedTerms() {
  try {
    return Boolean(window.localStorage.getItem(TERMS_ACCEPTED_STORAGE_KEY));
  } catch {
    return false;
  }
}

export function markTermsAccepted() {
  try {
    window.localStorage.setItem(TERMS_ACCEPTED_STORAGE_KEY, '2026-11-30');
  } catch {
    // Ignore storage restrictions
  }
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export class LoginView {
  constructor(rootEl, { onSubmit, onOpenCredits, onOpenTerms } = {}) {
    this.rootEl = rootEl;
    this.onSubmit = onSubmit;
    this.onOpenCredits = onOpenCredits;
    this.onOpenTerms = onOpenTerms;
    this.checkingSession = false;
    this.submitting = false;
    this.notice = null;
    this.error = null;
    this.lastEmail = '';
    this.termsChecked = hasAcceptedTerms();

    this._render();
  }

  show({ notice = null, error = null } = {}) {
    this.notice = notice || null;
    this.error = error || null;
    this.submitting = false;
    this.rootEl.hidden = false;
    this._render();
  }

  hide() {
    this.rootEl.hidden = true;
    this.submitting = false;
    this.error = null;
    // Clear inner HTML so #btn-open-credits does not collide with Sidebar's #btn-open-credits
    this.rootEl.innerHTML = '';
  }

  setCheckingSession(checking) {
    this.checkingSession = Boolean(checking);
    if (!this.rootEl.hidden) {
      this._render();
    }
  }

  _render() {
    if (this.checkingSession) {
      this.rootEl.innerHTML = `
        ${renderCircuitWatermarkHtml({ variant: 'auth' })}
        <div class="auth-card auth-checking-card">
          <div class="brand-badge">MNI152 ICBM 2009c · DSM-5-TR</div>
          <div class="auth-project-name">NeuroPsiq 3D</div>
          <h1>NeuroPsiq 3D</h1>
          <div class="auth-checking-body">
            <div class="spinner"></div>
            <p>Verificando sessão segura…</p>
          </div>
        </div>
      `;
      return;
    }

    if (!isFirebaseConfigured && missingFirebaseEnvVars.length > 0) {
      console.debug(
        '[NeuroPsiq 3D] Modo demonstração local ativo (variáveis Firebase não definidas):',
        missingFirebaseEnvVars.join(', ')
      );
    }

    const configMissingBanner = !isFirebaseConfigured && isPreviewLoginEnabled
      ? `
        <div class="auth-notice-banner" role="status">
          <strong>Acesso rápido em modo demonstração local ativo.</strong>
          Insira o usuário e a senha abaixo para explorar o NeuroPsiq 3D.
        </div>`
      : '';

    const noticeBanner = this.notice
      ? `
        <div class="auth-notice-banner" role="alert">
          ${escapeHtml(this.notice)}
        </div>`
      : '';

    const errorBanner = this.error
      ? `
        <div id="login-error" class="auth-error-box" role="alert">
          ${escapeHtml(this.error)}
        </div>`
      : '<div id="login-error" class="auth-error-box" hidden></div>';

    const disabledAttr = this.submitting ? 'disabled' : '';
    const termsAlreadyAccepted = hasAcceptedTerms();
    const termsConsentBlock = termsAlreadyAccepted
      ? `
          <div class="auth-terms-accepted-note">
            <span>${iconCheck({ size: 13 })} Termos de Uso aceitos neste navegador</span>
            <span aria-hidden="true">&middot;</span>
            <button type="button" class="inline-link-btn" data-open-terms>Consultar Termos</button>
          </div>`
      : `
          <label class="auth-terms-consent">
            <input type="checkbox" id="login-accept-terms" ${this.termsChecked ? 'checked' : ''} ${disabledAttr} />
            <span>
              Li e concordo com os
              <button type="button" class="inline-link-btn" data-open-terms>Termos de Uso e Aviso de Direitos Autorais</button>.
            </span>
          </label>`;

    this.rootEl.innerHTML = `
      ${renderCircuitWatermarkHtml({ variant: 'auth' })}
      <div class="auth-card">
        <div class="brand-badge">MNI152 ICBM 2009c · DSM-5-TR</div>
        <h1>NeuroPsiq 3D</h1>
        <p class="auth-subtitle">
          Atlas 3D interativo de neuroanatomia, RM T1/T2 MNI152 e circuitos clínicos DSM-5-TR. Apenas 1 aparelho ativo por conta é permitido.
        </p>

        ${configMissingBanner}
        ${noticeBanner}

        <form id="login-form" class="auth-form" novalidate>
          <label class="auth-field" for="login-email">
            <span>${isPreviewLoginEnabled ? 'E-mail ou Usuário' : 'E-mail'}</span>
            <input
              type="${isPreviewLoginEnabled ? 'text' : 'email'}"
              inputmode="${isPreviewLoginEnabled ? 'text' : 'email'}"
              id="login-email"
              name="email"
              autocomplete="${isPreviewLoginEnabled ? 'username' : 'email'}"
              placeholder="${isPreviewLoginEnabled ? 'seu.email@instituicao.edu.br ou demo' : 'seu.email@instituicao.edu.br'}"
              value="${escapeHtml(this.lastEmail)}"
              ${this.error ? 'aria-invalid="true" aria-describedby="login-error"' : ''}
              required
              ${disabledAttr}
            />
          </label>

          <label class="auth-field" for="login-password">
            <span>Senha</span>
            <input
              type="password"
              id="login-password"
              name="password"
              autocomplete="current-password"
              placeholder="••••••••"
              ${this.error ? 'aria-invalid="true" aria-describedby="login-error"' : ''}
              required
              ${disabledAttr}
            />
          </label>

          ${termsConsentBlock}

          ${errorBanner}

          <button type="submit" id="btn-login-submit" class="auth-submit-btn" ${disabledAttr}>
            ${this.submitting ? 'Autenticando...' : 'Entrar no NeuroPsiq 3D'}
          </button>
        </form>

        <div class="auth-footer-credits">
          <div class="auth-legal-notice">
            <p><strong>&copy; 2026 Ian Dilan Soares do Rosário. Todos os direitos reservados.</strong> Orientação: Prof. MSc. Thiago Rodrigues.</p>
            <p>Recurso educacional &mdash; não substitui avaliação profissional. Proibida a reprodução, cópia ou redistribuição sem autorização (Lei nº 9.610/1998).</p>
            <p>Uso institucional mediante licença: <a href="mailto:ianrosariodilan@gmail.com">ianrosariodilan@gmail.com</a></p>
          </div>
          <div class="auth-footer-btns">
            <button type="button" class="credits-btn auth-credits-btn" data-open-terms>
              Termos de Uso
            </button>
            <button type="button" id="btn-open-credits" class="credits-btn auth-credits-btn">
              Créditos &amp; Licenças Abertas
            </button>
          </div>
        </div>
      </div>
    `;

    this._bindEvents();
  }

  _bindEvents() {
    const form = this.rootEl.querySelector('#login-form');
    const emailInput = this.rootEl.querySelector('#login-email');
    const passwordInput = this.rootEl.querySelector('#login-password');
    const termsCheckbox = this.rootEl.querySelector('#login-accept-terms');
    const errorEl = this.rootEl.querySelector('#login-error');

    this.rootEl.querySelector('#btn-open-credits')?.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.onOpenCredits?.();
    });
    this.rootEl.querySelectorAll('[data-open-terms]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.onOpenTerms?.();
      });
    });

    if (!form || !emailInput || !passwordInput) return;

    emailInput.addEventListener('input', () => {
      this.lastEmail = emailInput.value;
    });
    termsCheckbox?.addEventListener('change', () => {
      this.termsChecked = termsCheckbox.checked;
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (this.submitting) return;

      const email = emailInput.value.trim();
      const password = passwordInput.value;

      if (!hasAcceptedTerms() && !this.termsChecked) {
        this.error = 'No primeiro acesso, confirme que leu e concorda com os Termos de Uso para continuar.';
        if (errorEl) {
          errorEl.textContent = this.error;
          errorEl.hidden = false;
          errorEl.setAttribute('role', 'alert');
        }
        termsCheckbox?.setAttribute('aria-invalid', 'true');
        termsCheckbox?.setAttribute('aria-describedby', 'login-error');
        termsCheckbox?.focus();
        return;
      }

      if (!email || !password) {
        this.error = 'Preencha o usuário/e-mail e a senha para continuar.';
        if (errorEl) {
          errorEl.textContent = this.error;
          errorEl.hidden = false;
          errorEl.setAttribute('role', 'alert');
        }
        if (!email) {
          emailInput.setAttribute('aria-invalid', 'true');
          emailInput.setAttribute('aria-describedby', 'login-error');
          emailInput.focus();
        } else {
          emailInput.removeAttribute('aria-invalid');
          passwordInput.setAttribute('aria-invalid', 'true');
          passwordInput.setAttribute('aria-describedby', 'login-error');
          passwordInput.focus();
        }
        return;
      }

      if (!hasAcceptedTerms() && this.termsChecked) {
        markTermsAccepted();
      }

      this.lastEmail = email;
      this.error = null;
      this.submitting = true;
      this._render();

      try {
        await this.onSubmit?.(email, password);
      } catch (err) {
        this.submitting = false;
        this.error = err?.friendlyMessage || err?.message || 'Não foi possível entrar.';
        this._render();
      }
    });
  }
}
