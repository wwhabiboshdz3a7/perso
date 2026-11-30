// -----------------------------------------------------------------------------
// CHORÉGRAPHIE — l'état de la scène 3D pour chaque chapitre du site.
//
// Une « pose » est un jeu de nombres (caméra, trou noir, disque, particules,
// anneau…). Au défilement, les poses de deux chapitres voisins sont fondues en
// continu : il n'y a jamais de coupure. Une pose peut dépendre de `l`, la
// progression locale dans son chapitre (0 en haut de la section, 1 en bas), et
// du contexte :
//   portrait : mise en page en une colonne (écran haut, ou moins de 1024 px de large)
//   bas      : une colonne sur un écran large et bas (téléphone à l'horizontale)
//   aspect   : largeur / hauteur de la fenêtre
//   e        : progression du bloc épinglé de la section (0 → 1, voir scene.epingle)
//
// Unités : le trou noir est à l'origine. Son rayon de Schwarzschild (l'horizon)
// vaut `masse × REGLAGES.rayon` unités de scène ; l'ombre visible fait 2,6 fois
// ce rayon. `ecranX` / `ecranY` déplacent la scène à l'écran sans la déformer
// (0 = centre, 1 = bord droit / haut du cadre).
// -----------------------------------------------------------------------------

import { melanger, seuilDoux } from '../lib/maths.js';

/** Valeurs de repos : chaque pose ne précise que ce qui en diffère. */
export const POSE_NEUTRE = {
  // Caméra : position, point visé, décalage d'objectif.
  camX: 0,
  camY: 0,
  camZ: 12,
  visX: 0,
  visY: 0,
  visZ: 0,
  ecranX: 0,
  ecranY: 0,
  parallaxe: 1, // la vue suit le pointeur (0 = immobile)

  // Trou noir et disque d'accrétion.
  masse: 1, // échelle de l'horizon (voir REGLAGES.rayon)
  inclinaison: 0.2, // bascule du disque vers la caméra (rad) : 0 = par la tranche, π/2 = de face
  roulis: 0.1, // rotation du disque dans le cadre (rad)
  disque: 1, // luminosité du disque
  rayonDisque: 11, // rayon extérieur du disque, en rayons de l'horizon
  anneau: 1, // éclat de l'anneau de photons
  etoiles: 1, // champ d'étoiles de fond

  // Particules : la matière qui tombe dans le trou noir.
  partOpacite: 1,
  dispersion: 1, // étendue du nuage
  orbites: 0, // 0 = spirale vers l'horizon, 1 = deux orbites (chapitre « Formules »)
  agitation: 1, // turbulence
  rotation: 1, // vitesse de rotation
  attraction: 1, // sensibilité au pointeur

  // Anneau halo : repère posé sur l'anneau de photons.
  haloEchelle: 1, // 1 = exactement sur l'anneau de photons
  haloEpaisseur: 0.012, // en rayons de l'anneau
  haloOpacite: 0,
  haloLueur: 1, // ampleur de la lueur autour de l'anneau
  haloInterne: 0, // lueur sombre à l'intérieur de l'anneau
  haloRepere: 0, // position de la perle-repère sur l'anneau (0 → 1 = un tour)
  haloGraduations: 0, // visibilité des quatre graduations

  // Deux trous noirs (chapitre « Équipe »).
  binaire: 0, // présence du couple
  separation: 8.5, // distance qui les sépare, en rayons de l'horizon final

  // Fluide visqueux.
  fluide: 1, // quantité de matière injectée
  viscosite: 1, // multiplicateur de la viscosité de base (voir REGLAGES)

  // Post-traitement.
  bloom: 1,
};

/** Réglages généraux de la scène (indépendants des chapitres). */
export const REGLAGES = {
  champ: 30, // angle de champ de la caméra, en degrés
  rayon: 0.34, // rayon de l'horizon (masse 1), en unités de scène
  vitesseDisque: 0.55, // rotation propre du disque (unités de temps du shader par seconde)
  // Viscosité cinématique du fluide (unités d'écran² par seconde).
  // 0.0005 : presque de l'eau · 0.004 : huile · 0.02 : miel · 0.08 : lave épaisse.
  viscosite: 0.02,
  dissipationTeinture: 0.22, // vitesse à laquelle la matière refroidit et s'éteint
  dissipationVitesse: 0.45, // frottement du fluide
  dureeAllumage: 2.8, // secondes
};

// --- Temps des blocs épinglés (partagés avec les sections HTML) -------------------

/**
 * Méthode : le bloc épinglé commence par une courte introduction, puis ses
 * quatre étapes se partagent le reste. Retourne l'avancée dans les étapes (0 → 1).
 */
export const INTRO_METHODE = 0.1;
export const avanceeMethode = (e) => Math.min(1, Math.max(0, (e - INTRO_METHODE) / (1 - INTRO_METHODE)));

/**
 * Équipe : les deux trous noirs tournent l'un autour de l'autre, se rapprochent,
 * fusionnent, puis le trou noir né de la fusion grandit. Le texte final quitte
 * l'écran avant la fin du bloc (`sortie`), pour ne jamais glisser sur l'astre.
 */
