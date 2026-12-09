// Construction du DOM sans innerHTML : toute donnée est insérée comme texte.
type Attrs = Record<string, string | number | boolean | null | undefined | EventListener>;
type Child = Node | string | number | null | undefined | false | Child[];

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v as EventListener);
    else if (k === 'class') el.className = String(v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  append(el, children);
  return el;
}

function append(el: Node, children: Child[]) {
  for (const c of children) {
    if (c == null || c === false) continue;
    if (Array.isArray(c)) append(el, c);
    else el.appendChild(typeof c === 'object' ? c : document.createTextNode(String(c)));
  }
}

/** Remplace le contenu d'un élément (les valeurs vides sont ignorées). */
export function put(el: Element, ...children: Child[]) {
  el.replaceChildren();
  append(el, children);
}

export const $ = <T extends Element = HTMLElement>(s: string, root: ParentNode = document) => root.querySelector(s) as T;
export const $$ = <T extends Element = HTMLElement>(s: string, root: ParentNode = document) => [...root.querySelectorAll(s)] as T[];

/** Adresse de la racine du site (avec « / » final), quel que soit le dossier de la page. */
export function siteRoot(): string {
  const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  return icon ? icon.href.replace(/[^/]*$/, '') : location.origin + '/';
}

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Bandeau de la démo : visible sur chaque page tant qu'aucune base n'est reliée. */
export function demoBanner(on: boolean, text: string) {
  if (!on) return;
  const cut = text.indexOf('. ');
  const head = cut > 0 ? text.slice(0, cut) : text, rest = cut > 0 ? text.slice(cut + 2) : '';
  const flag = h('button', { type: 'button', class: 'demo-flag', 'aria-expanded': 'false', onclick: () => flag.setAttribute('aria-expanded', String(flag.getAttribute('aria-expanded') !== 'true')) },
    h('strong', {}, head + (rest ? '.' : '')), rest && h('span', { class: 'rest' }, ' ', rest));
  document.body.appendChild(flag);
}
