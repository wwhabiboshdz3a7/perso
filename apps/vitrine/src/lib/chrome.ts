// Éléments communs à toutes les pages : textes traduits, bascule de langue, bandeau de démo.
import { DEMO } from './api.ts';
import { $$, demoBanner } from './dom.ts';
import { lang, setLang, t } from './i18n.ts';

export function chrome() {
  for (const el of $$('[data-t]')) {
    const v = (t as Record<string, unknown>)[el.dataset.t!];
    if (typeof v === 'string') el.textContent = v;
  }
  for (const b of $$('[data-lang]')) {
    b.textContent = t.lang_switch;
    b.setAttribute('lang', t.lang_code);
    b.addEventListener('click', () => setLang(lang === 'fr' ? 'en' : 'fr'));
  }
  demoBanner(DEMO, t.demo);
}
