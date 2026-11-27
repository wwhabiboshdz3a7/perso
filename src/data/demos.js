// -----------------------------------------------------------------------------
// DÉMOS — le catalogue affiché dans le showroom et ouvert dans le bac à sable.
//
// Pour ajouter une démo : copier le modèle ci-dessous dans la liste DEMOS,
// puis lancer `npm run apercus` si l'aperçu vient du catalogue local
// (sinon, déposer une image .webp dans `public/apercus/`).
//
//   {
//     id: 'vtc-prestige',                  // identifiant unique, sert au lien direct #demo=vtc-prestige
//     nom: 'VTC Prestige',                 // nom affiché sur la carte
//     metier: 'Chauffeur privé',           // métier, en clair
//     secteur: 'Auto & mobilité',          // un des SECTEURS ci-dessous (ou un nouveau)
//     formule: 'premium',                  // 'premium' ou 'eco'
//     accroche: 'Votre chauffeur, réservé en trois gestes.',
//     aTester: 'Estimation du trajet et réservation en ligne',   // ce que le prospect peut essayer
//     chemin: 'premium/vtc/',              // chemin dans le catalogue de démos…
//     // url: 'https://vtc-prestige.example/',   // …ou adresse complète (prioritaire sur `chemin`)
//     apercu: 'apercus/vtc-prestige.webp', // vignette embarquée avec le site
//     video: 'premium/vtc/media/trajet.mp4',     // facultatif : boucle lue au survol de la carte
//     pile: ['HTML', 'CSS', 'JavaScript', 'Three.js'],
//     accent: '#c9a254',                   // couleur d'accent de la démo
//     // Facultatif. À ne renseigner qu'avec des scores réellement mesurés, et leur date.
//     // lighthouse: { performance: 98, accessibilite: 100, bonnesPratiques: 100, seo: 100, date: '2026-12-01' },
//     phare: false,                        // true : carte mise en avant dans la grille bento
//   },
// -----------------------------------------------------------------------------

export const FORMULES = {
  premium: {
    cle: 'premium',
    nom: 'Premium',
    resume: 'Un film piloté par le défilement, un module 3D que l’on manipule, un assistant qui répond.',
  },
  eco: {
    cle: 'eco',
    nom: 'Éco',
    resume: 'Un site vitrine net et rapide, avec la fonction métier qui fait gagner du temps.',
  },
};

// Scores Lighthouse. Le bac à sable n'affiche un score que s'il est renseigné
// dans la démo (champ `lighthouse`, avec sa date). Sinon la jauge montre cet
// objectif, libellé « objectif » : 90 est le seuil à partir duquel Lighthouse
// classe une note comme « bonne ».
export const OBJECTIF_LIGHTHOUSE = 90;
export const RUBRIQUES_LIGHTHOUSE = [
  { cle: 'performance', nom: 'Performance' },
  { cle: 'accessibilite', nom: 'Accessibilité' },
  { cle: 'bonnesPratiques', nom: 'Bonnes pratiques' },
  { cle: 'seo', nom: 'SEO' },
];

// Piles techniques réelles des deux familles de démos.
const PILE_PREMIUM = ['HTML', 'CSS', 'JavaScript', 'Three.js', 'Film WebP au défilement'];
const PILE_ECO = ['HTML', 'CSS', 'JavaScript'];

