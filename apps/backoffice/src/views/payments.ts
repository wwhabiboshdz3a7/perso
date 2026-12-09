// Paiements : ce que Stripe a réellement encaissé et remboursé (d'après les webhooks), et les soldes à venir.
// Aucun chiffre estimé : chaque total est la somme des lignes affichées.

import { day, eur, h, put, stamp, table, tag, today } from '../ui.ts';
import { openBooking } from './bookings.ts';
import { propName, type View } from './types.ts';

const PAY: Record<string, [string, string]> = {
  open: ['Ouvert', 'pending'], paid: ['Payé', 'confirmed'], expired: ['Expiré', 'expired'], failed: ['Échoué', 'cancelled'],
  refunded: ['Remboursé', 'expired'], partially_refunded: ['Remb. partiel', 'pending'],
};

const view: View = async (el, ctx) => {
  const year = h('select', {}) as HTMLSelectElement;
  const host = h('div');
  put(el, h('div', { class: 'head' }, h('h1', {}, 'Paiements'), h('label', { class: 'f inline' }, h('span', {}, 'Année'), year)), host);

  const [pays, books] = await Promise.all([
    ctx.store.list('payments', { order: ['created_at', false], limit: 5000 }),
    ctx.store.list('bookings', { eq: { source: 'direct' }, limit: 5000 }),
  ]);
  const byId = new Map(books.map((b) => [b.id, b]));
  const years = [...new Set(pays.filter((p) => p.paid_at).map((p) => p.paid_at.slice(0, 4)))].sort().reverse();
  const cur = today().slice(0, 4);
  if (!years.includes(cur)) years.unshift(cur);
  put(year, years.map((y) => h('option', { value: y }, y)));
  year.onchange = draw;
  draw();

  function draw() {
    const y = year.value;
    const paid = pays.filter((p) => p.paid_at?.startsWith(y));
    const inSum = paid.reduce((s, p) => s + Number(p.amount), 0);
    const outSum = paid.reduce((s, p) => s + Number(p.refunded_amount ?? 0), 0);
    const due = books.filter((b) => b.status === 'confirmed' && b.balance_due_date && !b.balance_paid_at && Number(b.amount_total) > Number(b.amount_paid))
      .sort((a, b) => a.balance_due_date.localeCompare(b.balance_due_date));
    const dueSum = due.reduce((s, b) => s + Number(b.amount_total) - Number(b.amount_paid), 0);

    // Par mois : encaissé et remboursé, d'après la date de paiement.
    const months = Array.from({ length: 12 }, (_, i) => `${y}-${String(i + 1).padStart(2, '0')}`).map((m) => {
      const ps = paid.filter((p) => p.paid_at.startsWith(m));
      return { m, n: ps.length, in: ps.reduce((s, p) => s + Number(p.amount), 0), out: ps.reduce((s, p) => s + Number(p.refunded_amount ?? 0), 0) };
    });
    const max = Math.max(1, ...months.map((x) => x.in));

    put(host,
      h('div', { class: 'stats' },
        stat(`Encaissé en ${y}`, eur(inSum), `${paid.length} paiement(s) réglé(s)`),
        stat(`Remboursé sur ces paiements`, eur(outSum)),
        stat('Net', eur(inSum - outSum), 'avant frais Stripe'),
        stat('Soldes à venir', eur(dueSum), `${due.length} réservation(s)`)),
      paid.length === 0 && h('p', { class: 'empty' }, `Aucun paiement réglé en ${y}.`),
      paid.length > 0 && h('table', { class: 'months' }, h('caption', {}, 'Par mois (date de paiement)'),
        h('thead', {}, h('tr', {}, h('th', {}, 'Mois'), h('th', { class: 'num' }, 'Paiements'), h('th', { class: 'num' }, 'Encaissé'), h('th', { class: 'num' }, 'Remboursé'), h('th', {}, ''))),
        h('tbody', {}, months.map((x) => h('tr', {},
          h('td', {}, new Date(x.m + '-15T12:00:00Z').toLocaleDateString('fr-FR', { month: 'long', timeZone: 'UTC' })),
          h('td', { class: 'num' }, x.n || '—'), h('td', { class: 'num' }, x.in ? eur(x.in) : '—'), h('td', { class: 'num' }, x.out ? eur(x.out) : '—'),
          h('td', { class: 'barcell' }, x.in ? h('span', { class: 'hbar', style: `width:${(x.in / max) * 100}%` }) : null))))),
      due.length > 0 && h('section', {}, h('h2', {}, 'Soldes à venir'),
        h('p', { class: 'muted small' }, 'Le lien de paiement du solde part automatiquement par e-mail à la date indiquée. Sans paiement 48 h après, vous êtes prévenu.'),
        table(due, [
          { k: 'r', label: 'Réf.', get: (b) => h('code', {}, b.ref) },
          { k: 'p', label: 'Logement', get: (b) => propName(ctx, b.property_id) },
          { k: 'g', label: 'Voyageur', get: (b) => b.guest_name },
          { k: 'd', label: 'Échéance', get: (b) => day(b.balance_due_date), sort: (b) => b.balance_due_date },
          { k: 'a', label: 'Montant', num: true, get: (b) => eur(Number(b.amount_total) - Number(b.amount_paid)) },
        ], { onRow: (b) => openBooking(ctx, b, () => location.reload()) })),
      h('section', {}, h('h2', {}, 'Toutes les opérations'),
        table(pays, [
          { k: 'c', label: 'Créé', get: (p) => stamp(p.created_at), sort: (p) => p.created_at },
          { k: 'r', label: 'Réservation', get: (p) => h('code', {}, byId.get(p.booking_id)?.ref ?? '—') },
          { k: 'p', label: 'Logement', get: (p) => propName(ctx, byId.get(p.booking_id)?.property_id ?? '') },
          { k: 'k', label: 'Type', get: (p) => (p.kind === 'balance' ? 'Solde' : 'Initial') },
          { k: 'a', label: 'Montant', num: true, get: (p) => eur(p.amount), sort: (p) => Number(p.amount) },
          { k: 'rf', label: 'Remboursé', num: true, get: (p) => (Number(p.refunded_amount) ? eur(p.refunded_amount) : '—') },
          { k: 's', label: 'État', get: (p) => tag(...(PAY[p.status] ?? [p.status, ''])), sort: (p) => p.status },
          { k: 'pd', label: 'Réglé le', get: (p) => stamp(p.paid_at), sort: (p) => p.paid_at ?? '' },
        ], { empty: 'Aucun paiement enregistré. Ils apparaissent ici dès qu’un voyageur règle par carte.', onRow: (p) => { const b = byId.get(p.booking_id); if (b) openBooking(ctx, b, () => location.reload()); } })));
  }
};
export default view;

const stat = (label: string, value: string, sub?: string) => h('div', { class: 'stat' }, h('span', {}, label), h('strong', {}, value), sub && h('small', {}, sub));
