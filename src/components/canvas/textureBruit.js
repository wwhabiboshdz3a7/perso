// Bruit périodique précalculé pour le disque d'accrétion : une petite texture
// qui se répète sans couture, lue en coordonnées polaires par la lentille.
// Calculée une fois, au chargement (quelques millisecondes).
//   r : volutes douces (bruit fractal)
//   g : filaments (bruit fractal « en crêtes »)
//   b : volutes plus fines, indépendantes de r
//   a : grain
import * as THREE from 'three';
import { hasard } from '../../lib/maths.js';

const TAILLE = 256;

function grille(alea, periode) {
  const valeurs = new Float32Array(periode * periode);
  for (let i = 0; i < valeurs.length; i += 1) valeurs[i] = alea();
  return valeurs;
}

/** Bruit de valeurs périodique (période entière), interpolé en douceur. */
function bruit(valeurs, periode, x, y) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const i0 = ((x0 % periode) + periode) % periode;
  const j0 = ((y0 % periode) + periode) % periode;
  const i1 = (i0 + 1) % periode;
  const j1 = (j0 + 1) % periode;
  const a = valeurs[j0 * periode + i0];
  const b = valeurs[j0 * periode + i1];
  const c = valeurs[j1 * periode + i0];
  const d = valeurs[j1 * periode + i1];
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

function fractal(octaves, u, v, crete = false) {
  let somme = 0;
  let amplitude = 0.5;
  let total = 0;
  for (const { valeurs, periode } of octaves) {
    let n = bruit(valeurs, periode, u * periode, v * periode);
    if (crete) n = 1 - Math.abs(2 * n - 1);
    somme += amplitude * n;
    total += amplitude;
    amplitude *= 0.5;
  }
  return somme / total;
}

let texture = null;

/** La texture de bruit (créée au premier appel, puis partagée). */
export function textureBruit() {
  if (texture) return texture;
  const alea = hasard(31415);
  const octaves = (base, nombre) => Array.from({ length: nombre }, (_, i) => ({ periode: base << i, valeurs: grille(alea, base << i) }));
  const volutes = octaves(4, 5);
  const cretes = octaves(6, 4);
  const fines = octaves(8, 4);
  const grain = octaves(32, 2);
  const donnees = new Uint8Array(TAILLE * TAILLE * 4);
  for (let j = 0; j < TAILLE; j += 1) {
    for (let i = 0; i < TAILLE; i += 1) {
      const u = i / TAILLE;
      const v = j / TAILLE;
      const k = (j * TAILLE + i) * 4;
      donnees[k] = Math.round(255 * fractal(volutes, u, v));
      donnees[k + 1] = Math.round(255 * Math.pow(fractal(cretes, u, v, true), 1.6));
      donnees[k + 2] = Math.round(255 * fractal(fines, u, v));
      donnees[k + 3] = Math.round(255 * fractal(grain, u, v));
    }
  }
  texture = new THREE.DataTexture(donnees, TAILLE, TAILLE, THREE.RGBAFormat);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.colorSpace = THREE.NoColorSpace;
  texture.needsUpdate = true;
  return texture;
}
