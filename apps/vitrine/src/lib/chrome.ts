// Éléments communs à toutes les pages : textes traduits, titres composés, bascule de langue, bandeau de démo.
import { DEMO } from './api.ts';
import { $$, demoBanner } from './dom.ts';
import { lang, setLang, t } from './i18n.ts';

const SMALL = /^(la|le|les|l[’']|de|du|des|d[’']|à|au|aux|en|et|sur|sous|pour|the|of|in|at|and|a|to|by|on|your)$/i;

/**
 * Titre composé : les petits mots en italique minuscule, les autres en capitales droites
 * (« La villa » → « La » italique + « VILLA »). Construit sans innerHTML.
 */
export function fancyTitle(el: HTMLElement, text: string) {
  el.replaceChildren();
  const words = text.trim().split(/\s+/);
  words.forEach((w, i) => {
    if (i) el.append(' ');
    const m = w.match(/^([LlDd][’'])(.+)$/);          // l’appartement → l’ + APPARTEMENT
    if (m) { const it = document.createElement('i'); it.textContent = m[1]; const c = document.createElement('span'); c.className = 'cap'; c.textContent = m[2]; el.append(it, c); return; }
    const s = document.createElement(SMALL.test(w) ? 'i' : 'span');
    if (s.tagName === 'SPAN') s.className = 'cap';
    s.textContent = w;
    el.append(s);
  });
}

export function chrome() {
  for (const el of $$('[data-t]')) {
    const v = (t as Record<string, unknown>)[el.dataset.t!];
    if (typeof v === 'string') el.textContent = v;
  }
  for (const el of $$('.title .l')) fancyTitle(el, el.textContent ?? '');
  for (const b of $$('[data-lang]')) {
    b.textContent = t.lang_short;
    b.setAttribute('aria-label', t.lang_switch);
    b.setAttribute('lang', t.lang_code);
    b.addEventListener('click', () => setLang(lang === 'fr' ? 'en' : 'fr'));
  }
  demoBanner(DEMO, t.demo);
}