export const DEMOS = [
  // ---------------------------------------------------------------------------
  // PREMIUM — film au défilement, module 3D, assistant (8 démos)
  // ---------------------------------------------------------------------------
  {
    id: 'clinique-lumen',
    nom: 'Clinique Lumen',
    metier: 'Centre dentaire',
    secteur: 'Santé',
    formule: 'premium',
    accroche: 'Vos dents, en pleine lumière.',
    aTester: 'Un implant en 3D, pièce par pièce, et le film de l’empreinte au scanner',
    chemin: 'premium/dentiste/',
    apercu: 'apercus/clinique-lumen.webp',
    video: 'premium/dentiste/media/scanner.mp4',
    pile: PILE_PREMIUM,
    accent: '#17c3a2',
    jumelle: 'cabinet-dentaire-rangueil',
    phare: true,
  },
  {
    id: 'terrasses-du-canal',
    nom: 'Les Terrasses du Canal',
    metier: 'Immobilier neuf',
    secteur: 'Immobilier & conseil',
    formule: 'premium',
    accroche: 'Quarante-deux appartements au bord du canal du Midi.',
    aTester: 'La maquette 3D de l’immeuble, lot par lot, et le simulateur de financement',
    chemin: 'premium/immobilier/',
    apercu: 'apercus/terrasses-du-canal.webp',
    video: 'premium/immobilier/media/aerien.mp4',
    pile: PILE_PREMIUM,
    accent: '#c8553d',
    jumelle: 'garonne-immobilier',
    phare: true,
  },
  {
    id: 'cour-sainte-anne',
    nom: 'Cour Sainte-Anne',
    metier: 'Maison d’hôtes',
    secteur: 'Hébergement',
    formule: 'premium',
    accroche: 'Vous poussez la porte cochère : la ville reste dehors.',
    aTester: 'La maison en coupe 3D, chambre par chambre, et la réservation d’un séjour',
    chemin: 'premium/hotel/',
    apercu: 'apercus/cour-sainte-anne.webp',
    video: 'premium/hotel/media/cour.mp4',
    pile: PILE_PREMIUM,
    accent: '#1f9d97',
    jumelle: 'maison-garonne',
    phare: true,
  },
  {
    id: 'aurele',
    nom: 'Aurèle',
    metier: 'Horloger-bijoutier',
    secteur: 'Commerce',
    formule: 'premium',
    accroche: 'Des montres dessinées et assemblées cinquante à la fois.',
    aTester: 'Le configurateur de montre en 3D, en vue éclatée, et le calibre en marche',
    chemin: 'premium/montre/',
    apercu: 'apercus/aurele.webp',
    video: 'premium/montre/media/mouvement.mp4',
    pile: PILE_PREMIUM,
    accent: '#ff4f00',
    jumelle: null,
    phare: true,
  },
  {
    id: 'forno-nero',
    nom: 'Forno Nero',
    metier: 'Pizzeria',
    secteur: 'Restauration',
    formule: 'premium',
    accroche: 'Une pâte, un feu, quatre-vingt-dix secondes.',
    aTester: 'La pizza à composer en 3D et le film du geste, du pétrin au four',
    chemin: 'premium/pizza/',
    apercu: 'apercus/forno-nero.webp',
    video: 'premium/pizza/media/cuire.mp4',
    pile: PILE_PREMIUM,
    accent: '#e8412c',
    jumelle: 'forno-rosso',
    phare: false,
  },
  {
    id: 'atelier-31',
    nom: 'Atelier 31',
    metier: 'Garage indépendant',
    secteur: 'Auto & mobilité',
    formule: 'premium',
    accroche: 'Devis ferme avant démontage, pièces montrées après.',
    aTester: 'Le train roulant en vue éclatée 3D, le devis en une minute et le suivi de réparation',
    chemin: 'premium/garage/',
    apercu: 'apercus/atelier-31.webp',
    video: 'premium/garage/media/orbite.mp4',
    pile: PILE_PREMIUM,
    accent: '#ff5a1f',
    jumelle: 'garage-minimes-auto',
    phare: false,
  },
  {
    id: 'lame',
    nom: 'LAME',
    metier: 'Barbier-coiffeur',
    secteur: 'Beauté & bien-être',
    formule: 'premium',
    accroche: 'Coupe nette. Barbe droite.',
    aTester: 'L’essai de coupe sur un buste 3D et le film du dégradé, geste par geste',
    chemin: 'premium/barbier/',
    apercu: 'apercus/lame.webp',
    video: 'premium/barbier/media/tondeuse.mp4',
    pile: PILE_PREMIUM,
    accent: '#c2362f',
    jumelle: 'maison-brasseur',
    phare: false,
  },
  {
    id: 'forge',
    nom: 'FORGE',
    metier: 'Salle de force et de conditionnement',
    secteur: 'Sport & loisirs',
    formule: 'premium',
    accroche: 'Soulève. Répète. Progresse.',
    aTester: 'Le calculateur de barre en 3D et le swing de kettlebell, image par image',
    chemin: 'premium/sport/',
    apercu: 'apercus/forge.webp',
    video: 'premium/sport/media/kettlebell.mp4',
    pile: PILE_PREMIUM,
    accent: '#c6f432',
    jumelle: 'studio-pulse',
    phare: false,
  },

  // ---------------------------------------------------------------------------
  // ÉCO — sites vitrines avec leur fonction métier (23 démos)
  // ---------------------------------------------------------------------------
  {
    id: 'comptoir-des-carmes',
    nom: 'Le Comptoir des Carmes',
    metier: 'Restaurant bistronomique',
    secteur: 'Restauration',
    formule: 'eco',
    accroche: 'Une table de saison, au cœur de la ville rose.',
    aTester: 'Réservation de table avec calendrier, créneaux calculés et filtres allergènes',
    chemin: 'eco/demos/restaurant/',
    apercu: 'apercus/comptoir-des-carmes.webp',
    pile: PILE_ECO,
    accent: '#b8923f',
    jumelle: null,
  },
  {
    id: 'forno-rosso',
    nom: 'Forno Rosso',
    metier: 'Pizzeria',
    secteur: 'Restauration',
    formule: 'eco',
    accroche: 'Pizza au feu de bois. Prête en 20 minutes.',
    aTester: 'Commande à emporter : panier, options, heure de retrait, codes promo',
    chemin: 'eco/demos/pizzeria/',
    apercu: 'apercus/forno-rosso.webp',
    pile: PILE_ECO,
    accent: '#d62828',
    jumelle: 'forno-nero',
  },
  {
    id: 'atelier-meche',
    nom: 'Atelier Mèche',
    metier: 'Salon de coiffure',
    secteur: 'Beauté & bien-être',
    formule: 'eco',
    accroche: 'Des cheveux vivants, un salon qui prend soin.',
    aTester: 'Prise de rendez-vous : prestation, coiffeur, agenda de la semaine',
    chemin: 'eco/demos/coiffeur/',
    apercu: 'apercus/atelier-meche.webp',
    pile: PILE_ECO,
    accent: '#e9c4b8',
    jumelle: null,
  },
  {
    id: 'maison-brasseur',
    nom: 'Maison Brasseur',
    metier: 'Barbier',
    secteur: 'Beauté & bien-être',
    formule: 'eco',
    accroche: 'Coupe. Barbe. Rasage.',
    aTester: 'Réservation de créneau et carte de fidélité numérique',
    chemin: 'eco/demos/barbier/',
    apercu: 'apercus/maison-brasseur.webp',
    pile: PILE_ECO,
    accent: '#c9a254',
    jumelle: 'lame',
  },
  {
    id: 'maison-lys',
    nom: 'Maison Lys',
    metier: 'Institut de beauté et onglerie',
    secteur: 'Beauté & bien-être',
    formule: 'eco',
    accroche: 'Le temps d’une parenthèse.',
    aTester: 'Rendez-vous à plusieurs prestations, durée cumulée et carte cadeau personnalisée',
    chemin: 'eco/demos/institut/',
    apercu: 'apercus/maison-lys.webp',
    pile: PILE_ECO,
    accent: '#b89a7a',
    jumelle: null,
  },
  {
    id: 'garage-minimes-auto',
    nom: 'Garage Minimes Auto',
    metier: 'Garage et carrosserie',
    secteur: 'Auto & mobilité',
    formule: 'eco',
    accroche: 'Votre voiture entre de bonnes mains.',
    aTester: 'Devis instantané par modèle, rendez-vous atelier et suivi de réparation',
    chemin: 'eco/demos/garage/',
    apercu: 'apercus/garage-minimes-auto.webp',
    pile: PILE_ECO,
    accent: '#ff6b1a',
    jumelle: 'atelier-31',
  },
  {
    id: 'auto-ecole-envol',
    nom: 'Auto-école Envol',
    metier: 'Auto-école',
    secteur: 'Auto & mobilité',
    formule: 'eco',
    accroche: 'Le permis, sans stress et sans surprise.',
    aTester: 'Calcul du tarif, réservation de leçons, suivi des heures et quiz du code',
    chemin: 'eco/demos/auto-ecole/',
    apercu: 'apercus/auto-ecole-envol.webp',
    pile: PILE_ECO,
    accent: '#ffd60a',
    jumelle: null,
  },
  {
    id: 'depann-eau',
    nom: 'Dépann’Eau Toulouse',
    metier: 'Plombier, chauffagiste, électricien',
    secteur: 'Artisans & maison',
    formule: 'eco',
    accroche: 'Une fuite ? On arrive en moins de deux heures.',
    aTester: 'Demande d’intervention avec délai par quartier et comparateur avant / après',
    chemin: 'eco/demos/plombier/',
    apercu: 'apercus/depann-eau.webp',
    pile: PILE_ECO,
    accent: '#e63946',
    jumelle: null,
  },
  {
    id: 'pressing-patte-d-oie',
    nom: 'Pressing Patte d’Oie',
    metier: 'Pressing et blanchisserie',
    secteur: 'Artisans & maison',
    formule: 'eco',
    accroche: 'On vient chercher, on nettoie, on rapporte.',
    aTester: 'Devis par article, collecte à domicile sur créneau et suivi de commande',
    chemin: 'eco/demos/pressing/',
    apercu: 'apercus/pressing-patte-d-oie.webp',
    pile: PILE_ECO,
    accent: '#0891b2',
    jumelle: null,
  },
  {
    id: 'maison-fournil',
    nom: 'Maison Fournil',
    metier: 'Boulangerie-pâtisserie',
    secteur: 'Commerce de bouche',
    formule: 'eco',
    accroche: 'Le pain vivant, les gâteaux qui font la fête.',
    aTester: 'Précommande avec configurateur de gâteau et horaires de fournée',
    chemin: 'eco/demos/boulangerie/',
    apercu: 'apercus/maison-fournil.webp',
    pile: PILE_ECO,
    accent: '#b5672a',
    jumelle: null,
  },
  {
    id: 'cabinet-dentaire-rangueil',
    nom: 'Cabinet Dentaire Rangueil',
    metier: 'Cabinet dentaire',
    secteur: 'Santé',
    formule: 'eco',
    accroche: 'Des sourires soignés, sans stress.',
    aTester: 'Rendez-vous par praticien et motif, téléconsultation, préparation de la visite',
    chemin: 'eco/demos/dentiste/',
    apercu: 'apercus/cabinet-dentaire-rangueil.webp',
    pile: PILE_ECO,
    accent: '#0ea5e9',
    jumelle: 'clinique-lumen',
  },
  {
    id: 'optique-saint-georges',
    nom: 'Optique Saint-Georges',
    metier: 'Opticien',
    secteur: 'Santé',
    formule: 'eco',
    accroche: 'Voir mieux, sans se ruiner.',
    aTester: 'Montures filtrables par visage, simulateur de reste à charge, rendez-vous d’examen',
    chemin: 'eco/demos/opticien/',
    apercu: 'apercus/optique-saint-georges.webp',
    pile: PILE_ECO,
    accent: '#1d4ed8',
    jumelle: null,
  },
  {
    id: 'clinique-des-argoulets',
    nom: 'Clinique des Argoulets',
    metier: 'Vétérinaire',
    secteur: 'Santé',
    formule: 'eco',
    accroche: 'On prend soin de ceux qui vous attendent à la maison.',
    aTester: 'Carnet de santé avec rappels de vaccins, rendez-vous et urgences',
    chemin: 'eco/demos/veterinaire/',
    apercu: 'apercus/clinique-des-argoulets.webp',
    pile: PILE_ECO,
    accent: '#f97316',
    jumelle: null,
  },
  {
    id: 'studio-pulse',
    nom: 'Studio Pulse',
    metier: 'Salle de sport et studio de yoga',
    secteur: 'Sport & loisirs',
    formule: 'eco',
    accroche: 'Bouge. Respire. Recommence.',
    aTester: 'Planning interactif, réservation avec jauge de places, séance d’essai, abonnements',
    chemin: 'eco/demos/salle-de-sport/',
    apercu: 'apercus/studio-pulse.webp',
    pile: PILE_ECO,
    accent: '#c6ff3d',
    jumelle: 'forge',
  },
  {
    id: 'academie-busca',
    nom: 'Académie Busca',
    metier: 'École de musique',
    secteur: 'Sport & loisirs',
    formule: 'eco',
    accroche: 'Jouez enfin le morceau que vous avez dans la tête.',
    aTester: 'Simulateur de tarif, créneau hebdomadaire par professeur, cours d’essai',
    chemin: 'eco/demos/ecole-de-musique/',
    apercu: 'apercus/academie-busca.webp',
    pile: PILE_ECO,
    accent: '#f2b134',
    jumelle: null,
  },
  {
    id: 'garonne-immobilier',
    nom: 'Garonne Immobilier',
    metier: 'Agence immobilière',
    secteur: 'Immobilier & conseil',
    formule: 'eco',
    accroche: 'Trouvez votre chez-vous dans la ville rose.',
    aTester: 'Recherche filtrée, fiches, simulateur de mensualité, estimation en 4 étapes',
    chemin: 'eco/demos/immobilier/',
    apercu: 'apercus/garonne-immobilier.webp',
    pile: PILE_ECO,
    accent: '#d4b483',
    jumelle: 'terrasses-du-canal',
  },
  {
    id: 'dalmas-associes',
    nom: 'Dalmas & Associés',
    metier: 'Cabinet d’avocats',
    secteur: 'Immobilier & conseil',
    formule: 'eco',
    accroche: 'Le droit, expliqué clairement, facturé honnêtement.',
    aTester: 'Simulateur d’honoraires, rendez-vous découverte, articles juridiques',
    chemin: 'eco/demos/avocat/',
    apercu: 'apercus/dalmas-associes.webp',
    pile: PILE_ECO,
    accent: '#5c1a2a',
    jumelle: null,
  },
  {
    id: 'petale-and-co',
    nom: 'Pétale & Co',
    metier: 'Fleuriste',
    secteur: 'Commerce',
    formule: 'eco',
    accroche: 'Des fleurs de saison, livrées le jour même.',
    aTester: 'Catalogue, livraison sur créneau avec carte-message, abonnement hebdomadaire',
    chemin: 'eco/demos/fleuriste/',
    apercu: 'apercus/petale-and-co.webp',
    pile: PILE_ECO,
    accent: '#2f5d46',
    jumelle: null,
  },
  {
    id: 'maison-ortie',
    nom: 'Maison Ortie',
    metier: 'Boutique de vêtements',
    secteur: 'Commerce',
    formule: 'eco',
    accroche: 'Des pièces qui durent, choisies aux Carmes.',
    aTester: 'Boutique en ligne : tailles et couleurs, panier, code promo, retrait ou livraison',
    chemin: 'eco/demos/boutique/',
    apercu: 'apercus/maison-ortie.webp',
    pile: PILE_ECO,
    accent: '#b56b48',
    jumelle: null,
  },
  {
    id: 'maison-garonne',
    nom: 'Maison Garonne',
    metier: 'Chambres d’hôtes',
    secteur: 'Hébergement',
    formule: 'eco',
    accroche: 'Cinq chambres face à la Garonne, au cœur de Toulouse.',
    aTester: 'Recherche de disponibilités, tarif par séjour, réservation de chambre',
    chemin: 'eco/demos/hotel/',
    apercu: 'apercus/maison-garonne.webp',
    pile: PILE_ECO,
    accent: '#c3a86b',
    jumelle: 'cour-sainte-anne',
  },
  {
    id: 'lucie-marty',
    nom: 'Lucie Marty',
    metier: 'Photographe et vidéaste',
    secteur: 'Créatifs & événements',
    formule: 'eco',
    accroche: 'Des images qui restent.',
    aTester: 'Portfolio plein écran, devis mariage ou entreprise, calendrier de disponibilités',
    chemin: 'eco/demos/photographe/',
    apercu: 'apercus/lucie-marty.webp',
    pile: PILE_ECO,
    accent: '#8a8a8a',
    jumelle: null,
  },
  {
    id: 'encre-noire',
    nom: 'Encre Noire',
    metier: 'Salon de tatouage',
    secteur: 'Créatifs & événements',
    formule: 'eco',
    accroche: 'Des lignes qui racontent quelque chose.',
    aTester: 'Flashs uniques réservables, estimation de projet, demande de rendez-vous',
    chemin: 'eco/demos/tatoueur/',
    apercu: 'apercus/encre-noire.webp',
    pile: PILE_ECO,
    accent: '#b3261e',
    jumelle: null,
  },
  {
    id: 'tables-de-garance',
    nom: 'Les Tables de Garance',
    metier: 'Traiteur événementiel',
    secteur: 'Créatifs & événements',
    formule: 'eco',
    accroche: 'Vos plus belles tables, cuisinées ici.',
    aTester: 'Devis instantané selon les convives, la formule et les options, menus de saison',
    chemin: 'eco/demos/traiteur/',
    apercu: 'apercus/tables-de-garance.webp',
    pile: PILE_ECO,
    accent: '#7a1f2b',
    jumelle: null,
  },
];

