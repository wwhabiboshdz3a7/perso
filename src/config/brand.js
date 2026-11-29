// -----------------------------------------------------------------------------
// MARQUE — tout ce qui relève de l'identité de l'agence vit dans ce seul fichier.
//
// Deux préréglages complets : « nexora » (par défaut) et « halo ».
// Sélection, par ordre de priorité :
//   1. le paramètre d'URL  ?marque=halo        (aperçu, sans reconstruire le site)
//   2. la variable         VITE_BRAND=halo     (au moment du build ou du dev)
//   3. sinon               nexora
//
// Les couleurs alimentent à la fois les variables CSS (interface) et les
// uniformes des shaders (scène 3D) : changer de marque recolore tout le site.
// -----------------------------------------------------------------------------

// Les deux associés. On ne sait rien d'autre d'eux : ne rien inventer ici.
// `photo` est facultative : un chemin vers une image placée dans `public/`
// (par exemple 'equipe/alexandre.webp'). Sans photo, les initiales s'affichent.
const EQUIPE = [
  { prenom: 'Alexandre', ville: 'Montpellier', role: 'Ingénieur, cofondateur', initiales: 'A', photo: null },
  { prenom: 'Ibrahim', ville: 'Marseille', role: 'Ingénieur, cofondateur', initiales: 'I', photo: null },
];

// La ville où leur histoire a commencé (section « Équipe »).
const ORIGINE = 'Toulouse';

// Coordonnées communes aux deux préréglages. Laisser vide ce qui n'est pas connu.
const CONTACT = {
  email: 'nexora.pro.web@gmail.com',
  telephone: '', // à compléter, format « 06 00 00 00 00 »
  adresse: '', // à compléter
  villes: ['Marseille', 'Montpellier'],
};

// Envoi du formulaire de contact.
//  - `pointEnvoi` : URL qui reçoit le formulaire en POST (Formspree, fonction maison…).
//    Vide : le site ouvre un e-mail prérempli vers `CONTACT.email`.
//    Sur Netlify, mettre '/' : Netlify Forms reçoit alors les messages.
//  - `nom` : nom du formulaire (celui que Netlify Forms affiche).
//  - `netlify` : ajoute les attributs Netlify Forms au formulaire.
const FORMULAIRE = {
  pointEnvoi: '',
  nom: 'contact',
  netlify: true,
};

// Choix proposés dans le champ « Formule » du formulaire. Aucun prix ici :
// les prix ne s'affichent que dans la section des formules, s'ils sont renseignés.
const INDECIS = 'Je ne sais pas encore';

// Liens sociaux : vides tant qu'ils n'existent pas (un lien vide n'est pas affiché).
const SOCIAUX = {
  instagram: '',
  linkedin: '',
  tiktok: '',
  github: '',
};

// Mentions légales : à compléter avant la mise en ligne publique.
const MENTIONS = {
  raisonSociale: '', // à compléter
  statut: '', // à compléter (forme juridique)
  siret: '', // à compléter
  responsablePublication: '', // à compléter
  hebergeur: '', // à compléter
};

