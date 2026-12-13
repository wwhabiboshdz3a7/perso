// Briques d'interface du back-office : DOM sans innerHTML, tableaux denses, confirmations, messages.
type Attrs = Record<string, unknown>;
export type Child = Node | string | number | null | undefined | false | Child[];

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v as EventListener);
    else if (k === 'class') el.className = String(v);
    // Par le CSSOM : la CSP (style-src 'self') ignore les attributs style, pas les styles posés par script.
    else if (k === 'style') (el as HTMLElement).style.cssText = String(v);
    else if (k === 'value' && 'value' in el) (el as HTMLInputElement).value = String(v);
    else if (k === 'checked' && 'checked' in el) (el as HTMLInputElement).checked = !!v;
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  add(el, children);
  return el;
}
function add(el: Node, c: Child[]) {
  for (const x of c) {
    if (x == null || x === false) continue;
    if (Array.isArray(x)) add(el, x); else el.appendChild(typeof x === 'object' ? x : document.createTextNode(String(x)));
  }
}
export function put(el: Element, ...c: Child[]) { el.replaceChildren(); add(el, c); }
export const $ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector(s) as T;

// ---------------------------------------------------------------- formats
const nf = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
export const eur = (n: unknown) => (n == null || n === '' ? '—' : nf.format(Number(n)));
export const day = (d: string | null | undefined) => (d ? new Date(d.slice(0, 10) + 'T12:00:00Z').toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: '2-digit', timeZone: 'UTC' }) : '—');
export const dayShort = (d: string) => new Date(d + 'T12:00:00Z').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' });
export const stamp = (t: string | null | undefined) => (t ? new Date(t).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Paris' }) : '—');
export const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' });

export const STATUS: Record<string, string> = { pending: 'En attente', confirmed: 'Confirmée', cancelled: 'Annulée', expired: 'Expirée', conflict: 'Conflit' };
export const SOURCE: Record<string, string> = { direct: 'Direct', airbnb: 'Airbnb', booking: 'Booking', other: 'Autre', manual: 'Manuel' };
export const KIND: Record<string, string> = { payment: 'Paiement', request: 'Demande', block: 'Blocage', import: 'Import' };

// ---------------------------------------------------------------- tableau
export type Col<T> = { k: string; label: string; get: (r: T) => Child; num?: boolean; sort?: (r: T) => string | number };
export function table<T>(rows: T[], cols: Col<T>[], o: { empty?: string; onRow?: (r: T) => void; caption?: string } = {}) {
  if (!rows.length) return h('p', { class: 'empty' }, o.empty ?? 'Rien pour l’instant.');
  let sortK: string | null = null, asc = true;
  const body = h('tbody');
  const draw = () => {
    const c = cols.find((x) => x.k === sortK);
    const list = c?.sort ? [...rows].sort((a, b) => { const x = c.sort!(a), y = c.sort!(b); return (x > y ? 1 : x < y ? -1 : 0) * (asc ? 1 : -1); }) : rows;
    put(body, list.map((r) => {
      const tr = h('tr', o.onRow ? { tabindex: 0, class: 'click', onclick: () => o.onRow!(r), onkeydown: (e: KeyboardEvent) => e.key === 'Enter' && o.onRow!(r) } : {}, cols.map((c) => h('td', { class: c.num ? 'num' : '' }, c.get(r))));
      return tr;
    }));
  };
  const head = h('tr', {}, cols.map((c) => h('th', { scope: 'col', class: c.num ? 'num' : '' },
    c.sort ? h('button', { type: 'button', class: 'th', onclick: () => { asc = sortK === c.k ? !asc : true; sortK = c.k; draw(); } }, c.label) : c.label)));
  draw();
  return h('div', { class: 'tbl' }, h('table', {}, o.caption && h('caption', { class: 'visually-hidden' }, o.caption), h('thead', {}, head), body));
}

export const tag = (text: string, tone = '') => h('span', { class: `tag ${tone}` }, text);
export const statusTag = (s: string) => tag(STATUS[s] ?? s, s);

// ---------------------------------------------------------------- dialogues
/** Confirmation d'une action sensible : il faut retaper un mot (souvent la référence). */
export function confirmTyped(o: { title: string; body: Child; word: string; action: string; danger?: boolean; extra?: HTMLElement }): Promise<boolean> {
  return new Promise((resolve) => {
    const input = h('input', { autocomplete: 'off', spellcheck: 'false', 'aria-label': `Tapez ${o.word} pour confirmer` }) as HTMLInputElement;
    const ok = h('button', { type: 'submit', class: `b ${o.danger ? 'danger' : 'primary'}`, disabled: true }, o.action) as HTMLButtonElement;
    input.addEventListener('input', () => { ok.disabled = input.value.trim() !== o.word; });
    const d = h('dialog', { class: 'dlg' },
      h('form', { method: 'dialog' },
        h('h2', {}, o.title), h('div', { class: 'dlg-body' }, o.body), o.extra ?? null,
        h('label', { class: 'f' }, h('span', {}, 'Pour confirmer, tapez ', h('code', {}, o.word)), input),
        h('div', { class: 'row end' }, h('button', { type: 'button', class: 'b', onclick: () => d.close('no') }, 'Annuler'), ok)));
    d.addEventListener('close', () => { resolve(d.returnValue !== 'no' && input.value.trim() === o.word); d.remove(); });
    document.body.append(d);
    d.showModal(); input.focus();
  });
}

export function modal(title: string, ...content: Child[]) {
  const d = h('dialog', { class: 'dlg wide' },
    h('div', { class: 'row between' }, h('h2', {}, title), h('button', { type: 'button', class: 'b', onclick: () => d.close() }, 'Fermer')),
    h('div', { class: 'dlg-body' }, content));
  d.addEventListener('close', () => d.remove());
  document.body.append(d); d.showModal();
  return d;
}

let toastBox: HTMLElement | null = null;
export function toast(msg: string, bad = false) {
  toastBox ??= document.body.appendChild(h('div', { class: 'toasts', role: 'status', 'aria-live': 'polite' }));
  const t = h('p', { class: bad ? 'toast bad' : 'toast' }, msg);
  toastBox.append(t);
  setTimeout(() => t.remove(), bad ? 7000 : 3500);
}

/** Exécute une action, affiche l'erreur lisible, rend le bouton inactif pendant l'appel (pas de double envoi). */
export async function act<T>(btn: HTMLButtonElement | null, fn: () => Promise<T>, ok?: string): Promise<T | undefined> {
  if (btn?.disabled) return;
  if (btn) btn.disabled = true;
  // Une action réussie efface les erreurs encore affichées (ex. « Identifiants incorrects » après une bonne connexion).
  try { const r = await fn(); toastBox?.querySelectorAll('.toast.bad').forEach((t) => t.remove()); if (ok) toast(ok); return r; }
  catch (e) { toast((e as Error).message || 'Erreur.', true); }
  finally { if (btn) btn.disabled = false; }
}

export function field(label: string, input: HTMLElement, hint?: string) {
  return h('label', { class: 'f' }, h('span', {}, label), input, hint && h('small', {}, hint));
}
export const num = (name: string, value: unknown, o: Attrs = {}) => h('input', { type: 'number', name, value: value ?? '', inputmode: 'decimal', step: 'any', ...o }) as HTMLInputElement;
export const txt = (name: string, value: unknown, o: Attrs = {}) => h('input', { name, value: value ?? '', ...o }) as HTMLInputElement;
export const area = (name: string, value: unknown, o: Attrs = {}) => { const t = h('textarea', { name, ...o }); t.value = String(value ?? ''); return t; };
export function select(name: string, value: string, options: [string, string][]) {
  const s = h('select', { name }, options.map(([v, l]) => h('option', { value: v }, l))) as HTMLSelectElement;
  s.value = value; return s;
}
/** Valeurs d'un formulaire : nombres vides → null, cases à cocher → booléen. */
export function values(form: HTMLFormElement): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const el of Array.from(form.elements) as HTMLInputElement[]) {
    if (!el.name) continue;
    if (el.type === 'checkbox') out[el.name] = el.checked;
    else if (el.type === 'number') out[el.name] = el.value === '' ? null : Number(el.value);
    else out[el.name] = el.value.trim() === '' ? null : el.value.trim();
  }
  return out;
}