export const TEMPS_EQUIPE = {
  fusion: [0.3, 0.62],
  renaissance: [0.6, 0.76],
  sortie: [0.9, 0.985],
};

// 1. Héros : le trou noir de trois quarts, l'arc lentillé au-dessus de l'ombre.
//    Sur un écran très large et bas, il monte pour laisser le titre respirer.
const hero = (l, { aspect }) => ({
  camZ: 13.5,
  ecranY: melanger(0.45, 0.53, seuilDoux(1.65, 2.1, aspect)),
  masse: melanger(0.8, 0.7, seuilDoux(1.65, 2.1, aspect)),
  inclinaison: 0.19,
  roulis: 0.1,
  // En une colonne, il se tient au-dessus du titre.
  portrait: { camZ: 25, ecranY: 0.68, masse: 0.95, roulis: 0.06 },
  // Téléphone à l'horizontale : il se range à droite, le titre garde la gauche.
  bas: { camZ: 17, ecranX: 0.5, ecranY: 0.3, masse: 1 },
});

export const POSES = {
  hero,

  // 2. Manifeste : la caméra plonge vers le disque. Elle descend presque dans
  //    son plan et s'approche : le disque devient un horizon de matière en feu,
  //    le trou noir tient à droite, le texte à gauche.
  manifeste: (l, { portrait }) => {
    const plongee = seuilDoux(0.0, 0.9, l);
    return {
      camX: melanger(0, 0.9, plongee),
      camY: melanger(0, -0.1, plongee),
      camZ: melanger(portrait ? 24 : 12.5, portrait ? 15 : 8.2, plongee),
      ecranX: melanger(portrait ? 0 : 0.5, portrait ? 0 : 0.66, plongee),
      // En une colonne, il se tient dans le bas du cadre : chaque phrase, centrée, reste au-dessus.
      ecranY: portrait ? -0.55 : melanger(0.24, 0.04, plongee),
      masse: melanger(0.85, 0.95, plongee),
      inclinaison: melanger(0.19, 0.085, plongee),
      roulis: melanger(0.1, -0.06, plongee),
      disque: melanger(1, 0.8, plongee),
      rayonDisque: melanger(11, 9, plongee),
      partOpacite: melanger(0.8, 0.55, plongee),
      agitation: 1.2,
      fluide: 0.7,
      bloom: melanger(1, 0.85, plongee),
      parallaxe: 0.7,
      portrait: { masse: melanger(0.85, 0.9, plongee) },
    };
  },

  // 3. Showroom : le trou noir se retire au-delà du bord droit. Il n'en reste
  //    qu'une lueur calme qui ne passe derrière aucun texte ni aucune carte.
  showroom: (l, { portrait }) => {
    const retrait = seuilDoux(0.0, 0.12, l);
    return {
      camZ: 16,
      ecranX: melanger(portrait ? 1.1 : 1.02, portrait ? 1.9 : 1.5, retrait),
      ecranY: melanger(0.35, 0.2, retrait),
      masse: 1,
      inclinaison: 0.24,
      disque: melanger(0.7, 0.45, retrait),
      anneau: 0.6,
      etoiles: 0.8,
      partOpacite: melanger(0.4, 0.15, retrait),
      agitation: 0.5,
      rotation: 0.5,
      attraction: 0.3,
      fluide: 0.15,
      bloom: 0.6,
      parallaxe: 0.4,
    };
  },

  // 4. Formules : le disque vu de face, deux orbites, une rapide et une ample.
  //    Le trou noir tient entre les deux cartes ; les cartes, en verre sombre,
  //    restent lisibles par-dessus.
  formules: (l, { portrait }) => {
    // D'abord à droite du titre, de trois quarts ; puis, quand les cartes
    // arrivent, au centre et vu de face, entre les deux cartes.
    const entree = seuilDoux(0.26, 0.58, l);
    return {
      camZ: 14,
      ecranX: portrait ? 0 : melanger(0.46, 0, entree),
      ecranY: portrait ? melanger(0.55, 0.05, entree) : melanger(0.22, -0.02, entree),
      masse: portrait ? melanger(0.8, 0.7, entree) : melanger(0.8, 0.6, entree),
      inclinaison: melanger(0.45, 1.5, entree),
      roulis: melanger(0.12, 0, entree),
      disque: melanger(0.9, 0.32, entree),
      rayonDisque: melanger(10, 8, entree),
      anneau: 1,
      orbites: entree,
      partOpacite: melanger(0.6, 1.4, entree),
      agitation: 0.3,
      rotation: 0.7,
      attraction: 0.4,
      fluide: melanger(0.5, 0.15, entree),
      bloom: 0.8,
      parallaxe: 0.5,
    };
  },

  // 5. Méthode : l'anneau de photons sert de repère aux quatre étapes. La perle
  //    part du haut et franchit une graduation à chaque étape. Le trou noir
  //    tient à gauche ; le disque, plus court, ne déborde pas sous le texte.
  methode: (l, { e }) => ({
    camZ: 12,
    ecranX: -0.5,
    ecranY: 0.02,
    masse: 1.05,
    inclinaison: 0.34,
    roulis: -0.12,
    disque: 0.7,
    rayonDisque: 6.5,
    anneau: 1,
    partOpacite: 0.35,
    dispersion: 0.7,
    agitation: 0.5,
    rotation: 0.6,
    haloEchelle: 1.12,
    haloEpaisseur: 0.012,
    haloOpacite: 1,
    haloRepere: avanceeMethode(e),
    haloGraduations: 1,
    fluide: 0.35,
    bloom: 0.85,
    parallaxe: 0.5,
    portrait: { camZ: 21, ecranX: 0, ecranY: 0.55, rayonDisque: 7 },
    bas: { camZ: 15, ecranX: 0.55, ecranY: 0.08 },
  }),

  // 6. Équipe : deux trous noirs tournent l'un autour de l'autre avec leurs
  //    disques, se rapprochent puis fusionnent. Les ondes gravitationnelles font
  //    onduler l'espace, et il reste un trou noir plus grand.
  equipe: (l, { e }) => {
    const fusion = seuilDoux(TEMPS_EQUIPE.fusion[0], TEMPS_EQUIPE.fusion[1], e);
    const renaissance = seuilDoux(TEMPS_EQUIPE.renaissance[0], TEMPS_EQUIPE.renaissance[1], e);
    // À la sortie du bloc, le disque s'apaise déjà : le contact suit.
    const apaisement = seuilDoux(TEMPS_EQUIPE.sortie[0] - 0.02, 1, e);
    return {
      camY: 0,
      camZ: 12.5,
      // Le couple tient sous le titre et à droite de son début ; le trou noir né
      // de la fusion monte ensuite : le texte final tient dessous.
      ecranX: melanger(0.1, 0, renaissance),
      ecranY: melanger(-0.1, 0.36, renaissance),
      masse: melanger(1.0, 1.25, renaissance),
      inclinaison: melanger(0.42, 0.24, renaissance),
      roulis: 0.08,
      disque: melanger(1, 1.1, renaissance) * (1 - 0.6 * apaisement),
      rayonDisque: melanger(8, 10, renaissance),
      partOpacite: 0.45,
      dispersion: 1.15,
      agitation: 0.6,
      rotation: melanger(0.8, 1.4, fusion),
      binaire: 1,
      separation: melanger(8.5, 0, fusion),
      fluide: 0.7,
      bloom: melanger(0.9, 1.1, renaissance),
      parallaxe: 0.6,
      portrait: { camZ: 22, ecranX: 0, ecranY: melanger(0.1, 0.38, renaissance) },
      bas: { camZ: 14, ecranX: melanger(0.3, 0.45, renaissance), ecranY: melanger(-0.1, 0.2, renaissance) },
    };
  },

  // 7. Contact : tout se calme. Vu de face, le disque s'éteint presque ;
  //    l'anneau de photons encadre l'appel à l'action, posé dans l'ombre. À
  //    gauche sur grand écran (le formulaire tient à droite), au centre en une colonne.
  contact: (l, { aspect }) => ({
    camZ: 12,
    ecranX: -0.474,
    masse: melanger(2.0, 2.55, seuilDoux(1.05, 1.5, aspect)),
    inclinaison: 1.5,
    roulis: 0,
    disque: 0.12,
    rayonDisque: 5,
    anneau: 0.55,
    etoiles: 0.7,
    partOpacite: 0.25,
    dispersion: 1.3,
    agitation: 0.3,
    rotation: 0.3,
    attraction: 0.6,
    haloEchelle: 1.02,
    haloEpaisseur: 0.008,
    haloOpacite: 0.32,
    haloLueur: 0.35,
    haloInterne: 1,
    fluide: 0.25,
    bloom: 0.5,
    parallaxe: 0.3,
    // En une colonne, l'anneau suit la largeur de l'écran : le titre doit toujours y tenir.
    portrait: {
      camZ: 19,
      ecranX: 0,
      ecranY: 0.08,
      masse: Math.max(melanger(2.2, 3.28, seuilDoux(0.5, 1.2, aspect)), Math.min(2.83, 4.98 * aspect)),
    },
    // Téléphone à l'horizontale : l'anneau dépasse du cadre et entoure le texte de deux arcs.
    bas: { masse: 7 },
  }),
};

export const CLES_POSE = Object.keys(POSE_NEUTRE);

/** Calcule la pose complète d'un chapitre pour une progression locale donnée. */
export function calculerPose(nom, l, contexte, sortie = {}) {
  const definition = POSES[nom] ?? POSES.hero;
  const partielle = typeof definition === 'function' ? definition(l, contexte) : definition;
  const surcharge = contexte.portrait ? partielle.portrait : null;
  const basse = contexte.bas ? partielle.bas : null;
  for (const cle of CLES_POSE) {
    sortie[cle] = basse?.[cle] ?? surcharge?.[cle] ?? partielle[cle] ?? POSE_NEUTRE[cle];
  }
  return sortie;
}