// --- Adresse du catalogue de démos ---------------------------------------------

const ENV = (typeof import.meta !== 'undefined' && import.meta.env) || {};
const BASE_PUBLIQUE = 'https://wwhabiboshdz3a7.github.io/perso/demos/';

/**
 * Adresse de base des démos :
 *  1. `VITE_DEMOS_BASE` si elle est définie ;
 *  2. sinon, si le site est servi depuis `*.github.io`, le dossier voisin `../demos/` ;
 *  3. sinon l'adresse publique du catalogue.
 */
export function baseDemos() {
  const definie = (ENV.VITE_DEMOS_BASE || '').trim();
  if (definie) return definie.endsWith('/') ? definie : `${definie}/`;
  if (typeof window !== 'undefined' && /(^|\.)github\.io$/i.test(window.location.hostname)) {
    return new URL('../demos/', new URL('./', window.location.href)).href;
  }
  return BASE_PUBLIQUE;
}

/** Adresse complète d'une démo (son `url` propre est prioritaire). */
export function urlDemo(demo) {
  if (!demo) return '';
  if (demo.url) return demo.url;
  return new URL(demo.chemin || '', baseDemos()).href;
}

/** Adresse de la boucle vidéo d'aperçu, ou `null` si la démo n'en a pas. */
export function urlVideo(demo) {
  if (!demo?.video) return null;
  if (/^https?:\/\//i.test(demo.video)) return demo.video;
  return new URL(demo.video, baseDemos()).href;
}

// --- Accès pratiques -------------------------------------------------------------

export const demoParId = (id) => DEMOS.find((demo) => demo.id === id) || null;

/** Les quatre cartes de la grille bento, dans l'ordre de la liste. */
export const DEMOS_PHARES = DEMOS.filter((demo) => demo.phare);

/** Démo ouverte par le bouton « Tester une démo en live » du héros. */
export const DEMO_VEDETTE = DEMOS_PHARES[0] || DEMOS[0];

/** Secteurs présents dans le catalogue, dans l'ordre de première apparition. */
export const SECTEURS = [...new Set(DEMOS.map((demo) => demo.secteur))];

export const compter = (formule) => DEMOS.filter((demo) => demo.formule === formule).length;