export const MARQUES = {
  // ---------------------------------------------------------------------------
  // NEXORA — palette « Orange Supernova & Deep Void » (noir abyssal, lumière
  // incandescente), mise en scène par un trou noir et son disque d'accrétion
  // ---------------------------------------------------------------------------
  nexora: {
    cle: 'nexora',
    nom: 'NEXORA',
    nomCourant: 'Nexora', // le nom dans une phrase
    // Le logo s'écrit lettre par lettre ; la lettre d'indice `anneau` est
    // remplacée par l'anneau lumineux (le « o » qui brille).
    logo: { texte: 'NEXORA', anneau: 3, casse: 'capitales' },
    domaine: 'nexoraweb.fr',
    url: 'https://nexoraweb.fr/',
    signature: "L'ingénierie digitale au service des marques d'exception.",
    signatureCourte: 'Des sites que l’on ne confond avec aucun autre.',
    // Texte du héros. `lignes` : le titre, coupé en lignes pour les grands écrans ;
    // `chante` : les mots composés en serif italique.
    hero: {
      etiquette: 'Agence web',
      lignes: ['L’ingénierie digitale', 'au service des', 'marques d’exception'],
      chante: ['d’exception'],
      texte:
        'Un site sur mesure, c’est la première impression que vous laissez, bien avant le premier rendez-vous. Nous concevons et codons le vôtre pièce par pièce : design, 3D temps réel, vitesse, référencement. Ne nous croyez pas sur parole, testez.',
    },
    seo: {
      titre: 'NEXORA — Sites sur mesure, 3D temps réel et motion design',
      // Environ 155 caractères : au-delà, les moteurs de recherche coupent.
      description:
        'Nexora conçoit et code des sites sur mesure pour les marques d’exception : design, 3D temps réel, vitesse, référencement. Testez nos démos en direct.',
      // Image de partage (dans public/, 1200 × 630) et son texte alternatif.
      image: 'og.jpg',
      imageAlt: 'le titre « L’ingénierie digitale au service des marques d’exception » sous un trou noir et son disque de matière incandescente',
    },
    couleurs: {
      fond: '#030305', // noir abyssal
      surface: '#0A0A0F',
      encre: '#F5F2EC', // texte principal
      gris: '#8C8C96', // légendes, détails
      accent: '#FF4D00', // orange solaire
      ambre: '#FF8A00', // ambre brûlant
      coeur: '#FFD699', // cœur blanc doré
      anneau: '#FFA030', // l'anneau halo
      rouge: '#7A1400', // rouge profond (bord froid du disque d'accrétion)
    },
    // Section « Formules » : `offres` (Éco et Premium) ou `halo` (grille interne du préréglage halo).
    sections: { formules: 'offres' },
    // Les deux formules, telles que les décrit le catalogue de démos.
    //  - `prix` : à renseigner (par exemple « à partir de … € HT ») ; vide, il n'est pas affiché.
    //  - `delai` : délai de mise en ligne ; vide, il n'est pas affiché.
    // Aucun prix ne doit être inventé : ne remplir `prix` qu'avec un tarif décidé.
    formules: {
      titre: 'Deux formules, un même soin.',
      chante: ['soin.'],
      texte:
        'Un site net et rapide, en ligne dès demain, ou votre métier raconté comme une marque. Dans les deux cas, il est dessiné pour vous, et vous pouvez tout tester avant de choisir.',
      offres: [
        {
          cle: 'eco',
          nom: 'Éco',
          etiquette: 'La plus accessible',
          accroche: 'Net, rapide, à votre image.',
          resume: 'Un site vitrine net, rapide, à l’image de votre métier, avec la fonction qui vous fait gagner du temps : réservation, devis, commande.',
          contenu: [
            'Identité sur mesure : couleurs, typographie, ton',
            'Une fonction métier qui marche vraiment',
            'Mobile, référencement local, formulaires',
            'Hébergement sans abonnement',
          ],
          delai: 'En ligne en 24 h, garanti',
          prix: '',
        },
        {
          cle: 'premium',
          nom: 'Premium',
          etiquette: 'Le métier mis en scène',
          accroche: 'Votre métier, raconté comme une marque.',
          resume: 'Le même métier, mis en scène : un film qui avance au défilement, un objet en 3D que l’on manipule, un assistant qui répond.',
          contenu: [
            'Tout ce que contient la formule Éco',
            'Un film piloté par le défilement',
            'Un module 3D interactif : configurer, choisir, comprendre',
            'Un assistant conversationnel aux couleurs de la maison',
          ],
          delai: '',
          prix: '',
        },
      ],
    },
    equipe: EQUIPE,
    origine: ORIGINE,
    contact: CONTACT,
    formulaire: { ...FORMULAIRE, formules: ['Éco', 'Premium', INDECIS] },
    sociaux: SOCIAUX,
    mentions: MENTIONS,
  },

  // ---------------------------------------------------------------------------
  // HALO — proposition de nom et de direction artistique (document interne du
  // 22 novembre 2026). ATTENTION : nom, palette et prix ne sont PAS validés.
  // La section « formules » n'existe que dans ce préréglage.
  // ---------------------------------------------------------------------------
  halo: {
    cle: 'halo',
    nom: 'Halo',
    nomCourant: 'Halo',
    logo: { texte: 'halo', anneau: 3, casse: 'minuscules' },
    domaine: '', // non choisi (à vérifier : marque INPI, nom de domaine, réseaux)
    url: '',
    signature: 'Halo — votre commerce, dans toutes les réponses.',
    signatureCourte: 'On vous fait briller.',
    hero: {
      etiquette: 'On vous fait briller',
      lignes: ['Votre commerce,', 'dans toutes', 'les réponses.'],
      chante: ['réponses.'],
      texte:
        'Quand quelqu’un cherche un coiffeur dans le 7e, c’est vous qui sortez. Nous concevons des sites qui se voient de loin : sur Google, sur téléphone et dans les réponses des assistants. Ne nous croyez pas sur parole, testez.',
    },
    seo: {
      titre: 'Halo — votre commerce, dans toutes les réponses',
      description:
        'Halo conçoit des sites sur mesure qui font briller votre commerce : sur Google, sur téléphone et dans les réponses des assistants. Testez nos démos en direct.',
      image: 'og-halo.jpg',
      imageAlt: 'le titre « Votre commerce, dans toutes les réponses. » sous un trou noir cerclé d’un anneau ambre',
    },
    couleurs: {
      fond: '#0E1017', // Nuit
      surface: '#151823',
      encre: '#F6F2EB', // Ivoire
      gris: '#8A8D98', // Gris lune
      accent: '#FF5B3A', // Corail : boutons, mots-clés
      ambre: '#FFB547', // Ambre : l'anneau, la lumière
      coeur: '#FFE9C2',
      anneau: '#FFB547',
      rouge: '#7E2414',
    },
    sections: { formules: 'halo' },
    // Formules et prix repris du document interne (page 6). Prix HT, NON VALIDÉS :
    // cette grille est interne au préréglage halo, à ne pas publier telle quelle.
    formules: {
      titre: 'Des formules qui brillent plus ou moins fort.',
      conditions:
        'Prix HT. Paiement en deux fois : 50 % d’acompte, 50 % à la mise en ligne.',
      offres: [
        {
          cle: 'lueur',
          nom: 'Lueur',
          prix: '349 €',
          etiquette: 'Entrée de gamme',
          resume: 'L’essentiel : on vous voit, on vous trouve, on vous appelle.',
          contenu: [
            'Site une page, 5 sections',
            'Horaires, carte, bouton d’appel',
            'Fiche Google créée ou optimisée',
            'Mise en ligne sous 7 jours',
          ],
        },
        {
          cle: 'eclat',
          nom: 'Éclat',
          prix: '690 €',
          etiquette: 'Formule intermédiaire',
          resume: 'Plus de pages, plus de personnalisation, réservation ou prise de rendez-vous.',
          contenu: [
            'Jusqu’à 5 pages + galerie',
            'Module métier : rendez-vous, réservation ou devis',
            'Textes et données lisibles par les assistants',
            'Mise en ligne sous 14 jours',
          ],
        },
        {
          cle: 'aura',
          nom: 'Aura',
          prix: '1 290 €',
          etiquette: 'Haut de gamme',
          resume: 'Design premium, animations et 3D, finitions sur mesure.',
          contenu: [
            'Jusqu’à 8 pages, design sur mesure',
            'Animations et 3D',
            'Séance photo d’une heure sur place',
            'Site en français et en anglais',
            'Mise en ligne sous 21 jours',
          ],
        },
      ],
      abonnement: {
        cle: 'orbite',
        nom: 'Orbite',
        prix: '49 €',
        periode: '/ mois',
        etiquette: 'Abonnement recommandé',
        resume: 'Chaque mois, on vous garde à jour et présent dans les réponses des assistants.',
        contenu: [
          'Hébergement, nom de domaine, maintenance',
          '2 mises à jour par mois (photos, horaires, promotions)',
          'Suivi : 20 questions testées chaque mois dans les assistants',
          'Rapport mensuel d’une page',
        ],
        conditions: 'Engagement 6 mois, puis sans engagement.',
      },
    },
    equipe: EQUIPE,
    origine: ORIGINE,
    contact: CONTACT,
    formulaire: { ...FORMULAIRE, formules: ['Lueur', 'Éclat', 'Aura', INDECIS] },
    sociaux: SOCIAUX,
    mentions: MENTIONS,
  },
};

