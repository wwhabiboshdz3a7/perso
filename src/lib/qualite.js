// Paliers de qualité de la scène 3D. Le palier de départ est estimé d'après la
// machine, puis ajusté en direct selon la cadence d'images mesurée
// (voir components/canvas/Regie.jsx). `?qualite=` force un palier.

import { MOBILE, PARAMS, webglDisponible } from './env.js';

export const PALIERS = {
  haute: {
    cle: 'haute',
    dpr: 1.75, // résolution plafonnée
    particules: 72000,
    noyau: [160, 120], // finesse de la sphère du noyau
    octaves: 4, // détail du bruit du noyau
    fluide: { grille: 160, teinture: 512, pression: 22, diffusion: 10 },
    post: { bloom: 7, aberration: true, grain: true, vignette: true },
    bulles: 2, // ondes de choc sphériques
  },
  moyenne: {
    cle: 'moyenne',
    dpr: 1.3,
    particules: 38000,
    noyau: [112, 84],
    octaves: 3,
    fluide: { grille: 112, teinture: 320, pression: 14, diffusion: 6 },
    post: { bloom: 6, aberration: false, grain: true, vignette: true },
    bulles: 1,
  },
  basse: {
    cle: 'basse',
    dpr: 1,
    particules: 16000,
    noyau: [72, 54],
    octaves: 2,
    fluide: { grille: 72, teinture: 192, pression: 8, diffusion: 3 },
    post: { bloom: 5, aberration: false, grain: false, vignette: true },
    bulles: 0,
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
  // Version allégée sur mobile : moins de particules, résolution contenue.
  return {
    ...base,
    dpr: Math.min(base.dpr, 1.5),
    particules: Math.round(base.particules * 0.6),
    post: { ...base.post, aberration: false },
  };
}

/** Le palier est-il imposé par l'URL ? (dans ce cas, pas d'adaptation) */
export const palierForce = () => !!PARAMS.qualite;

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
