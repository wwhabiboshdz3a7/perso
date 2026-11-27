// Uniformes partagés par tous les matériaux de la scène : couleurs de la marque,
// temps, ondes de choc, champ de vitesse du fluide. Mis à jour une fois par
// image par la régie (Regie.jsx).
import * as THREE from 'three';
import { marque } from '../../config/brand.js';
import { NB_ONDES } from '../../shaders/ondes.js';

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
  uOndes: { value: new Float32Array(NB_ONDES) },
  uOndeForces: { value: new Float32Array(NB_ONDES) },
  uFluide: { value: vide },
};

export const TEXTURE_VIDE = vide;
export const COULEUR_FOND = couleur(marque.couleurs.fond);

/** Les quatre couleurs de la rampe incandescente, à étaler dans les uniformes d'un matériau. */
export const rampe = () => ({
  uRouge: partage.uRouge,
  uOrange: partage.uOrange,
  uAmbre: partage.uAmbre,
  uCoeur: partage.uCoeur,
});

// Positions calculées par l'étoile double, lues par le fluide (monde).
export const etoiles = {
  a: new THREE.Vector3(),
  b: new THREE.Vector3(),
  presence: 0,
};
