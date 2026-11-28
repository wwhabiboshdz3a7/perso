// -----------------------------------------------------------------------------
// CHORÉGRAPHIE — l'état de la scène 3D pour chaque chapitre du site.
//
// Une « pose » est un jeu de nombres (caméra, noyau, particules, anneau…).
// Au défilement, les poses de deux chapitres voisins sont fondues en continu :
// il n'y a jamais de coupure. Une pose peut dépendre de `l`, la progression
// locale dans son chapitre (0 en haut de la section, 1 en bas), et du contexte :
//   portrait : mise en page en une colonne (écran haut, ou moins de 1024 px de large)
//   bas      : une colonne sur un écran large et bas (téléphone à l'horizontale)
//   aspect   : largeur / hauteur de la fenêtre
//   e        : progression du bloc épinglé de la section (0 → 1, voir scene.epingle)
//
// Unités : le noyau de la supernova a un rayon de 1 et se trouve à l'origine.
// `ecranX` / `ecranY` déplacent la scène à l'écran sans la déformer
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

  // Noyau et couronne.
  noyau: 1, // échelle (0 = éclipse : il ne reste que l'anneau)
  energie: 1, // luminosité du noyau
  couronne: 1, // luminosité de la couronne et des rayons

  // Particules.
  partOpacite: 1,
  partTaille: 1,
  dispersion: 1, // rayon du nuage
  treillis: 0, // 0 = nuage en orbite, 1 = treillis ordonné
  disque: 0, // aplatissement en disque
  agitation: 1, // turbulence
  rotation: 1, // vitesse de rotation
  attraction: 1, // sensibilité au pointeur

  // Anneau halo.
  haloRayon: 1.82,
  haloEpaisseur: 0.03,
  haloOpacite: 1,
  haloInclX: -1.16, // inclinaison (radians) : 0 = de face, -π/2 = à plat
  haloInclZ: 0.3,
  haloLueur: 1, // ampleur de la lueur autour de l'anneau
  haloInterne: 0, // lueur sombre à l'intérieur de l'anneau
  haloRepere: 0, // position de la perle-repère sur l'anneau (0 → 1 = un tour)
  haloGraduations: 0, // visibilité des quatre graduations

  // Ondes de choc.
  ondes: 1,

  // Étoile double.
  binaire: 0, // présence des deux étoiles
  separation: 3.2, // distance qui les sépare

  // Fluide visqueux.
  fluide: 1, // quantité de matière injectée
  viscosite: 1, // multiplicateur de la viscosité de base (voir REGLAGES)

  // Post-traitement.
  bloom: 1,
};

/** Réglages généraux de la scène (indépendants des chapitres). */
export const REGLAGES = {
  champ: 30, // angle de champ de la caméra, en degrés
  // Viscosité cinématique du fluide (unités d'écran² par seconde).
  // 0.0005 : presque de l'eau · 0.004 : huile · 0.02 : miel · 0.08 : lave épaisse.
  viscosite: 0.022,
  dissipationTeinture: 0.36, // vitesse à laquelle la matière refroidit et s'éteint
  dissipationVitesse: 0.5, // frottement du fluide
  periodeOndes: 7.5, // secondes entre deux ondes de choc
  dureeAllumage: 2.6, // secondes
};

// --- Temps des blocs épinglés (partagés avec les sections HTML) -------------------

/**
 * Méthode : le bloc épinglé commence par une courte introduction, puis ses
 * quatre étapes se partagent le reste. Retourne l'avancée dans les étapes (0 → 1).
 */
export const INTRO_METHODE = 0.1;
export const avanceeMethode = (e) => Math.min(1, Math.max(0, (e - INTRO_METHODE) / (1 - INTRO_METHODE)));

/** Équipe : les deux étoiles tournent, fusionnent, puis la supernova renaît. */
export const TEMPS_EQUIPE = {
  fusion: [0.38, 0.7],
  renaissance: [0.68, 0.82],
};

// Sur un écran très large et bas, la supernova monte pour laisser le titre respirer.
const hero = (l, { aspect }) => ({
  camZ: 13.5,
  ecranY: melanger(0.46, 0.6, seuilDoux(1.65, 2.1, aspect)),
  // En une colonne, elle se tient au-dessus du titre : l'anneau ne doit pas le couvrir.
  portrait: { camZ: 26, ecranY: 0.7 },
  // Téléphone à l'horizontale : elle se range à droite, le titre garde la gauche.
  bas: { camZ: 17, ecranX: 0.56, ecranY: 0.36 },
});