export const MARQUE_PAR_DEFAUT = 'nexora';

// Variables d'environnement Vite : absentes quand ce fichier est lu par Node
// (configuration du build, scripts).
const ENV = (typeof import.meta !== 'undefined' && import.meta.env) || {};

/** Clé de la marque active (voir l'ordre de priorité en tête de fichier). */
export function cleMarque() {
  if (typeof window !== 'undefined') {
    const demandee = new URLSearchParams(window.location.search).get('marque');
    if (demandee && MARQUES[demandee.toLowerCase()]) return demandee.toLowerCase();
  }
  const construite = (ENV.VITE_BRAND || '').toLowerCase();
  if (MARQUES[construite]) return construite;
  return MARQUE_PAR_DEFAUT;
}

/** La marque active. */
export const marque = MARQUES[cleMarque()];

const VARIABLES = {
  fond: '--fond',
  surface: '--surface',
  encre: '--encre',
  gris: '--gris',
  accent: '--accent',
  ambre: '--ambre',
  coeur: '--coeur',
  anneau: '--anneau',
  rouge: '--rouge',
};

/**
 * Applique la marque à la page : variables CSS, attribut `data-marque`,
 * titre et description (utile pour l'aperçu `?marque=`).
 */
export function appliquerMarque(m = marque) {
  if (typeof document === 'undefined') return;
  const racine = document.documentElement;
  racine.dataset.marque = m.cle;
  for (const [cle, variable] of Object.entries(VARIABLES)) {
    racine.style.setProperty(variable, m.couleurs[cle]);
  }
  document.title = m.seo.titre;
  document.querySelector('meta[name="description"]')?.setAttribute('content', m.seo.description);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', m.couleurs.fond);
}

/** Adresse `mailto:` de l'agence, avec objet et corps facultatifs. */
export function lienCourriel({ objet = '', corps = '' } = {}) {
  const parametres = [];
  if (objet) parametres.push(`subject=${encodeURIComponent(objet)}`);
  if (corps) parametres.push(`body=${encodeURIComponent(corps)}`);
  return `mailto:${marque.contact.email}${parametres.length ? `?${parametres.join('&')}` : ''}`;
}
