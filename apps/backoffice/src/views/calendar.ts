// Calendrier : une ligne par logement, une case par nuit. Cliquer deux nuits libres crée un blocage.
// Le personnel ne voit que les séjours confirmés de ses logements (RPC staff_schedule, sans montants).
import type { Row } from '../store.ts';
import { area, day, dayShort, field, h, modal, put, SOURCE, STATUS, toast, today } from '../ui.ts';
import { openBooking } from './bookings.ts';
import { newRef, propName, type View } from './types.ts';

const DAYS = 42;
const iso = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (s: string, n: number) => { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
const diff = (a: string, b: string) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5);
const monday = (s: string) => { const d = new Date(s + 'T12:00:00Z'); return addDays(s, -((d.getUTCDay() + 6) % 7)); };

const view: View = async (el, ctx) => {
  let from = monday(today());
  let pick = null as { property: string; start: string } | null;
  const grid = h('div', { class: 'cal-wrap' });
  const side = h('div', { class: 'cal-side' });
  const title = h('strong', {});
  put(el,
    h('div', { class: 'head' }, h('h1', {}, 'Calendrier'),
      h('div', { class: 'row' },
        h('button', { class: 'b', onclick: () => { from = addDays(from, -28); draw(); } , 'aria-label': 'Quatre semaines plus tôt' }, '← 4 sem.'),
        h('button', { class: 'b', onclick: () => { from = monday(today()); draw(); } }, 'Aujourd’hui'),
        h('button', { class: 'b', onclick: () => { from = addDays(from, 28); draw(); } , 'aria-label': 'Quatre semaines plus tard' }, '4 sem. →'), title)),
    ctx.canManage && h('p', { class: 'muted small' }, 'Pour bloquer des dates : cliquez la première nuit libre, puis la dernière.'),
    grid, side);

  async function fetch(): Promise<Row[]> {
    const to = addDays(from, DAYS);
    if (!ctx.canManage) return ctx.store.rpc<Row[]>('staff_schedule', { p_from: from, p_to: to });
    return ctx.store.list('bookings', { gte: ['check_out', from], lte: ['check_in', to], in: ['status', ['pending', 'confirmed', 'conflict']], limit: 2000 });
  }

  async function draw() {
    const rows = await fetch();
    const to = addDays(from, DAYS - 1);
    title.textContent = `${dayShort(from)} → ${dayShort(to)}`;
    const t = today();
    const days = Array.from({ length: DAYS }, (_, i) => addDays(from, i));
    const cls = (d: string) => {
      const wd = new Date(d + 'T12:00:00Z').getUTCDay();
      return ['c', wd === 0 || wd === 6 ? 'we' : '', d === t ? 'now' : '', d < t ? 'past' : '', d.endsWith('-01') ? 'm1' : ''].join(' ');
    };
    const head = h('div', { class: 'cal-row cal-head' },
      h('div', { class: 'cal-label' }),
      days.map((d) => h('div', { class: cls(d), title: day(d) },
        d.endsWith('-01') || d === from ? h('span', { class: 'mo' }, new Date(d + 'T12:00:00Z').toLocaleDateString('fr-FR', { month: 'short', timeZone: 'UTC' })) : null,
        h('span', { class: 'wd' }, new Date(d + 'T12:00:00Z').toLocaleDateString('fr-FR', { weekday: 'narrow', timeZone: 'UTC' })),
        h('span', { class: 'dn' }, String(Number(d.slice(8)))))));

    const picked = pick;
    const lines = ctx.props.map((p) => {
      const mine = rows.filter((b) => b.property_id === p.id);
      const busy = new Set<string>();
      for (const b of mine) for (let d = b.check_in; d < b.check_out; d = addDays(d, 1)) busy.add(d);
      const cells = days.map((d, i) => {
        const free = !busy.has(d) && d >= t;
        const sel = !!picked && picked.property === p.id && picked.start === d;
        return h('button', {
          class: `${cls(d)} cell${sel ? ' sel' : ''}`, style: `grid-column:${i + 2}`, disabled: !ctx.canManage || !free,
          'aria-label': `${p.name_fr}, nuit du ${day(d)}${free ? ', libre' : ''}`,
          onclick: () => choose(p.id, d, busy),
        });
      });
      const bars = mine.map((b) => {
        const a = Math.max(0, diff(from, b.check_in)), z = Math.min(DAYS, diff(from, b.check_out));
        if (z <= 0 || a >= DAYS) return null;
        const who = b.kind === 'block' ? (b.note || 'Bloqué') : b.kind === 'import' ? SOURCE[b.source] : (b.guest_name ?? b.first_name ?? SOURCE[b.source]);
        return h('button', {
          class: `bar src-${b.kind === 'block' ? 'block' : b.source} st-${b.status}${b.check_in < from ? ' cut-l' : ''}${b.check_out > addDays(from, DAYS) ? ' cut-r' : ''}`,
          style: `grid-column:${a + 2} / ${z + 2}`,
          title: `${who} · ${day(b.check_in)} → ${day(b.check_out)} · ${STATUS[b.status] ?? b.status}`,
          onclick: () => (ctx.canManage ? openBooking(ctx, b, draw) : toast(`${who} · ${day(b.check_in)} → ${day(b.check_out)} · ${b.adults ?? '?'} ad. ${b.children ?? 0} enf.`)),
        }, who);
      });
      return h('div', { class: 'cal-row' }, h('div', { class: 'cal-label' }, p.name_fr), cells, bars);
    });
    put(grid, h('div', { class: 'cal', style: `--days:${DAYS}` }, head, lines));
    drawSide(rows);
  }

  function choose(property: string, d: string, busy: Set<string>) {
    if (!pick || pick.property !== property || d < pick.start) { pick = { property, start: d }; draw(); return; }
    const start = pick.start;
    for (let x = start; x <= d; x = addDays(x, 1)) if (busy.has(x)) { toast('Une nuit de cette période est déjà prise.', true); pick = null; draw(); return; }
    pick = null;
    const note = area('note', '', { maxlength: 200, rows: 2, placeholder: 'Ex. : travaux, séjour personnel' });
    const n = diff(start, d) + 1;
    const dlg = modal('Bloquer des dates',
      h('p', {}, `${propName(ctx, property)} : ${n} nuit${n > 1 ? 's' : ''}, du ${day(start)} au ${day(addDays(d, 1))} (départ).`),
      h('p', { class: 'muted small' }, 'Les dates deviennent indisponibles sur la vitrine et dans les calendriers exportés vers Airbnb et Booking.'),
      field('Note interne (facultatif)', note),
      h('div', { class: 'row' }, h('button', { class: 'b primary', onclick: async (e: Event) => {
        const btn = e.target as HTMLButtonElement; btn.disabled = true;
        try {
          await ctx.store.insert('bookings', { property_id: property, check_in: start, check_out: addDays(d, 1), kind: 'block', source: 'manual', status: 'confirmed', note: note.value.trim() || null, ref: newRef() });
          toast('Dates bloquées.'); dlg.close(); draw();
        } catch (err) { toast((err as Error).message, true); btn.disabled = false; }
      } }, 'Bloquer')));
    dlg.addEventListener('close', () => draw(), { once: true });
  }

  /** Arrivées et départs des 7 prochains jours : ce dont on a besoin le matin. */
  function drawSide(rows: Row[]) {
    const t = today(), end = addDays(t, 7);
    const ev = rows.filter((b) => b.kind !== 'block' && b.status !== 'cancelled').flatMap((b) => [
      b.check_in >= t && b.check_in <= end ? { d: b.check_in, k: 'Arrivée', b } : null,
      b.check_out >= t && b.check_out <= end ? { d: b.check_out, k: 'Départ', b } : null,
    ]).filter(Boolean).sort((x, y) => x!.d.localeCompare(y!.d)) as { d: string; k: string; b: Row }[];
    put(side, h('h2', {}, 'Sept prochains jours'),
      ev.length ? h('ul', { class: 'events' }, ev.map((e) => h('li', {},
        h('span', { class: 'mono' }, dayShort(e.d)), ' ', h('strong', {}, e.k), ' · ', propName(ctx, e.b.property_id), ' · ',
        e.b.guest_name ?? e.b.first_name ?? SOURCE[e.b.source],
        e.b.adults != null && e.b.kind !== 'import' ? ` · ${e.b.adults} ad.${e.b.children ? ` ${e.b.children} enf.` : ''}` : '',
        e.b.status === 'pending' ? h('span', { class: 'tag pending' }, 'en attente') : null)))
      : h('p', { class: 'empty' }, 'Aucune arrivée ni aucun départ.'));
  }

  await draw();
};
export default view;
