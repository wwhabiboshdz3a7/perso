// Réservations : liste filtrable, fiche détaillée, actions sensibles (serveur + confirmation + journal).
import type { Row } from '../store.ts';
import { act, area, confirmTyped, day, eur, field, h, KIND, modal, num, put, SOURCE, stamp, statusTag, table, toast, today } from '../ui.ts';
import { propName, type Ctx, type View } from './types.ts';

const view: View = async (el, ctx) => {
  const f = { status: 'active', property: '', source: '', q: '' };
  const host = h('div');
  const bar = h('div', { class: 'filters' },
    sel('Statut', [['active', 'En cours et à venir'], ['pending', 'En attente'], ['confirmed', 'Confirmées'], ['cancelled', 'Annulées'], ['all', 'Toutes']], (v) => { f.status = v; draw(); }),
    sel('Logement', [['', 'Tous'], ...ctx.props.map((p) => [p.id, p.name_fr] as [string, string])], (v) => { f.property = v; draw(); }),
    sel('Source', [['', 'Toutes'], ...Object.entries(SOURCE)], (v) => { f.source = v; draw(); }),
    h('label', { class: 'f inline' }, h('span', {}, 'Chercher'), h('input', { type: 'search', placeholder: 'Nom, e-mail, référence', oninput: (e: Event) => { f.q = (e.target as HTMLInputElement).value.toLowerCase(); draw(); } })));
  put(el, h('div', { class: 'head' }, h('h1', {}, 'Réservations')), bar, host);

  let all: Row[] = [];
  async function load() { all = await ctx.store.list('bookings', { order: ['check_in', true], limit: 2000 }); draw(); }
  function draw() {
    const t = today();
    const rows = all.filter((b) =>
      (f.status === 'all' || (f.status === 'active' ? ['pending', 'confirmed', 'conflict'].includes(b.status) && b.check_out >= t : b.status === f.status)) &&
      (!f.property || b.property_id === f.property) && (!f.source || b.source === f.source) &&
      (!f.q || [b.guest_name, b.guest_email, b.ref].some((x) => String(x ?? '').toLowerCase().includes(f.q))));
    put(host, h('p', { class: 'muted small' }, `${rows.length} ligne(s)`), table(rows, [
      { k: 'ref', label: 'Réf.', get: (b) => h('code', {}, b.ref), sort: (b) => b.ref },
      { k: 'p', label: 'Logement', get: (b) => propName(ctx, b.property_id), sort: (b) => b.property_id },
      { k: 'in', label: 'Arrivée', get: (b) => day(b.check_in), sort: (b) => b.check_in },
      { k: 'out', label: 'Départ', get: (b) => day(b.check_out), sort: (b) => b.check_out },
      { k: 'g', label: 'Voyageur', get: (b) => b.guest_name ?? '—', sort: (b) => b.guest_name ?? '' },
      { k: 's', label: 'Source', get: (b) => `${SOURCE[b.source] ?? b.source} · ${KIND[b.kind] ?? b.kind}` },
      { k: 'st', label: 'Statut', get: (b) => statusTag(b.status), sort: (b) => b.status },
      { k: 't', label: 'Total', num: true, get: (b) => eur(b.amount_total), sort: (b) => Number(b.amount_total ?? 0) },
      { k: 'pd', label: 'Payé', num: true, get: (b) => (Number(b.amount_paid) ? eur(b.amount_paid) : '—') },
    ], { empty: 'Aucune réservation pour ces filtres.', onRow: (b) => openBooking(ctx, b, load) }));
  }
  await load();
  const id = location.hash.split('/')[2];
  if (id) { const b = all.find((x) => x.id === id || x.ref === id); if (b) openBooking(ctx, b, load); }
};
export default view;

function sel(label: string, opts: [string, string][], on: (v: string) => void) {
  const s = h('select', { onchange: (e: Event) => on((e.target as HTMLSelectElement).value) }, opts.map(([v, l]) => h('option', { value: v }, l)));
  return h('label', { class: 'f inline' }, h('span', {}, label), s);
}

