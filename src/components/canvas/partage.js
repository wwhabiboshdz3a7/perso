// Uniformes et état partagés par tous les calques de la scène : couleurs de la
// marque, temps, onde d'événement, champ de vitesse du fluide, et la géométrie
// du système (un trou noir, ou un couple de trous noirs). Mis à jour une fois
// par image par la régie (Regie.jsx), avant tous les autres calques.
import * as THREE from 'three';
import { marque } from '../../config/brand.js';

const couleur = (hex) => new THREE.Color(hex);

// Texture noire d'un pixel : valeur neutre tant que le fluide n'existe pas.
const vide = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
vide.needsUpdate = true;

export const partage = {
  uTemps: { value: 0 },
  uRouge: { value: couleur(marque.couleurs.rouge) },
  uOrange: { value: couleur(marque.couleurs.accent) },
  uAmbre: { value: couleur(marque.couleurs.ambre) },
  uCoeur: { value: couleur(marque.couleurs.coeur) },
  uAnneau: { value: couleur(marque.couleurs.anneau) },
  uEncre: { value: couleur(marque.couleurs.encre) },
  uGris: { value: couleur(marque.couleurs.gris) },
  uFond: { value: couleur(marque.couleurs.fond) },
  // Onde d'événement (allumage, fusion) : rayon en unités de scène, intensité.
  uOnde: { value: new THREE.Vector2(0, 0) },
  uFluide: { value: vide },
};

export const TEXTURE_VIDE = vide;

/** Les quatre couleurs de la rampe incandescente, à étaler dans les uniformes d'un matériau. */
export const rampe = () => ({
  uRouge: partage.uRouge,
  uOrange: partage.uOrange,
  uAmbre: partage.uAmbre,
  uCoeur: partage.uCoeur,
});

/** Rayon de l'ombre (et de l'anneau de photons), en rayons de l'horizon : 3√3 / 2. */
export const OMBRE = 2.598;

/**
 * Le système observé. Repère « local » : le plan du disque est y = 0, l'unité
 * est le rayon de l'horizon du trou noir de masse 1. Un ou deux corps, `a` et
 * `b` (position locale, masse) ; un seul trou noir : `b.w = 0`.
 */
export const systeme = {
  centre: new THREE.Vector3(), // monde
  rotation: new THREE.Matrix3(), // repère local → monde (sans l'échelle)
  inverse: new THREE.Matrix3(), // monde → repère local (sans l'échelle)
  repere: new THREE.Matrix4(), // local → monde, échelle comprise
  echelle: 1, // unités de scène par unité locale
  a: new THREE.Vector4(0, 0, 0, 1),
  b: new THREE.Vector4(0, 0, 0, 0),
  rayonA: 11, // rayon extérieur du disque de chaque corps, en rayons de son horizon
  rayonB: 0,
  masse: 1, // masse totale
  binaire: 0, // 0 → 1 : présence du couple (0 : un seul trou noir)
  approche: 0, // 0 → 1 : les deux corps se rapprochent (amplitude des ondes)
  phaseOrbitale: 0,
  // Positions des corps dans le monde (étiquettes de l'équipe, occultation).
  mondeA: new THREE.Vector3(),
  mondeB: new THREE.Vector3(),
};
