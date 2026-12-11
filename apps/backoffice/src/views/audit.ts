// Journal : chaque action sensible et chaque écriture, avec auteur, avant et après. Lecture seule (la base refuse toute modification).
import type { Row } from '../store.ts';
import { h, modal, put, stamp, table } from '../ui.ts';
import { propName, type View } from './types.ts';

const ACTION: Record<string, string> = {
  insert: 'Création', update: 'Modification', delete: 'Suppression', cancel_booking: 'Annulation', accept_request: 'Demande acceptée',
  refuse_request: 'Demande refusée', view_guest_link: 'Lien voyageur consulté', export_guest_data: 'Export RGPD', regen_ical_export: 'Adresses iCal changées',
  set_backup_code: 'Code de secours défini', clear_backup_code: 'Code de secours effacé', smart_create: 'Commande connectée créée', set_lock_token: 'Clé API de la serrure enregistrée', clear_lock_token: 'Clé API de la serrure retirée', lock_locate: 'Position lue sur la serrure', lock_code: 'Code de serrure renouvelé', create_user: 'Compte créé',
  grant_role: 'Rôle attribué', revoke_role: 'Rôle retiré', save_settings: 'Réglages', login_failed: 'Connexion refusée', account_locked: 'Compte bloqué',
  purge: 'Purge RGPD', refund: 'Remboursement',
};

const view: View = async (el, ctx) => {
  const rows = await ctx.store.list('audit_log', { order: ['at', false], limit: 1000 });
  const f = { action: '', q: '' };
  const host = h('div');
  const actions = [...new Set(rows.map((r) => r.action))].sort();
  put(el, h('div', { class: 'head' }, h('h1', {}, 'Journal')),
    h('p', { class: 'muted small' }, 'Les 1 000 dernières entrées. Le journal ne peut être ni modifié ni effacé, même par un administrateur.'),
    h('div', { class: 'filters' },
      h('label', { class: 'f inline' }, h('span', {}, 'Action'), h('select', { onchange: (e: Event) => { f.action = (e.target as HTMLSelectElement).value; draw(); } },
        h('option', { value: '' }, 'Toutes'), actions.map((a) => h('option', { value: a }, ACTION[a] ?? a)))),
      h('label', { class: 'f inline' }, h('span', {}, 'Chercher'), h('input', { type: 'search', placeholder: 'table, identifiant…', oninput: (e: Event) => { f.q = (e.target as HTMLInputElement).value.toLowerCase(); draw(); } }))),
    host);
  function draw() {
    const shown = rows.filter((r) => (!f.action || r.action === f.action) && (!f.q || `${r.entity} ${r.entity_id} ${r.property_id}`.toLowerCase().includes(f.q)));
    put(host, table(shown, [
      { k: 'at', label: 'Quand', get: (r) => stamp(r.at), sort: (r) => r.at },
      { k: 'a', label: 'Action', get: (r) => ACTION[r.action] ?? r.action, sort: (r) => r.action },
      { k: 'e', label: 'Objet', get: (r) => [r.entity, r.entity_id ? h('code', {}, ` ${String(r.entity_id).slice(0, 8)}`) : ''] },
      { k: 'p', label: 'Logement', get: (r) => (r.property_id ? propName(ctx, r.property_id) : '—') },
      { k: 'u', label: 'Auteur', get: (r) => (r.actor ? h('code', {}, String(r.actor).slice(0, 8)) : 'système') },
    ], { empty: 'Aucune entrée.', onRow: detail }));
  }
  draw();
};
export default view;

function detail(r: Row) {
  const json = (x: unknown) => h('pre', { class: 'json' }, x == null ? '—' : JSON.stringify(x, null, 2));
  modal(`${ACTION[r.action] ?? r.action}, ${stamp(r.at)}`,
    h('dl', { class: 'kv' }, h('dt', {}, 'Objet'), h('dd', {}, `${r.entity} ${r.entity_id ?? ''}`), h('dt', {}, 'Auteur'), h('dd', {}, r.actor ?? 'système')),
    h('div', { class: 'cols' }, h('section', {}, h('h3', {}, 'Avant'), json(r.before)), h('section', {}, h('h3', {}, 'Après'), json(r.after))));
}
