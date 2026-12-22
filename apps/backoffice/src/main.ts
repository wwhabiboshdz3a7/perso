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
  // Le personnel (concierge, ménage) ne voit que « Ménage et maintenance » et ses propres réglages.
  calendrier: { label: 'Calendrier', load: () => import('./views/calendar.ts'), roles: ['admin', 'owner'] },
  reservations: { label: 'Réservations', load: () => import('./views/bookings.ts'), roles: ['admin', 'owner'] },
  paiements: { label: 'Paiements', load: () => import('./views/payments.ts'), roles: ['admin', 'owner'] },
  logements: { label: 'Logements', load: () => import('./views/properties.ts'), roles: ['admin', 'owner'] },
  menage: { label: 'Ménage et maintenance', load: () => import('./views/ops.ts') },
  messages: { label: 'Messages et alertes', load: () => import('./views/inbox.ts'), roles: ['admin', 'owner'] },
  comptes: { label: 'Comptes et accès', load: () => import('./views/accounts.ts'), roles: ['admin', 'owner'] },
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
  // Démo seulement : voir la console comme la concierge, pour montrer ce qu'elle voit (et ce qu'elle ne voit pas).
  const roles = DEMO && sessionStorage.getItem('demo-as') === 'staff' ? ['staff'] : s.roles;
  const ctx: Ctx = { store, roles, email: s.email, props, isAdmin: roles.includes('admin'), canManage: roles.some((r) => r === 'admin' || r === 'owner') };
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
        DEMO && (() => {
          const s = h('select', { 'aria-label': 'Voir la console comme', onchange: () => { sessionStorage.setItem('demo-as', s.value); location.hash = ''; start(); } },
            h('option', { value: 'admin' }, 'Voir comme : administrateur'), h('option', { value: 'staff' }, 'Voir comme : concierge (ménage)')) as HTMLSelectElement;
          s.value = ctx.roles.includes('staff') && !ctx.canManage ? 'staff' : 'admin';
          return s;
        })(),
        h('span', { class: 'who' }, ctx.email, ' · ', ctx.roles.map((r) => ({ admin: 'administrateur', owner: 'propriétaire', staff: 'concierge / ménage' }[r] ?? r)).join(', ')),
        h('button', { class: 'b', onclick: async () => { await store.signOut(); location.hash = ''; start(); } }, 'Déconnexion')),
      nav, main));
  const route = async () => {
    const allowed = (k: string) => !!VIEWS[k] && (!VIEWS[k].roles || VIEWS[k].roles!.some((r) => ctx.roles.includes(r)));
    const home = allowed('calendrier') ? 'calendrier' : 'menage';
    const key = location.hash.replace(/^#\/?/, '').split('/')[0] || home;
    const v = allowed(key) ? key : home;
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