/**
 * Le treillis ordonné (chapitres « pourquoi » et « formules »).
 * `lecture` (0 → 1) : en une colonne, part du treillis déjà fondue en trame de fond.
 */
function poseTreillis(l, lecture) {
  return {
    camX: melanger(-1.6, 1.6, l),
    camY: 1.1,
    camZ: 13.5,
    ecranX: 0.54,
    ecranY: 0.02,
    noyau: 0.34,
    energie: 0.55,
    couronne: 0.35,
    treillis: seuilDoux(-0.12, 0.3, l),
    partOpacite: 0.9,
    partTaille: 0.9,
    agitation: 0.15,
    rotation: 0.35,
    attraction: 0.35,
    haloOpacite: 0,
    haloRayon: 1.1,
    ondes: 0.12,
    fluide: 0,
    bloom: 0.7,
    // Le noyau s'éclipse et le treillis devient une trame discrète : le texte
    // passe devant lui sur toute la largeur, il doit rester lisible.
    portrait: {
      camZ: 22,
      ecranX: 0,
      ecranY: melanger(0.52, 0.3, lecture),
      noyau: melanger(0.34, 0, lecture),
      energie: melanger(0.55, 0.25, lecture),
      couronne: melanger(0.35, 0, lecture),
      partOpacite: melanger(0.9, 0.2, lecture),
      partTaille: melanger(0.9, 0.75, lecture),
      ondes: melanger(0.12, 0, lecture),
      bloom: melanger(0.7, 0.4, lecture),
    },
  };
}

