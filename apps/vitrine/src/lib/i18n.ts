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
    stays: 'La villa',
    stays_t: 'Une maison à la Duranne',
    tour_alt: 'Visite en images de synthèse : le domaine au crépuscule, le jardin, la villa, le bassin, puis le séjour.',
    synth_tour: 'Image de synthèse · maquette d’intention',
    ch1_k: 'Le jardin',
    ch1_t: 'Les cèdres et les pins',
    ch1_line: 'De grands cèdres, des pins, des oliviers en pot sur la terrasse.',
    ch2_k: 'La villa',
    ch2_t: 'Des volumes blancs',
    ch2_line: 'Toits plats, grandes baies, terrasse en bois d’ipé.',
    ch3_k: 'Le bassin',
    ch3_t: 'Au pied de la terrasse',
    ch3_line: 'Trois bassins : la piscine, une pataugeoire pour les enfants et un jacuzzi.',
    ch4_k: 'Entrer',
    ch4_t: 'À l’intérieur',
    ch4_line: 'Aménagement imaginé pour la maquette. Les photos du logement le montreront tel qu’il est.',
    ch5_t: 'À vous de choisir les dates',
    ch5_cta: 'Voir les disponibilités',
    discover: 'Découvrir',
    guests: 'voyageurs',
    bedrooms: 'chambres',
    lang_short: 'EN',
    demo: 'Démo. Aucune base reliée : aucune réservation réelle, aucun paiement. Les données restent dans ce navigateur.',
    loading: 'Chargement',
    skip: 'Aller au contenu',
    place: 'La Duranne, Aix-en-Provence',
    synth: 'Image de synthèse',
    open_t1: 'À son',
    open_t2: 'heure.',
    open_line: 'Une villa à Aix-en-Provence, à réserver en direct.',
    villa_line: 'Deux suites, deux chambres, une pièce de vie ouverte sur deux terrasses.',
    pool_line: 'Le bassin, quand le jour se retire.',
    lieu_t: 'Le lieu',
    lieu_line: 'Le jardin, jusqu’à la nuit.',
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
    scroll: 'Défiler pour entrer',
    busy: 'occupé',
    free: 'libre',
    prev: 'Mois précédent',
    next: 'Mois suivant',
    nights: (n: number) => `${n} nuit${n > 1 ? 's' : ''}`,
  },
  en: {
    stays: 'The villa',
    stays_t: 'A house in La Duranne',
    tour_alt: 'Computer-generated tour: the estate at dusk, the garden, the villa, the pool, then the living room.',
    synth_tour: 'Computer-generated · design model',
    ch1_k: 'The garden',
    ch1_t: 'The cedars and the pines',
    ch1_line: 'Tall cedars, pines, potted olive trees on the terrace.',
    ch2_k: 'The villa',
    ch2_t: 'White volumes',
    ch2_line: 'Flat roofs, large windows, an ipe-wood terrace.',
    ch3_k: 'The pool',
    ch3_t: 'At the foot of the terrace',
    ch3_line: 'Three basins: the pool, a paddling pool for children and a hot tub.',
    ch4_k: 'Step inside',
    ch4_t: 'Inside',
    ch4_line: 'Furnishing imagined for the model. The photos of the house will show it as it is.',
    ch5_t: 'Your dates, your choice',
    ch5_cta: 'See availability',
    discover: 'Discover',
    guests: 'guests',
    bedrooms: 'bedrooms',
    lang_short: 'FR',
    demo: 'Demo. No database connected: no real booking, no payment. Data stays in this browser.',
    loading: 'Loading',
    skip: 'Skip to content',
    place: 'La Duranne, Aix-en-Provence',
    synth: 'Computer-generated image',
    open_t1: 'In its',
    open_t2: 'own time.',
    open_line: 'A villa in Aix-en-Provence, booked direct.',
    villa_line: 'Two suites, two bedrooms, a living room opening onto two terraces.',
    pool_line: 'The pool, as the day withdraws.',
    lieu_t: 'The place',
    lieu_line: 'The garden, into the night.',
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
    scroll: 'Scroll to step in',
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
