// Paliers de qualité de la scène 3D. Le palier de départ est estimé d'après la
// machine, puis ajusté en direct selon la cadence d'images mesurée
// (voir components/canvas/Regie.jsx). `?qualite=` force un palier.

import { MOBILE, PARAMS, webglDisponible } from './env.js';

export const PALIERS = {
  haute: {
    cle: 'haute',
    dpr: 1.75, // résolution plafonnée
    // Marche de rayons du trou noir : résolution (fraction des pixels CSS de
    // l'écran), nombre de pas au plus, longueur d'un pas (fraction de la
    // distance à l'horizon le plus proche : plus petit = plus précis).
    lentille: { echelle: 0.8, pas: 120, finesse: 0.075 },
    particules: 30000, // filets de matière (deux sommets chacun)
    fluide: { grille: 160, teinture: 512, pression: 22, diffusion: 10 },
    post: { bloom: 7, aberration: true, grain: true, vignette: true },
  },
  moyenne: {
    cle: 'moyenne',
    dpr: 1.3,
    lentille: { echelle: 0.62, pas: 80, finesse: 0.1 },
    particules: 18000,
    fluide: { grille: 112, teinture: 320, pression: 14, diffusion: 6 },
    post: { bloom: 6, aberration: false, grain: true, vignette: true },
  },
  basse: {
    cle: 'basse',
    dpr: 1,
    lentille: { echelle: 0.48, pas: 54, finesse: 0.14 },
    particules: 9000,
    fluide: { grille: 72, teinture: 192, pression: 8, diffusion: 3 },
    post: { bloom: 5, aberration: false, grain: false, vignette: true },
  },
};

export const ORDRE = ['basse', 'moyenne', 'haute'];

/** Palier de départ, estimé sans mesure. */
function estimer() {
  if (PARAMS.qualite) return PARAMS.qualite;
  const moteur = (webglDisponible.moteur || '').toLowerCase();
  // Rendu logiciel : on reste au plus bas.
  if (/swiftshader|llvmpipe|software|basic render/.test(moteur)) return 'basse';
  if (MOBILE) return 'basse';
  const coeurs = navigator.hardwareConcurrency || 4;
  const memoire = navigator.deviceMemory || 4;
  if (coeurs >= 8 && memoire >= 8) return 'haute';
  return 'moyenne';
}

const ecouteurs = new Set();
let courant = null;

/** Palier actif (objet de PALIERS, avec les ajustements pour mobile). */
export function palier() {
  if (!courant) courant = composer(estimer());
  return courant;
}

function composer(cle) {
  const base = PALIERS[cle];
  if (!MOBILE) return base;
  // Version allégée sur mobile : moins de particules, résolution contenue,
  // marche de rayons plus courte.
  return {
    ...base,
    dpr: Math.min(base.dpr, 1.5),
    lentille: { ...base.lentille, echelle: Math.min(base.lentille.echelle, 0.6), pas: Math.round(base.lentille.pas * 0.8) },
    particules: Math.round(base.particules * 0.6),
    post: { ...base.post, aberration: false },
  };
}

/** Le palier est-il imposé (par l'URL ou depuis la console) ? Dans ce cas, pas d'adaptation. */
let force = !!PARAMS.qualite;
export const palierForce = () => force;

/**
 * Impose un palier et suspend l'adaptation ; `null` rend la main à l'adaptation.
 * Pratique pour comparer les paliers sur une machine, depuis la console du
 * navigateur : `__vitrine.forcerPalier('haute')`.
 */
export function forcerPalier(cle) {
  if (cle === null) {
    force = false;
    return;
  }
  if (!PALIERS[cle]) return;
  force = true;
  definirPalier(cle);
}

/**
 * Plafond d'adaptation : si la cadence d'images le permet, on peut monter d'un
 * palier au-dessus de l'estimation de départ, jamais davantage.
 */
let plafond = null;
export function plafondPalier() {
  if (plafond === null) plafond = Math.min(ORDRE.length - 1, ORDRE.indexOf(estimer()) + 1);
  return plafond;
}

export function definirPalier(cle) {
  if (!PALIERS[cle] || palier().cle === cle) return;
  courant = composer(cle);
  for (const ecouteur of ecouteurs) ecouteur();
}

export function abonnerPalier(ecouteur) {
  ecouteurs.add(ecouteur);
  return () => ecouteurs.delete(ecouteur);
}

// --- Adaptation à la cadence mesurée ---------------------------------------------

export const SEUILS = {
  bas: 41, // images/s : en dessous, la scène est trop lourde pour la machine
  critique: 25, // très lent : on descend sans attendre de confirmation
  haut: 57, // au-dessus, il reste de la marge : on peut remonter
  fenetre: 2, // secondes de mesure
  repos: 3, // secondes ignorées au départ et après un changement (compilation, tampons)
  confirmationsDescente: 2, // fenêtres lentes d'affilée avant de descendre
  confirmationsMontee: 4, // fenêtres rapides d'affilée avant de remonter
};

/**
 * Régulateur de palier. Il reçoit la durée de chaque image rendue, mesure la
 * cadence par fenêtres de deux secondes et dit quand changer de palier :
 *   - trop lent (deux fenêtres de suite sous 41 images/s, ou une seule sous 25) :
 *     on descend d'un palier, et on ne remontera plus à celui que l'on quitte ;
 *   - de la marge (quatre fenêtres de suite au-dessus de 57 images/s) : on
 *     remonte d'un palier, sans dépasser `plafond`.
 * Aucune dépendance au navigateur : la logique se teste seule (tests/paliers.test.mjs).
 *
 *   const regulateur = creerRegulateur();
 *   const mesure = regulateur.image(dt, { indice, plafond, actif });
 *   // `null` entre deux fenêtres ; sinon { ips, indice } où `indice` est le
 *   // palier à adopter (dans ORDRE), identique à l'actuel s'il ne faut rien changer.
 */
export function creerRegulateur() {
  const etat = { duree: 0, images: 0, repos: SEUILS.repos, lentes: 0, rapides: 0, plancher: -1, longues: 0 };
  return {
    image(dt, { indice, plafond, actif = true }) {
      // Une image très longue isolée (onglet réveillé) est ignorée ; une suite
      // d'images très longues est une vraie lenteur et compte dans la mesure.
      if (dt > 0.25) {
        etat.longues += 1;
        if (etat.longues < 4) return null;
      } else {
        etat.longues = 0;
      }
      if (etat.repos > 0) {
        etat.repos -= dt;
        return null;
      }
      etat.duree += Math.min(dt, 1);
      etat.images += 1;
      if (etat.duree < SEUILS.fenetre) return null;
      const ips = etat.images / etat.duree;
      etat.duree = 0;
      etat.images = 0;
      if (!actif) return { ips, indice };

      let suivant = indice;
      if (ips < SEUILS.bas) {
        etat.rapides = 0;
        etat.lentes += 1;
        if (indice > 0 && (ips < SEUILS.critique || etat.lentes >= SEUILS.confirmationsDescente)) {
          etat.plancher = indice; // on ne remontera plus à ce palier
          suivant = indice - 1;
        }
      } else {
        etat.lentes = 0;
        if (ips > SEUILS.haut && indice < plafond && indice + 1 !== etat.plancher) {
          etat.rapides += 1;
          if (etat.rapides >= SEUILS.confirmationsMontee) suivant = indice + 1;
        } else {
          etat.rapides = 0;
        }
      }
      if (suivant !== indice) {
        etat.repos = SEUILS.repos;
        etat.lentes = 0;
        etat.rapides = 0;
      }
      return { ips, indice: suivant };
    },
  };
}