export const POSES = {
  // 1. Héros : la supernova au centre, à pleine puissance.
  hero,

  // 2. Manifeste : la caméra plonge à travers la coquille de particules et
  //    dépasse le noyau, qui sort du cadre par la droite (le texte tient à gauche).
  //    Le showroom le retrouvera du même côté : il ne traverse jamais le texte.
  manifeste: (l, { portrait }) => {
    const cote = seuilDoux(0.0, 0.38, l); // d'abord, la caméra se décale et regarde au-delà du noyau
    const plongee = seuilDoux(0.08, 0.95, l); // puis elle avance à travers la coquille
    return {
      camX: melanger(-0.2, -2.6, cote),
      camY: melanger(0.0, 0.5, cote),
      camZ: melanger(portrait ? 17 : 10.5, 0.4, plongee),
      visX: melanger(0, -5.6, cote),
      visY: melanger(0, 0.9, cote),
      visZ: melanger(0, -9, cote),
      ecranY: melanger(portrait ? 0.5 : 0.3, 0, cote),
      energie: melanger(1, 0.75, plongee),
      couronne: melanger(1, 0.3, plongee),
      partTaille: melanger(1, 1.2, plongee),
      agitation: 1.3,
      haloOpacite: melanger(1, 0.2, plongee),
      ondes: melanger(0.8, 0.4, plongee),
      fluide: 0.7,
      bloom: melanger(1, 0.7, plongee),
    };
  },

  // 3. Showroom : la supernova accompagne le titre, puis se retire au bord droit
  //    du cadre et devient une lueur de fond calme, pour laisser lire les cartes.
  showroom: (l) => {
    const retrait = seuilDoux(0.02, 0.2, l);
    return {
      camZ: 16,
      ecranX: melanger(0.7, 0.98, retrait),
      ecranY: melanger(0.42, 0.12, retrait),
      noyau: 0.8,
      energie: melanger(0.42, 0.3, retrait),
      couronne: melanger(0.45, 0.3, retrait),
      partOpacite: melanger(0.5, 0.38, retrait),
      agitation: 0.6,
      rotation: 0.5,
      attraction: 0.5,
      haloOpacite: 0.35,
      ondes: 0.2,
      fluide: 0.2,
      bloom: 0.6,
      // En une colonne, elle sort presque entièrement du cadre : il n'en reste qu'une lueur.
      portrait: { camZ: 24, ecranX: melanger(0.62, 1.34, retrait), ecranY: melanger(0.76, 0.3, retrait) },
    };
  },

  // 4. Pourquoi : le chaos s'ordonne, les particules s'alignent en treillis.
  //    En une colonne, le treillis ouvre la section au-dessus du titre, puis
  //    s'atténue derrière le texte.
  pourquoi: (l) => poseTreillis(l, seuilDoux(0.08, 0.24, l)),

  //    Formules (préréglage halo) : le même treillis. En une colonne, la section
  //    s'ouvre sur son titre : la trame est discrète dès l'entrée.
  formules: (l) => poseTreillis(l, seuilDoux(-0.3, -0.05, l)),

  // 5. Méthode : l'anneau halo se resserre et sert de repère aux étapes. La perle
  //    part du haut et franchit une graduation à chaque étape (voir ETAPES_METHODE).
  methode: (l, { e }) => ({
    camZ: 11,
    ecranX: -0.5,
    ecranY: 0.04,
    noyau: 0.6,
    energie: 0.85,
    couronne: 0.6,
    partOpacite: 0.6,
    dispersion: 0.85,
    agitation: 0.5,
    rotation: 0.6,
    haloRayon: 1.28,
    haloEpaisseur: 0.036,
    haloOpacite: 1.2,
    haloInclX: -0.5,
    haloInclZ: -0.16,
    haloRepere: avanceeMethode(e),
    haloGraduations: 1,
    ondes: 0.3,
    fluide: 0.4,
    bloom: 0.8,
    portrait: { camZ: 20, ecranX: 0, ecranY: 0.52 },
    bas: { camZ: 15, ecranX: 0.58, ecranY: 0.1 },
  }),

  // 6. Équipe : deux étoiles tournent l'une autour de l'autre, fusionnent, et la
  //    supernova renaît de leur rencontre. Les temps sont ceux de TEMPS_EQUIPE.
  equipe: (l, { e }) => {
    const fusion = seuilDoux(TEMPS_EQUIPE.fusion[0], TEMPS_EQUIPE.fusion[1], e);
    const renaissance = seuilDoux(TEMPS_EQUIPE.renaissance[0], TEMPS_EQUIPE.renaissance[1], e);
    return {
      camY: 3.4,
      camZ: 12.5,
      ecranY: melanger(0.1, 0.4, renaissance), // la supernova renaît plus haut : le texte tient dessous
      noyau: renaissance * 0.92,
      energie: melanger(0.6, 1.25, renaissance),
      couronne: renaissance,
      partOpacite: 0.7,
      dispersion: 1.25,
      disque: melanger(0.85, 0.25, renaissance),
      agitation: 0.6,
      rotation: melanger(0.8, 1.6, fusion),
      haloOpacite: renaissance * 0.9,
      haloRayon: melanger(2.6, 1.82, renaissance),
      ondes: renaissance,
      binaire: 1,
      separation: melanger(3.3, 0, fusion),
      fluide: 0.8,
      bloom: melanger(0.85, 1.15, renaissance),
      portrait: { camZ: 23, ecranY: melanger(0.06, 0.38, renaissance), separation: melanger(1.9, 0, fusion) },
      bas: { camZ: 14, ecranX: melanger(0.22, 0, renaissance), ecranY: melanger(-0.25, 0.34, renaissance), separation: melanger(2.6, 0, fusion) },
    };
  },

  // 7. Contact : tout se calme. Le noyau s'efface, l'anneau encadre l'appel à
  //    l'action : à gauche sur grand écran (le formulaire tient à droite), au
  //    centre en une colonne.
  contact: (l, { aspect }) => ({
    camZ: 12,
    ecranX: -0.474,
    noyau: 0,
    energie: 0.5,
    couronne: 0,
    partOpacite: 0.3,
    dispersion: 1.5,
    agitation: 0.3,
    rotation: 0.3,
    attraction: 0.6,
    haloRayon: melanger(1.75, 2.28, seuilDoux(1.05, 1.5, aspect)),
    haloEpaisseur: 0.07,
    haloOpacite: 0.9,
    haloLueur: 0.45,
    haloInclX: 0,
    haloInclZ: 0,
    haloInterne: 1,
    ondes: 0,
    fluide: 0.3,
    bloom: 0.5,
    // En une colonne, l'anneau suit la largeur de l'écran : le titre doit toujours y tenir.
    portrait: {
      camZ: 19,
      ecranX: 0,
      ecranY: 0.1,
      haloRayon: Math.max(melanger(1.95, 2.9, seuilDoux(0.5, 1.2, aspect)), Math.min(2.5, 4.4 * aspect)),
      haloEpaisseur: 0.055,
    },
    // Téléphone à l'horizontale : l'anneau dépasse du cadre et entoure le texte de deux arcs.
    bas: { haloRayon: 6.2, haloEpaisseur: 0.085 },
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
