// Ménage (une tâche par départ, créée par la base) et maintenance (tickets).
// Le personnel n'y voit que ses logements ; il ne voit ni montants ni coordonnées des voyageurs.
import type { Row } from '../store.ts';
import { act, area, day, field, h, put, select, stamp, table, tag, today, txt, values } from '../ui.ts';
import { propName, type View } from './types.ts';

const PRIO: Record<string, [string, string]> = { low: ['Basse', 'expired'], normal: ['Normale', ''], urgent: ['Urgente', 'cancelled'] };
const MST: Record<string, [string, string]> = { open: ['Ouvert', 'pending'], in_progress: ['En cours', 'pending'], done: ['Terminé', 'confirmed'] };

const view: View = async (el, ctx) => {
  const clean = h('section');
  const maint = h('section');
  put(el, h('div', { class: 'head' }, h('h1', {}, 'Ménage et maintenance')), clean, maint);

  async function drawClean() {
    const t = today();
    const lim = new Date(Date.parse(t) + 30 * 864e5).toISOString().slice(0, 10);
    const rows = (await ctx.store.list('cleaning_tasks', { lte: ['due_date', lim], order: ['due_date', true], limit: 500 }))
      .filter((c) => c.status === 'todo' || c.due_date >= t);
    put(clean, h('h2', {}, 'Ménage — 30 prochains jours'),
      h('p', { class: 'muted small' }, 'Une tâche est créée à chaque départ confirmé ; elle disparaît si le séjour est annulé.'),
      table(rows, [
        { k: 'd', label: 'Jour', get: (c) => [day(c.due_date), c.due_date < t && c.status === 'todo' ? h('span', { class: 'tag cancelled' }, 'en retard') : ''], sort: (c) => c.due_date },
        { k: 'p', label: 'Logement', get: (c) => propName(ctx, c.property_id) },
        { k: 'n', label: 'Note', get: (c) => {
          const n = txt('note', c.note, { maxlength: 500, 'aria-label': 'Note', class: 'inline-edit' });
          n.onchange = () => act(null, () => ctx.store.update('cleaning_tasks', { id: c.id }, { note: n.value.trim() || null }), 'Note enregistrée.');
          return n;
        } },
        { k: 's', label: 'État', get: (c) => (c.status === 'done' ? [tag('Fait', 'confirmed'), ' ', h('small', {}, stamp(c.done_at))] : tag('À faire', 'pending')), sort: (c) => c.status },
        { k: 'a', label: '', get: (c) => h('button', { class: 'b small', onclick: async (e: Event) => {
          const done = c.status !== 'done';
          if (await act(e.target as HTMLButtonElement, () => ctx.store.update('cleaning_tasks', { id: c.id }, { status: done ? 'done' : 'todo', done_at: done ? new Date().toISOString() : null }))) drawClean();
        } }, c.status === 'done' ? 'Rouvrir' : 'Marquer fait') },
      ], { empty: 'Aucun ménage prévu dans les 30 prochains jours.' }));
  }

  async function drawMaint() {
    const rows = await ctx.store.list('maintenance_tickets', { order: ['created_at', false], limit: 500 });
    const open = rows.filter((r) => r.status !== 'done');
    const closed = rows.filter((r) => r.status === 'done').slice(0, 20);
    const f = h('form', { class: 'row wrap end' },
      field('Logement', select('property_id', ctx.props[0]?.id ?? '', ctx.props.map((p) => [p.id, p.name_fr]))),
      field('Problème', txt('title', '', { required: true, minlength: 2, maxlength: 120, placeholder: 'Ex. : fuite sous l’évier' })),
      field('Priorité', select('priority', 'normal', Object.entries(PRIO).map(([k, [l]]) => [k, l]))),
      field('Détail', area('detail', '', { rows: 1, maxlength: 2000 })),
      h('button', { type: 'submit', class: 'b' }, 'Ouvrir un ticket'));
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const v = values(f);
      if (await act(f.querySelector('button'), () => ctx.store.insert('maintenance_tickets', { ...v, detail: v.detail || null }), 'Ticket ouvert.')) drawMaint();
    });
    const cols = [
      { k: 'c', label: 'Ouvert le', get: (r: Row) => stamp(r.created_at), sort: (r: Row) => r.created_at },
      { k: 'p', label: 'Logement', get: (r: Row) => propName(ctx, r.property_id) },      
      { k: 't', label: 'Problème', get: (r: Row) => [h('strong', {}, r.title), r.detail ? h('div', { class: 'small muted pre' }, r.detail) : null] },
      { k: 'pr', label: 'Priorité', get: (r: Row) => tag(...PRIO[r.priority]), sort: (r: Row) => ['urgent', 'normal', 'low'].indexOf(r.priority) },
      { k: 's', label: 'État', get: (r: Row) => {
        const s = select('status', r.status, Object.entries(MST).map(([k, [l]]) => [k, l]));
        s.onchange = async () => { if (await act(null, () => ctx.store.update('maintenance_tickets', { id: r.id }, { status: s.value, closed_at: s.value === 'done' ? new Date().toISOString() : null }), 'État mis à jour.')) drawMaint(); };
        return s;
      } },
      ...(ctx.canManage ? [{ k: 'x', label: '', get: (r: Row) => h('button', { class: 'b small danger', onclick: async (e: Event) => {
        if (await act(e.target as HTMLButtonElement, () => ctx.store.remove('maintenance_tickets', { id: r.id }), 'Ticket supprimé.')) drawMaint();
      } }, 'Supprimer') }] : []),
    ];
    put(maint, h('h2', {}, 'Maintenance'), f,
      table(open, cols, { empty: 'Aucun ticket ouvert.' }),
      closed.length > 0 && h('details', {}, h('summary', {}, `Terminés récemment (${closed.length})`), table(closed, cols)));
  }

  await Promise.all([drawClean(), drawMaint()]);
};
export default view;
