// Messages des voyageurs et alertes (nouvelle réservation, conflit de calendrier, échec de paiement…).
// Notifications sur le téléphone : abonnement Web Push, enregistré pour ce compte seulement (RLS).
import type { Row } from '../store.ts';
import { act, h, put, stamp, toast } from '../ui.ts';
import { openBooking } from './bookings.ts';
import { propName, type View } from './types.ts';

const VAPID = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined;

const view: View = async (el, ctx) => {
  const msgs = h('section'), notes = h('section');
  put(el, h('div', { class: 'head' }, h('h1', {}, 'Messages et alertes'), pushButton(ctx)), msgs, notes);

  async function draw() {
    const [m, n] = await Promise.all([
      ctx.canManage ? ctx.store.list('guest_messages', { order: ['created_at', false], limit: 200 }) : Promise.resolve([]),
      ctx.store.list('notifications', { order: ['created_at', false], limit: 200 }),
    ]);
    const ids = [...new Set(m.map((x) => x.booking_id))];
    const books = ids.length ? await ctx.store.list('bookings', { in: ['id', ids] }) : [];
    const bk = new Map(books.map((b) => [b.id, b]));

    if (ctx.canManage) put(msgs, h('h2', {}, `Messages des voyageurs${m.some((x) => !x.read_at) ? ` (${m.filter((x) => !x.read_at).length} non lu${m.filter((x) => !x.read_at).length > 1 ? 's' : ''})` : ''}`),
      m.length ? h('ul', { class: 'feed' }, m.map((x) => {
        const b = bk.get(x.booking_id);
        return h('li', { class: x.read_at ? '' : 'unread' },
          h('div', { class: 'row between' },
            h('span', {}, h('strong', {}, b?.guest_name ?? 'Voyageur'), ' · ', b ? propName(ctx, b.property_id) : '', ' · ', h('span', { class: 'muted' }, stamp(x.created_at))),
            h('span', { class: 'row' },
              b && h('button', { class: 'b small', onclick: () => openBooking(ctx, b as Row, draw) }, 'Réservation'),
              b?.guest_email && h('a', { class: 'b small', href: `mailto:${b.guest_email}?subject=${encodeURIComponent(`Votre séjour ${b.ref}`)}` }, 'Répondre par e-mail'),
              !x.read_at && h('button', { class: 'b small', onclick: async (e: Event) => { if (await act(e.target as HTMLButtonElement, () => ctx.store.update('guest_messages', { id: x.id }, { read_at: new Date().toISOString() }))) draw(); } }, 'Lu'))),
          h('p', { class: 'pre' }, x.text));
      })) : h('p', { class: 'empty' }, 'Aucun message.'));

    const unread = n.filter((x) => !x.read_at);
    put(notes, h('div', { class: 'row between' }, h('h2', {}, 'Alertes'),
      unread.length > 0 && h('button', { class: 'b small', onclick: async (e: Event) => {
        if (await act(e.target as HTMLButtonElement, async () => { for (const x of unread) await ctx.store.update('notifications', { id: x.id }, { read_at: new Date().toISOString() }); })) draw();
      } }, `Tout marquer lu (${unread.length})`)),
      n.length ? h('ul', { class: 'feed' }, n.map((x) => h('li', { class: x.read_at ? '' : 'unread' },
        h('div', { class: 'row between' }, h('strong', {}, x.title), h('span', { class: 'muted small' }, stamp(x.created_at))),
        x.body && h('p', { class: 'pre' }, x.body),
        x.url && h('a', { href: x.url, onclick: () => { if (!x.read_at) ctx.store.update('notifications', { id: x.id }, { read_at: new Date().toISOString() }); } }, 'Ouvrir'))))
        : h('p', { class: 'empty' }, 'Aucune alerte.'));
  }
  await draw();
};
export default view;

function pushButton(ctx: Parameters<View>[1]) {
  if (ctx.store.demo) return h('span', { class: 'muted small' }, 'Démo : notifications sur le téléphone indisponibles sans serveur.');
  if (!VAPID || !('serviceWorker' in navigator) || !('PushManager' in window)) return h('span', { class: 'muted small' }, 'Notifications sur le téléphone : non disponibles sur cet appareil.');
  const b = h('button', { class: 'b' }, 'Recevoir les alertes sur cet appareil') as HTMLButtonElement;
  navigator.serviceWorker.ready.then(async (reg) => { if (await reg.pushManager.getSubscription()) { b.textContent = 'Alertes activées sur cet appareil'; b.disabled = true; } });
  b.onclick = () => act(b, async () => {
    if ((await Notification.requestPermission()) !== 'granted') throw new Error('Autorisation refusée dans le navigateur.');
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(VAPID) });
    const j = sub.toJSON();
    await ctx.store.insert('push_subscriptions', { endpoint: j.endpoint, p256dh: j.keys!.p256dh, auth: j.keys!.auth, user_agent: navigator.userAgent.slice(0, 200) });
    b.textContent = 'Alertes activées sur cet appareil';
    toast('Cet appareil recevra les alertes. Sur iPhone : ajoutez d’abord la console à l’écran d’accueil.');
  }).then(() => undefined);
  return b;
}

function b64u(s: string) {
  const raw = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}
