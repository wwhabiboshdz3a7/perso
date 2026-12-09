// Réglages : compte (sécurité) pour tous ; conditions, remboursements et conservation des données pour l'admin.
import { act, area, field, h, num, put, tag, txt, values } from '../ui.ts';
import type { View } from './types.ts';

const ROLE: Record<string, string> = { admin: 'Administrateur', owner: 'Propriétaire', staff: 'Personnel' };

const view: View = async (el, ctx) => {
  const me = h('section', {}, h('h2', {}, 'Mon compte'),
    h('dl', { class: 'kv' },
      h('dt', {}, 'E-mail'), h('dd', {}, ctx.email),
      h('dt', {}, 'Rôles'), h('dd', {}, ctx.roles.filter((r) => ROLE[r]).map((r) => [tag(ROLE[r]), ' '])),
      h('dt', {}, 'Double authentification'), h('dd', {}, tag('Active', 'confirmed'), ' ', h('small', { class: 'muted' }, 'obligatoire pour entrer ; impossible à désactiver ici.')),
      h('dt', {}, 'Session'), h('dd', {}, 'fermée après 20 minutes sans activité.')),
    h('div', { class: 'row' }, h('button', { class: 'b', onclick: async () => { await ctx.store.signOut(); location.reload(); } }, 'Se déconnecter')),
    h('p', { class: 'muted small' }, 'Téléphone perdu ou changé : demandez à l’administrateur de réinitialiser votre double authentification.'));
  put(el, h('div', { class: 'head' }, h('h1', {}, 'Réglages')), me);
  if (!ctx.isAdmin) return;

  const [s] = await ctx.store.list('app_settings', { select: 'cancellation_fr, cancellation_en, refund_full_days, refund_half_days, photo_retention_days, guest_data_months, notify_email, mail_from' });
  if (!s) return;
  const f = h('form', { class: 'grid2' },
    h('fieldset', { class: 'span2' }, h('legend', {}, 'Conditions d’annulation (affichées avant le paiement)'),
      field('Français', area('cancellation_fr', s.cancellation_fr, { rows: 5, maxlength: 3000 })),
      field('Anglais', area('cancellation_en', s.cancellation_en, { rows: 5, maxlength: 3000 }))),
    h('fieldset', {}, h('legend', {}, 'Remboursement proposé à l’annulation'),
      field('Total si annulé au moins … jours avant', num('refund_full_days', s.refund_full_days, { min: 0, max: 365, step: 1, required: true })),
      field('Moitié si annulé au moins … jours avant', num('refund_half_days', s.refund_half_days, { min: 0, max: 365, step: 1, required: true }), 'Proposition seulement : vous choisissez le montant à chaque annulation.')),
    h('fieldset', {}, h('legend', {}, 'Conservation des données (RGPD)'),
      field('Photos d’état des lieux (jours)', num('photo_retention_days', s.photo_retention_days, { min: 7, max: 730, step: 1, required: true })),
      field('Données des voyageurs (mois après le séjour)', num('guest_data_months', s.guest_data_months, { min: 12, max: 120, step: 1, required: true }), 'Au-delà : nom, e-mail, téléphone et messages effacés ; montants gardés pour la comptabilité.')),
    h('fieldset', {}, h('legend', {}, 'E-mails'),
      field('Alertes envoyées à', txt('notify_email', s.notify_email, { type: 'email', maxlength: 160 })),
      field('Expéditeur', txt('mail_from', s.mail_from, { maxlength: 160, placeholder: 'Nom <adresse@domaine>' }))),
    h('div', { class: 'row span2' }, h('button', { type: 'submit', class: 'b primary' }, 'Enregistrer')));
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = values(f);
    await act(f.querySelector('button[type=submit]'), () => ctx.store.fn('save_settings', { settings: { ...v, notify_email: v.notify_email || null, mail_from: v.mail_from || null, cancellation_fr: v.cancellation_fr ?? '', cancellation_en: v.cancellation_en ?? '' } }), 'Réglages enregistrés.');
  });
  el.append(h('section', {}, h('h2', {}, 'Réglages du site'), f));
};
export default view;
