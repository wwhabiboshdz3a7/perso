// Retour de paiement / suivi d'une demande. L'état vient du serveur, qui relit Stripe si besoin :
// le navigateur ne confirme jamais rien. Accès par référence + clé privée de l'adresse.
import './styles/base.css';
import './styles/pages.css';
import { api, ApiError, DEMO, type Status } from './lib/api.ts';
import { $, h, put } from './lib/dom.ts';
import { chrome } from './lib/chrome.ts';
import { eur, L, longDate } from './lib/i18n.ts';

chrome();
const main = $('#main');
const q = new URLSearchParams(location.search);
const ref = q.get('ref') ?? '', key = q.get('k') ?? '';
let tries = 0;

async function load() {
  try {
    const s = await api.status({ ref, key });
    show(s);
    // Paiement en cours de confirmation (webhook pas encore arrivé) : on relit quelques fois.
    if (s.status === 'pending' && s.kind === 'payment' && !q.has('annule') && tries++ < 8) setTimeout(load, 2500);
  } catch (e) {
    put(main, h('section', { class: 'state' }, h('p', { class: 'err' }, e instanceof ApiError ? e.message : L('Erreur inattendue.', 'Unexpected error.'))));
  }
}

function headline(s: Status): [string, string] {
  if (s.status === 'confirmed') return [L('Confirmé.', 'Confirmed.'), L('Votre séjour est réservé. Un e-mail de confirmation suit.', 'Your stay is booked. A confirmation e-mail follows.')];
  if (s.kind === 'request' && s.status === 'pending') return [L('Demande envoyée.', 'Request sent.'), L('Le propriétaire vous répond par e-mail. Rien n’a été prélevé.', 'The owner will reply by e-mail. Nothing has been charged.')];
  if (s.status === 'pending') return q.has('annule')
    ? [L('Paiement interrompu.', 'Payment interrupted.'), L('Vos dates restent retenues quelques minutes ; vous pouvez reprendre la réservation.', 'Your dates stay on hold for a few minutes; you can resume the booking.')]
    : [L('Paiement en cours…', 'Payment in progress…'), L('Confirmation par Stripe, quelques secondes.', 'Stripe is confirming, a few seconds.')];
  if (s.status === 'cancelled') return [L('Annulée.', 'Cancelled.'), L('Cette réservation est annulée.', 'This booking is cancelled.')];
  return [L('Expirée.', 'Expired.'), L('Le délai de paiement est passé ; les dates ont été libérées.', 'The payment window has passed; the dates were released.')];
}

function show(s: Status) {
  const [title, line] = headline(s);
  const due = s.amount_total != null ? Number(s.amount_total) - Number(s.amount_paid) : 0;
  const payBalance = h('button', { class: 'btn', type: 'button', onclick: async (e: Event) => {
    const b = e.currentTarget as HTMLButtonElement; b.disabled = true;
    try { const r = await api.status({ ref, key, action: 'pay_balance' }); if (r.url) location.assign(r.url); }
    catch (x) { b.disabled = false; alert((x as Error).message); }
  } }, L(`Régler le solde (${eur(due)})`, `Pay the balance (${eur(due)})`));
  put(main, h('section', { class: 'state' },
    h('h1', { class: 'title' }, h('span', { class: 'l' }, h('span', { class: 'serif' }, title))),
    h('p', { class: 'line' }, line),
    h('dl', {},
      h('dt', {}, L('Référence', 'Reference')), h('dd', {}, s.ref),
      h('dt', {}, L('Dates', 'Dates')), h('dd', {}, `${longDate(s.check_in)} → ${longDate(s.check_out)}`),
      h('dt', {}, L('Voyageurs', 'Guests')), h('dd', {}, String(s.adults + s.children)),
      s.amount_total != null && [h('dt', {}, 'Total'), h('dd', {}, eur(Number(s.amount_total)))],
      s.amount_paid > 0 && [h('dt', {}, L('Payé', 'Paid')), h('dd', {}, eur(s.amount_paid))],
      s.balance_due_date && !s.balance_paid && [h('dt', {}, L('Solde', 'Balance')), h('dd', {}, L(`le ${longDate(s.balance_due_date)}`, `on ${longDate(s.balance_due_date)}`))],
      h('dt', {}, L('Adresse', 'Address')), h('dd', {}, s.address ?? (s.status === 'confirmed' ? (s.district ?? '') : L('communiquée à la confirmation', 'given on confirmation')))),
    s.status === 'confirmed' && due > 0 && !s.balance_paid && !DEMO && payBalance,
    s.guest_url && h('p', {}, h('a', { class: 'btn btn-line', href: s.guest_url }, L('Ouvrir l’espace séjour', 'Open your stay page'))),
    s.guest_url && h('p', { class: 'note' }, L('Gardez ce lien : il donne accès au guide, au code d’accès le jour venu, et au contact du propriétaire.', 'Keep this link: it opens the guide, the access code on the day, and the owner’s contact.')),
    DEMO && s.kind === 'request' && s.status === 'pending' && h('div', { class: 'panel' },
      h('p', { class: 'note' }, L('Démo seulement : jouer le rôle du propriétaire.', 'Demo only: play the owner’s part.')),
      h('button', { class: 'btn btn-line', type: 'button', onclick: async () => { await (await import('./lib/demo.ts')).handle('demo-confirm', { ref }); load(); } },
        L('Accepter la demande (démo)', 'Accept the request (demo)')))));
}

if (!/^[A-Z0-9]{8}$/.test(ref) || !/^[A-Za-z0-9_-]{22}$/.test(key)) put(main, h('section', { class: 'state' }, h('p', { class: 'err' }, L('Lien incomplet.', 'Incomplete link.'))));
else load();
