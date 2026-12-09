// Connexion : mot de passe, puis code TOTP. Sans facteur vérifié, l'inscription du téléphone est imposée.
import { DEMO, store } from './store.ts';
import { act, field, h, put } from './ui.ts';
import type { DemoStore } from './demo-store.ts';

export async function login(app: HTMLElement, done: () => void) {
  const s = await store.session();
  if (s && s.aal !== 'aal2') return mfa(app, done);
  const email = h('input', { type: 'email', name: 'email', autocomplete: 'username', required: true }) as HTMLInputElement;
  const pw = h('input', { type: 'password', name: 'password', autocomplete: 'current-password', required: true }) as HTMLInputElement;
  const btn = h('button', { class: 'b primary', type: 'submit' }, 'Continuer') as HTMLButtonElement;
  const f = h('form', { class: 'card login' },
    h('h1', {}, 'Console'),
    DEMO && h('p', { class: 'demo-note' }, 'Démo : demo@console.test / demonstration. Aucune base reliée.'),
    field('E-mail', email), field('Mot de passe', pw), btn,
    h('button', { type: 'button', class: 'link', onclick: () => act(null, () => store.resetPassword(email.value), 'Si ce compte existe, un lien a été envoyé.') }, 'Mot de passe oublié'));
  f.onsubmit = async (e) => {
    e.preventDefault();
    const ok = await act(btn, async () => { await store.signIn(email.value, pw.value); return true; });
    if (ok) mfa(app, done);
  };
  put(app, h('main', { class: 'center' }, f));
  email.focus();
}

async function mfa(app: HTMLElement, done: () => void) {
  const factors = (await store.factors()).filter((f) => f.status === 'verified');
  const code = h('input', { name: 'code', inputmode: 'numeric', autocomplete: 'one-time-code', pattern: '[0-9]{6}', maxlength: 6, required: true }) as HTMLInputElement;
  const btn = h('button', { class: 'b primary', type: 'submit' }, 'Valider') as HTMLButtonElement;
  let factorId = factors[0]?.id;
  let setup: HTMLElement | null = null;
  // Démo uniquement : le code courant est affiché, faute de téléphone relié à un vrai compte.
  const demoCode = DEMO ? h('p', { class: 'demo-note' }) : null;
  if (!factorId) {
    const e = await store.enroll();
    factorId = e.id;
    setup = h('div', { class: 'stack' },
      h('p', {}, 'Double authentification obligatoire. Ajoutez ce compte dans une application d’authentification (Google Authenticator, 1Password, Authy…), puis saisissez le code à 6 chiffres.'),
      e.qr && h('img', { class: 'qr', src: e.qr, alt: 'QR code à scanner', width: 180, height: 180 }),
      h('p', {}, 'Clé à saisir à la main : ', h('code', { class: 'secret' }, e.secret)));
  }
  if (demoCode) {
    let shown = false;   // le minuteur s'arrête quand le formulaire quitte la page
    const tick = async () => {
      if (shown && !demoCode.isConnected) return clearInterval(timer);
      shown ||= demoCode.isConnected;
      demoCode.textContent = `Démo : code actuel ${await (store as unknown as DemoStore).currentCode()}`;
    };
    const timer = window.setInterval(tick, 5000); tick();
  }
  const f = h('form', { class: 'card login' }, h('h1', {}, 'Code de vérification'), setup, demoCode, field('Code à 6 chiffres', code), btn,
    h('button', { type: 'button', class: 'link', onclick: async () => { await store.signOut(); login(app, done); } }, 'Changer de compte'));
  f.onsubmit = async (e) => {
    e.preventDefault();
    const ok = await act(btn, async () => { await store.verify(factorId!, code.value.trim()); return true; });
    if (ok) done(); else { code.value = ''; code.focus(); }
  };
  put(app, h('main', { class: 'center' }, f));
  code.focus();
}
