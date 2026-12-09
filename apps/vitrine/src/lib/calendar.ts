// Calendrier des disponibilités : nuits occupées lues sur le serveur (dates seules).
// En mode sélection, il rend une arrivée et un départ ; aucune nuit occupée ne peut être enjambée.
import { addDays, overlaps, parisNow } from '@core/dates.ts';
import { api } from './api.ts';
import { h } from './dom.ts';
import { lang, monthName, t } from './i18n.ts';

type Range = { check_in: string; check_out: string };
const DOW = { fr: ['L', 'M', 'M', 'J', 'V', 'S', 'D'], en: ['M', 'T', 'W', 'T', 'F', 'S', 'S'] }[lang];
const iso = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);

export function calendar(propertyId: string, o: { months?: number; select?: (r: Range | null) => void } = {}) {
  const months = o.months ?? 2;
  const today = parisNow().date;
  let y = Number(today.slice(0, 4)), m = Number(today.slice(5, 7)) - 1;
  let busy: Range[] = [];
  let a: string | null = null, b: string | null = null;
  const root = h('div', { class: 'cal' });

  const isBusyNight = (d: string) => busy.some((r) => d >= r.check_in && d < r.check_out);
  const load = async () => {
    const from = iso(y, m, 1), to = iso(y, m + months, 1);
    try { busy = await api.unavailable(propertyId, from, addDays(to, 1)); } catch { busy = []; }
    render();
  };

  const pick = (d: string) => {
    if (!a || (a && b) || d <= a) { a = d; b = null; }
    else if (busy.some((r) => overlaps(a!, d, r.check_in, r.check_out))) { a = d; b = null; }
    else b = d;
    o.select?.(a && b ? { check_in: a, check_out: b } : null);
    render();
  };

  function render() {
    const head = h('div', { class: 'cal-head' },
      h('button', { type: 'button', 'aria-label': t.prev, onclick: () => { if (iso(y, m, 1) > today.slice(0, 8) + '01') { m--; load(); } } }, '←'),
      h('button', { type: 'button', 'aria-label': t.next, onclick: () => { m++; load(); } }, '→'));
    const blocks = [];
    for (let k = 0; k < months; k++) {
      const first = new Date(Date.UTC(y, m + k, 1)), yy = first.getUTCFullYear(), mm = first.getUTCMonth();
      const n = new Date(Date.UTC(yy, mm + 1, 0)).getUTCDate(), lead = (first.getUTCDay() + 6) % 7;
      const cells: (HTMLElement | null)[] = DOW.map((d) => h('span', { class: 'dow', 'aria-hidden': 'true' }, d));
      for (let i = 0; i < lead; i++) cells.push(h('span', { 'aria-hidden': 'true' }));
      for (let d = 1; d <= n; d++) {
        const ds = iso(yy, mm, d), past = ds < today, full = isBusyNight(ds);
        const cls = [past && 'past', full && 'busy', (ds === a || ds === b) && 'sel', a && b && ds > a && ds < b && 'range'].filter(Boolean).join(' ');
        const label = `${d} ${monthName(yy, mm)}${full ? ' — ' + t.busy : ''}`;
        cells.push(o.select && !past && (!full || (a && !b && ds > a))
          ? h('button', { type: 'button', class: cls, 'aria-label': label, 'aria-pressed': ds === a || ds === b ? 'true' : 'false', onclick: () => pick(ds) }, d)
          : h('span', { class: cls, 'aria-label': label }, d));
      }
      blocks.push(h('div', { class: 'month' }, h('h4', {}, monthName(yy, mm)), h('div', { class: 'days' }, cells)));
    }
    root.replaceChildren(head, ...blocks, h('p', { class: 'cal-legend' }, h('span', {}, '12 — ', t.free), h('span', {}, h('s', {}, '12'), ' — ', t.busy)));
  }

  render();
  load();
  return { el: root, reset() { a = b = null; render(); }, reload: load, set(r: Range) { a = r.check_in; b = r.check_out; render(); } };
}
