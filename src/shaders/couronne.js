// Couronne : lueur serrée autour du noyau et filets de matière qui s'en échappent.
// Dessinée sur un carré toujours face à la caméra, en lumière additive.
import { BRUIT, RAMPE } from './bruit.js';

export const couronneVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv * 2.0 - 1.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const couronneFragment = /* glsl */ `
precision highp float;
uniform float uTemps;
uniform float uGraine;
uniform float uEnergie;
uniform float uLimbe;   // rayon du noyau, en fraction du demi-carré
uniform float uEclair;  // sursaut de lumière (allumage, fusion)

varying vec2 vUv;

${BRUIT}
${RAMPE}

void main() {
  float rayon = length(vUv);
  float d = rayon / uLimbe; // 1 = surface du noyau
  float angle = atan(vUv.y, vUv.x);
  float dehors = max(d - 0.9, 0.0);
  // Loin du noyau, il n'y a plus rien à dessiner : on évite le calcul du bruit.
  if (dehors > 2.1) discard;

  // Lueur : intense au contact du noyau, vite éteinte (la lumière reste rare).
  float lueur = exp(-dehors * 4.2) * 0.7 + exp(-dehors * 1.5) * 0.1;

  // Filets : bruit en coordonnées polaires qui s'écoule lentement vers l'extérieur.
  vec3 q = vec3(cos(angle) * 1.5, sin(angle) * 1.5, d * 0.8 - uTemps * 0.07);
  float filets = fractal(q * 1.4 + uGraine) * 0.5 + 0.5;
  float jets = pow(filets, 2.6) * exp(-dehors * 1.9);

  float intensite = lueur * (0.6 + 0.7 * filets) + jets * 0.4;
  intensite *= 1.0 + uEclair * 2.2 * exp(-dehors * 0.8);

  float chaleur = clamp(1.12 - dehors * 0.82, 0.0, 1.0) * (0.72 + 0.28 * filets);
  vec3 couleur = rampe(chaleur) * intensite;

  // Fondu vers le bord du carré : aucune arête visible.
  couleur *= smoothstep(1.0, 0.7, rayon) * (1.0 - smoothstep(1.6, 2.1, dehors));
  gl_FragColor = vec4(couleur * uEnergie, 1.0);
}
`;
