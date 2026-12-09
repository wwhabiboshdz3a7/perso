// Deux langues. Choix gardé localement ; ?lang=en l'impose (liens des e-mails anglais).
export type Lang = 'fr' | 'en';

const q = new URLSearchParams(location.search).get('lang') ?? (location.pathname.includes('/en/') ? 'en' : null);
if (q === 'fr' || q === 'en') localStorage.setItem('lang', q);
export const lang: Lang = (localStorage.getItem('lang') as Lang) || (navigator.language.startsWith('fr') ? 'fr' : 'en');
document.documentElement.lang = lang;

export function setLang(l: Lang) {
  localStorage.setItem('lang', l);
  const u = new URL(location.href); u.searchParams.delete('lang');
  location.replace(u);
}

const dict = {
  fr: {
    demo: 'Démo — aucune base reliée : aucune réservation réelle, aucun paiement. Les données restent dans ce navigateur.',
    loading: 'Chargement',
    skip: 'Aller au contenu',
    place: 'La Duranne, Aix-en-Provence',
    synth: 'Image de synthèse',
    open_t1: 'À son',
    open_t2: 'heure.',
    open_line: 'Deux maisons à la Duranne, chacune à découvrir à son heure.',
    villa_line: 'Des volumes blancs, des baies noires, l’ombre nette de midi.',
    pool_line: 'Le bassin, quand le jour se retire.',
    apt_line: 'Une fin d’après-midi, à l’abri.',
    lieu_t: 'Le lieu',
    lieu_line: 'Cyprès, cèdre, pool house : le jardin du jour au soir.',
    book_t: 'Réserver',
    from: 'à partir de',
    per_night: 'la nuit',
    see: 'Voir',
    dates: 'Disponibilités',
    lang_switch: 'English',
    lang_code: 'en',
    legal: 'Mentions légales',
    privacy: 'Confidentialité',
    terms: 'Conditions de location',
    menu_home: 'Accueil',
    scroll: 'Faire défiler',
    busy: 'occupé',
    free: 'libre',
    prev: 'Mois précédent',
    next: 'Mois suivant',
    nights: (n: number) => `${n} nuit${n > 1 ? 's' : ''}`,
  },
  en: {
    demo: 'Demo — no database connected: no real booking, no payment. Data stays in this browser.',
    loading: 'Loading',
    skip: 'Skip to content',
    place: 'La Duranne, Aix-en-Provence',
    synth: 'Computer-generated image',
    open_t1: 'In its',
    open_t2: 'own time.',
    open_line: 'Two houses in La Duranne, each to be found at its own hour.',
    villa_line: 'White volumes, black glass, the sharp shadow of noon.',
    pool_line: 'The pool, as the day withdraws.',
    apt_line: 'A late afternoon, sheltered.',
    lieu_t: 'The place',
    lieu_line: 'Cypress, cedar, pool house: the garden from day to dusk.',
    book_t: 'Book',
    from: 'from',
    per_night: 'per night',
    see: 'See',
    dates: 'Availability',
    lang_switch: 'Français',
    lang_code: 'fr',
    legal: 'Legal notice',
    privacy: 'Privacy',
    terms: 'Rental terms',
    menu_home: 'Home',
    scroll: 'Scroll',
    busy: 'booked',
    free: 'free',
    prev: 'Previous month',
    next: 'Next month',
    nights: (n: number) => `${n} night${n > 1 ? 's' : ''}`,
  },
};
export const t = dict[lang];

export const name = (p: { name_fr: string; name_en: string }) => (lang === 'en' && p.name_en) || p.name_fr;
export const field = (p: Record<string, unknown>, k: string) => String((lang === 'en' && p[`${k}_en`]) || p[`${k}_fr`] || '');

const nf = new Intl.NumberFormat(lang === 'en' ? 'en-GB' : 'fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const nf2 = new Intl.NumberFormat(lang === 'en' ? 'en-GB' : 'fr-FR', { style: 'currency', currency: 'EUR' });
export const eur = (n: number) => (Number.isInteger(n) ? nf : nf2).format(n);
export const longDate = (d: string) => new Date(d + 'T12:00:00Z').toLocaleDateString(lang === 'en' ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
export const monthName = (y: number, m: number) => new Date(Date.UTC(y, m, 15)).toLocaleDateString(lang === 'en' ? 'en-GB' : 'fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' });

/** Texte court dans les deux langues, pour les pages intérieures. */
export const L = (fr: string, en: string) => (lang === 'en' ? en : fr);
