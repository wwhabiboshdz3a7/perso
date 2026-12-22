// Comptes et accès : l'administrateur invite tout le monde ; le propriétaire invite le personnel (concierge,
// ménage, maintenance) sur ses logements. Création par invitation, rôles, logements confiés.
// Personne ne peut s'inscrire seul ; un rôle ne s'attribue jamais à soi-même (contrôlé par la base).
import type { Row } from '../store.ts';
import { act, confirmTyped, field, h, put, select, stamp, table, tag, txt, values } from '../ui.ts';
import { propName, type View } from './types.ts';

const ROLE: Record<string, string> = { admin: 'Administrateur', owner: 'Propriétaire', staff: 'Concierge / ménage', guest: 'Voyageur' };
const DUTY: Record<string, string> = { all: 'Tout', cleaning: 'Ménage', maintenance: 'Maintenance' };

const view: View = async (el, ctx) => {
  const list = h('section'), staff = h('section');
  const f = h('form', { class: 'row wrap end' },
    field('E-mail', txt('email', '', { type: 'email', required: true, maxlength: 160, autocomplete: 'off' })),
    field('Nom affiché', txt('display_name', '', { required: true, maxlength: 120 })),
    field('Accès', select('role', 'staff', ctx.isAdmin ? [['staff', ROLE.staff], ['owner', ROLE.owner], ['admin', ROLE.admin]] : [['staff', ROLE.staff]])),
    field('Mission (personnel)', select('duty', 'cleaning', Object.entries(DUTY))),
    h('fieldset', { class: 'inline' }, h('legend', {}, 'Logements'),
      ctx.props.map((p) => h('label', { class: 'check' }, h('input', { type: 'checkbox', name: `p:${p.id}`, checked: ctx.props.length === 1 }), p.name_fr))),
    h('button', { type: 'submit', class: 'b primary' }, 'Inviter'));
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = values(f);
    const property_ids = Object.keys(v).filter((k) => k.startsWith('p:') && v[k]).map((k) => k.slice(2));
    if (v.role === 'admin' && !(await confirmTyped({ title: 'Créer un administrateur', body: 'Un administrateur voit et modifie tout, comptes compris.', word: 'ADMIN', action: 'Inviter', danger: true }))) return;
    if (await act(f.querySelector('button[type=submit]'), () => ctx.store.fn('create_user', { email: v.email, display_name: v.display_name, role: v.role, duty: v.duty, property_ids }),
      (ctx.store as { demo?: boolean }).demo ? 'Démo : accès ajouté à la liste, aucun e-mail envoyé.' : 'Invitation envoyée : la personne choisit son mot de passe, puis active la double authentification à sa première connexion.')) { f.reset(); draw(); }
  });
  put(el, h('div', { class: 'head' }, h('h1', {}, 'Comptes et accès')),
    h('section', {}, h('h2', {}, 'Créer un accès'),
      h('p', { class: 'muted small' }, 'La personne reçoit un e-mail pour choisir son mot de passe, puis active la double authentification. Il n’existe pas d’inscription libre.'),
      h('p', { class: 'muted small' }, 'Concierge / ménage : voit uniquement les ménages à faire (jour, logement, nombre de voyageurs) et la maintenance. Ni réservations, ni noms, ni coordonnées, ni montants, ni codes de porte.'), f),
    list, staff);

  async function draw() {
    if (!ctx.isAdmin) return;          // le propriétaire crée des accès ; la liste complète reste à l'administrateur
    const [profiles, roles, ps, props] = await Promise.all([
      ctx.store.list('profiles', { limit: 500 }), ctx.store.list('user_roles', { limit: 2000 }),
      ctx.store.list('property_staff', { limit: 2000 }), ctx.store.list('properties', { select: 'id, owner_id' }),
    ]);
    const name = (id: string) => profiles.find((p) => p.id === id)?.display_name || id.slice(0, 8);
    const users: Row[] = profiles.map((p) => ({ ...p, roles: roles.filter((r) => r.user_id === p.id) }));

    put(list, h('h2', {}, 'Personnes'), table(users, [
      { k: 'n', label: 'Nom', get: (u) => u.display_name || '—', sort: (u) => u.display_name },
      { k: 'r', label: 'Rôles', get: (u) => u.roles.length ? u.roles.map((r: Row) => [tag(ROLE[r.role] ?? r.role, r.role === 'admin' ? 'cancelled' : ''), ' ']) : h('span', { class: 'muted' }, 'aucun : ne peut pas entrer') },
      { k: 'p', label: 'Logements', get: (u) => [...props.filter((p) => p.owner_id === u.id).map((p) => `${propName(ctx, p.id)} (propriétaire)`),
        ...ps.filter((s) => s.user_id === u.id).map((s) => `${propName(ctx, s.property_id)} (${DUTY[s.duty]})`)].join(', ') || '—' },
      { k: 'c', label: 'Créé', get: (u) => stamp(u.created_at), sort: (u) => u.created_at ?? '' },
      { k: 'a', label: '', get: (u) => {
        const role = select('role', 'staff', [['staff', ROLE.staff], ['owner', ROLE.owner], ['admin', ROLE.admin]]);
        return h('div', { class: 'row' }, role,
          h('button', { class: 'b small', onclick: async (e: Event) => {
            if (role.value === 'admin' && !(await confirmTyped({ title: `Nommer ${u.display_name} administrateur`, body: 'Accès complet, comptes compris.', word: 'ADMIN', action: 'Attribuer', danger: true }))) return;
            if (await act(e.target as HTMLButtonElement, () => ctx.store.rpc('grant_role', { p_user: u.id, p_role: role.value }), 'Rôle attribué.')) draw();
          } }, 'Ajouter'),
          h('button', { class: 'b small danger', onclick: async (e: Event) => {
            if (!(await confirmTyped({ title: `Retirer le rôle ${ROLE[role.value]}`, body: `${u.display_name} perd immédiatement les accès liés à ce rôle.`, word: 'RETIRER', action: 'Retirer', danger: true }))) return;
            if (await act(e.target as HTMLButtonElement, () => ctx.store.rpc('revoke_role', { p_user: u.id, p_role: role.value }), 'Rôle retiré.')) draw();
          } }, 'Retirer'));
      } },
    ], { empty: 'Aucun compte.' }));

    // Logements confiés au personnel
    const sf = h('form', { class: 'row wrap end' },
      field('Personne', select('user_id', '', [['', '—'], ...users.filter((u) => u.roles.some((r: Row) => r.role === 'staff')).map((u) => [u.id, u.display_name || u.id.slice(0, 8)] as [string, string])])),
      field('Logement', select('property_id', ctx.props[0]?.id ?? '', ctx.props.map((p) => [p.id, p.name_fr]))),
      field('Mission', select('duty', 'all', Object.entries(DUTY))),
      h('button', { type: 'submit', class: 'b' }, 'Confier'));
    sf.addEventListener('submit', async (e) => {
      e.preventDefault();
      const v = values(sf);
      if (!v.user_id) return;
      if (await act(sf.querySelector('button'), () => ctx.store.insert('property_staff', v), 'Logement confié.')) draw();
    });
    put(staff, h('h2', {}, 'Personnel par logement'), sf, table(ps, [
      { k: 'u', label: 'Personne', get: (s) => name(s.user_id) },
      { k: 'p', label: 'Logement', get: (s) => propName(ctx, s.property_id) },
      { k: 'd', label: 'Mission', get: (s) => DUTY[s.duty] },
      { k: 'x', label: '', get: (s) => h('button', { class: 'b small danger', onclick: async (e: Event) => {
        if (await act(e.target as HTMLButtonElement, () => ctx.store.remove('property_staff', { property_id: s.property_id, user_id: s.user_id }), 'Accès retiré.')) draw();
      } }, 'Retirer') },
    ], { empty: 'Aucun logement confié au personnel.' }));
  }
  await draw();
};
export default view;
