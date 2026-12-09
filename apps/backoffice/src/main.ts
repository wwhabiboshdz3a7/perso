// Console de gestion : connexion → double authentification obligatoire → écrans.
import './style.css';
import { DEMO, store } from './store.ts';
import { $, h, put, toast } from './ui.ts';
import { login } from './auth.ts';
import type { Ctx, View } from './views/types.ts';

// Refus d'être affiché dans un cadre (pas d'en-tête X-Frame-Options possible sur GitHub Pages).
if (window.top !== window.self) { document.documentElement.replaceChildren(); throw new Error('cadre refusé'); }

if ('serviceWorker' in navigator && !import.meta.env.DEV) navigator.serviceWorker.register('./sw.js').catch(() => undefined);

const app = $('#app');
const IDLE_MIN = 20;

const VIEWS: Record<string, { label: string; load: () => Promise<{ default: View }>; roles?: string[] }> = {
  calendrier: { label: 'Calendrier', load: () => import('./views/calendar.ts') },
  reservations: { label: 'Réservations', load: () => import('./views/bookings.ts') },
  paiements: { label: 'Paiements', load: () => import('./views/payments.ts'), roles: ['admin', 'owner'] },
  logements: { label: 'Logements', load: () => import('./views/properties.ts'), roles: ['admin', 'owner'] },
  menage: { label: 'Ménage et maintenance', load: () => import('./views/ops.ts') },
  messages: { label: 'Messages et alertes', load: () => import('./views/inbox.ts') },
  comptes: { label: 'Comptes', load: () => import('./views/accounts.ts'), roles: ['admin'] },
  journal: { label: 'Journal', load: () => import('./views/audit.ts'), roles: ['admin', 'owner'] },
  reglages: { label: 'Réglages', load: () => import('./views/settings.ts') },
};

async function start() {
  const s = await store.session();
  if (!s || s.aal !== 'aal2') return login(app, start);
  if (!s.roles.some((r) => ['admin', 'owner', 'staff'].includes(r))) {
    put(app, h('main', { class: 'center' }, h('h1', {}, 'Accès refusé'), h('p', {}, 'Ce compte n’a aucun rôle de gestion.'),
      h('button', { class: 'b', onclick: async () => { await store.signOut(); start(); } }, 'Se déconnecter')));
    return;
  }
  const props = await store.list('properties', { order: ['position', true] });
  const ctx: Ctx = { store, roles: s.roles, email: s.email, props, isAdmin: s.roles.includes('admin'), canManage: s.roles.some((r) => r === 'admin' || r === 'owner') };
  shell(ctx);
  idle();
}

function shell(ctx: Ctx) {
  const nav = h('nav', { class: 'nav', 'aria-label': 'Sections' });
  const main = h('main', { class: 'view', id: 'view', tabindex: -1 });
  put(app,
    h('div', { class: 'layout' },
      h('header', { class: 'top' },
        h('span', { class: 'brand' }, 'Console'),
        DEMO && h('span', { class: 'demo' }, 'Démo : aucune base reliée, rien n’est réel'),
        h('span', { class: 'who' }, ctx.email, ' · ', ctx.roles.join(', ')),
        h('button', { class: 'b', onclick: async () => { await store.signOut(); location.hash = ''; start(); } }, 'Déconnexion')),
      nav, main));
  const route = async () => {
    const key = location.hash.replace(/^#\/?/, '').split('/')[0] || 'calendrier';
    const v = VIEWS[key] && (!VIEWS[key].roles || VIEWS[key].roles!.some((r) => ctx.roles.includes(r))) ? key : 'calendrier';
    put(nav, Object.entries(VIEWS).filter(([, x]) => !x.roles || x.roles.some((r) => ctx.roles.includes(r)))
      .map(([k, x]) => h('a', { href: `#/${k}`, 'aria-current': k === v ? 'page' : null }, x.label)));
    document.querySelectorAll('dialog').forEach((d) => d.close());   // une fenêtre ne survit pas au changement d'écran
    put(main, h('p', { class: 'muted' }, 'Chargement…'));
    try { await (await VIEWS[v].load()).default(main, ctx); }
    catch (e) { put(main, h('p', { class: 'err' }, (e as Error).message)); }
    main.focus({ preventScroll: true });
  };
  window.onhashchange = route;
  route();
}

/** Déconnexion après 20 minutes sans activité (le jeton d'accès, lui, expire après 15 minutes). */
function idle() {
  let t = 0;
  const reset = () => { clearTimeout(t); t = window.setTimeout(async () => { await store.signOut(); toast('Session fermée après 20 minutes d’inactivité.'); start(); }, IDLE_MIN * 60_000); };
  for (const ev of ['pointerdown', 'keydown', 'visibilitychange']) addEventListener(ev, reset, { passive: true });
  reset();
}

start();