/** Fiche d'une réservation, avec les actions permises selon son état. */
export async function openBooking(ctx: Ctx, b: Row, reload: () => void) {
  const pays = ctx.canManage ? await ctx.store.list('payments', { eq: { booking_id: b.id }, order: ['created_at', true] }).catch(() => []) : [];
  const nights = Math.round((Date.parse(b.check_out) - Date.parse(b.check_in)) / 864e5);
  const direct = b.source === 'direct';
  const active = ['pending', 'confirmed'].includes(b.status);
  const refundable = Number(b.amount_paid ?? 0) - Number(b.amount_refunded ?? 0);
  const close = () => { d.close(); reload(); };

  const actions = h('div', { class: 'row wrap' },
    b.kind === 'request' && b.status === 'pending' && [
      h('button', { class: 'b primary', onclick: async (e: Event) => {
        if (!(await confirmTyped({ title: 'Accepter la demande', body: `${propName(ctx, b.property_id)}, ${day(b.check_in)} → ${day(b.check_out)}. Le voyageur reçoit la confirmation et le lien de son espace séjour.`, word: b.ref, action: 'Accepter' }))) return;
        const r = await act(e.target as HTMLButtonElement, () => ctx.store.fn<{ mailed?: boolean }>('decide_request', { booking_id: b.id, accept: true }));
        if (r) { toast(r.mailed === false ? 'Demande acceptée. Aucun e-mail n’est parti (envoi non configuré) : copiez le lien voyageur et transmettez-le.' : 'Demande acceptée.', r.mailed === false); close(); }
      } }, 'Accepter'),
      h('button', { class: 'b', onclick: async (e: Event) => {
        if (!(await confirmTyped({ title: 'Refuser la demande', body: 'Le voyageur est prévenu par e-mail ; les dates se libèrent.', word: b.ref, action: 'Refuser', danger: true }))) return;
        const r = await act(e.target as HTMLButtonElement, () => ctx.store.fn<{ mailed?: boolean }>('decide_request', { booking_id: b.id, accept: false }));
        if (r) { toast(r.mailed === false ? 'Demande refusée. Aucun e-mail n’est parti (envoi non configuré) : prévenez le voyageur.' : 'Demande refusée.', r.mailed === false); close(); }
      } }, 'Refuser')],
    direct && active && ctx.canManage && !(b.kind === 'request' && b.status === 'pending') && h('button', { class: 'b danger', onclick: async (e: Event) => {
      const amount = num('refund', refundable > 0 ? refundable : 0, { min: 0, max: refundable, step: '0.01' });
      const reason = area('reason', '', { maxlength: 300, rows: 2 });
      const extra = h('div', { class: 'stack' },
        field(`Montant remboursé (maximum ${eur(refundable)})`, amount, 'Le remboursement part sur la carte du voyageur (5 à 10 jours).'),
        field('Motif (journal, e-mail au voyageur)', reason));
      if (!(await confirmTyped({ title: 'Annuler la réservation', body: 'Les dates se libèrent immédiatement sur la vitrine.', word: b.ref, action: 'Annuler et rembourser', danger: true, extra }))) return;
      if (!reason.value.trim()) return toast('Indiquez un motif.', true);
      const r = await act(e.target as HTMLButtonElement, () => ctx.store.fn<{ refunded_eur: number }>('cancel', { booking_id: b.id, refund_eur: Number(amount.value) || 0, reason: reason.value.trim() }));
      if (r) { toast(`Réservation annulée. Remboursé : ${eur(r.refunded_eur)}.`); close(); }
    } }, 'Annuler…'),
    b.kind === 'block' && ctx.canManage && h('button', { class: 'b danger', onclick: async (e: Event) => {
      if (await act(e.target as HTMLButtonElement, () => ctx.store.remove('bookings', { id: b.id }), 'Blocage supprimé.')) close();
    } }, 'Supprimer le blocage'),
    direct && b.status === 'confirmed' && ctx.canManage && h('button', { class: 'b', onclick: async (e: Event) => {
      const r = await act(e.target as HTMLButtonElement, () => ctx.store.fn<{ url: string }>('guest_link', { booking_id: b.id }));
      if (r) { await navigator.clipboard?.writeText(r.url).catch(() => undefined); toast('Lien de l’espace séjour copié (consultation journalisée).'); }
    } }, 'Copier le lien voyageur'),
    direct && b.status === 'confirmed' && ctx.canManage && (() => {
      const inp = h('input', { maxlength: 12, inputmode: 'numeric', autocomplete: 'off', placeholder: b.has_lock_code ? 'défini : saisir pour remplacer' : 'code créé dans Bold', 'aria-label': 'Code de la porte' }) as HTMLInputElement;
      return h('span', { class: 'row' }, inp, h('button', { class: 'b', onclick: async (e: Event) => {
        const v = inp.value.trim();
        if (await act(e.target as HTMLButtonElement, () => ctx.store.fn('set_stay_code', { booking_id: b.id, code: v }), v ? 'Code de la porte enregistré : le voyageur le verra le jour J, à 150 m.' : 'Code retiré.')) { inp.value = ''; inp.placeholder = v ? 'défini : saisir pour remplacer' : 'code créé dans Bold'; }
      } }, 'Code de la porte'));
    })(),
    direct && ctx.canManage && h('button', { class: 'b', onclick: async (e: Event) => {
      const r = await act(e.target as HTMLButtonElement, () => ctx.store.fn('export_guest', { booking_id: b.id }));
      if (r) download(`donnees-${b.ref}.json`, JSON.stringify(r, null, 2));
    } }, 'Exporter les données (RGPD)'));

  const d = modal(`Réservation ${b.ref}`,
    h('div', { class: 'cols' },
      h('dl', { class: 'kv' },
        kv('Logement', propName(ctx, b.property_id)), kv('Dates', `${day(b.check_in)} → ${day(b.check_out)} (${nights} nuit${nights > 1 ? 's' : ''})`),
        kv('Statut', statusTag(b.status)), kv('Source', `${SOURCE[b.source] ?? b.source} · ${KIND[b.kind] ?? b.kind}`),
        kv('Voyageurs', b.kind === 'block' || b.kind === 'import' ? '—' : `${b.adults} adulte(s), ${b.children} enfant(s)`),
        b.pending_start && kv('Changement en attente', `${day(b.pending_start)} → ${day(b.pending_end)} (confirmé au prochain passage)`),
        b.note && kv('Note', b.note), b.cancel_reason && kv('Motif d’annulation', b.cancel_reason), kv('Créée', stamp(b.created_at))),
      direct && b.kind !== 'block' && h('dl', { class: 'kv' },
        kv('Nom', b.guest_name), kv('E-mail', b.guest_email ? h('a', { href: `mailto:${b.guest_email}` }, b.guest_email) : '—'),
        kv('Téléphone', b.guest_phone ? h('a', { href: `tel:${b.guest_phone}` }, b.guest_phone) : '—'), kv('Langue', b.lang),
        b.message && kv('Message', b.message),
        b.arrival_form && kv('Formulaire d’arrivée', `${b.arrival_form.arrival_time ?? ''} · ${b.arrival_form.adults ?? ''} ad. ${b.arrival_form.children ?? ''} enf. ${b.arrival_form.plate ? '· ' + b.arrival_form.plate : ''} ${b.arrival_form.note ? '· ' + b.arrival_form.note : ''}`),
        b.webkey_error && kv('Serrure', h('span', { class: 'err' }, b.webkey_error)))),
    direct && b.amount_total != null && h('section', {}, h('h3', {}, 'Montants (calculés par le serveur)'),
      h('dl', { class: 'kv' }, kv('Total', eur(b.amount_total)), kv('Payé', eur(b.amount_paid)), Number(b.amount_refunded) > 0 && kv('Remboursé', eur(b.amount_refunded)),
        b.balance_due_date && kv('Solde', `${eur(Number(b.amount_total) - Number(b.amount_paid))} le ${day(b.balance_due_date)}${b.balance_paid_at ? ', payé' : ''}`)),
      b.quote?.lines && h('p', { class: 'muted small' }, b.quote.lines.map((l: Row) => `${l.nights} × ${eur(l.unit)}`).join(' + '), b.quote.cleaning_fee ? ` + ménage ${eur(b.quote.cleaning_fee)}` : '', b.quote.tourist_tax ? ` + taxe ${eur(b.quote.tourist_tax)}` : '')),
    pays.length > 0 && h('section', {}, h('h3', {}, 'Paiements'), table(pays, [
      { k: 'k', label: 'Type', get: (p) => (p.kind === 'balance' ? 'Solde' : 'Initial') },
      { k: 'a', label: 'Montant', num: true, get: (p) => eur(p.amount) },
      { k: 's', label: 'État', get: (p) => p.status },
      { k: 'r', label: 'Remboursé', num: true, get: (p) => (Number(p.refunded_amount) ? eur(p.refunded_amount) : '—') },
      { k: 'd', label: 'Payé le', get: (p) => stamp(p.paid_at) },
    ])),
    h('section', {}, h('h3', {}, 'Actions'), actions));
}

const kv = (k: string, v: unknown) => [h('dt', {}, k), h('dd', {}, (v ?? '—') as Node)];

export function download(name: string, text: string) {
  const a = h('a', { href: URL.createObjectURL(new Blob([text], { type: 'application/json' })), download: name });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
