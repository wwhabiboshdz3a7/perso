// Particules : des dizaines de milliers de grains en orbite autour du noyau,
// entièrement animés sur le GPU (aucun calcul par particule côté processeur).
//
// Chaque grain a une orbite (rayon, inclinaison, nœud, phase), une place dans
// le treillis (attribut `position`) et quatre nombres aléatoires.
import { RAMPE } from './bruit.js';
import { NB_ONDES } from './ondes.js';

export const particulesVertex = /* glsl */ `
#define NB ${NB_ONDES}
attribute vec4 aOrbite; // rayon, inclinaison, nœud, phase
attribute vec4 aGraine;

uniform float uTemps;
uniform float uRotation;   // angle accumulé, accéléré par le défilement
uniform float uEchelle;    // pixels par unité de scène à une unité de distance
uniform float uTailleMax;
uniform float uTaille;
uniform float uOpacite;
uniform float uDispersion;
uniform float uTreillis;
uniform float uAngleTreillis;
uniform float uDisque;
uniform float uAgitation;
uniform float uAllumage;
uniform float uAttraction;
uniform float uAspect;
uniform vec2 uPointeurLent;
uniform vec2 uPointeurTresLent;
uniform vec2 uElan;
uniform float uOndes[NB];
uniform float uOndeForces[NB];
uniform sampler2D uFluide; // champ de vitesse du fluide visqueux
uniform float uCouplage;
uniform float uGainTreillis; // compense les grains superposés sur un même point du treillis

varying vec3 vCouleur;
varying float vAlpha;

${RAMPE}

mat2 tourner(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, -s, s, c);
}

void main() {
  float rayon0 = aOrbite.x;

  // Orbite képlérienne : plus on est près du noyau, plus on tourne vite.
  float allure = 0.6 / pow(max(rayon0, 0.6), 1.5);
  float sens = aGraine.w < 0.07 ? -1.0 : 1.0;
  float angle = aOrbite.w + (uTemps * 0.22 + uRotation * 3.2) * allure * sens;
  vec3 p = vec3(cos(angle), 0.0, sin(angle)) * rayon0 * uDispersion;

  // Pulsation subtile.
  p *= 1.0 + 0.022 * sin(uTemps * 0.7 + aGraine.x * 6.2831);

  p.yz = tourner(aOrbite.y * (1.0 - 0.9 * uDisque)) * p.yz; // inclinaison du plan
  p.xz = tourner(aOrbite.z) * p.xz;                          // orientation du nœud

  // Turbulence lente.
  vec3 q = p * 0.8 + aGraine.xyz * 6.2831;
  p += uAgitation * 0.11 * vec3(sin(q.y + uTemps * 0.31), sin(q.z + uTemps * 0.27), sin(q.x + uTemps * 0.23));

  // Ondes de choc : le front pousse les grains et les fait briller.
  float distance0 = length(p);
  float eclat = 0.0;
  for (int i = 0; i < NB; i++) {
    float largeur = 0.2 + 0.07 * uOndes[i];
    float ecart = (distance0 - uOndes[i]) / largeur;
    eclat += exp(-ecart * ecart) * uOndeForces[i];
  }
  p += normalize(p + 1e-4) * eclat * 0.26;

  // Allumage : les grains jaillissent du centre, chacun avec son retard.
  float ouverture = clamp(uAllumage * 1.5 - aGraine.y * 0.5, 0.0, 1.0);
  ouverture = 1.0 - pow(1.0 - ouverture, 4.0);
  p *= mix(0.04, 1.0, ouverture);

  // Treillis : le nuage s'ordonne, grain après grain.
  float ordre = clamp(uTreillis * 1.75 - aGraine.x * 0.75, 0.0, 1.0);
  ordre = ordre * ordre * (3.0 - 2.0 * ordre);
  vec3 place = position;
  place.xz = tourner(uAngleTreillis) * place.xz;
  place.yz = tourner(0.3) * place.yz;
  p = mix(p, place, ordre);

  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vec4 clip = projectionMatrix * mv;
  vec2 ndc = clip.xy / clip.w;
  vec2 format = vec2(uAspect, 1.0);

  // Pointeur : chaque grain vise une traîne plus ou moins retardée du pointeur.
  // Les grains suivent donc le geste avec inertie, comme brassés dans un liquide épais.
  vec2 cible = mix(uPointeurLent, uPointeurTresLent, aGraine.z);
  vec2 versCible = (cible - ndc) * format;
  float proximite = dot(versCible, versCible);
  vec2 deplacement = versCible * exp(-proximite / 0.085) * 0.4;
  deplacement += uElan * format * exp(-proximite / 0.2) * 0.055 * (0.35 + aGraine.z);
  deplacement *= uAttraction;

  // Fluide visqueux : les grains sont emportés par le courant simulé.
  vec2 courant = texture2D(uFluide, ndc * 0.5 + 0.5).xy;
  deplacement += courant * uCouplage;

  deplacement.x /= uAspect;
  clip.xy += deplacement * clip.w * (1.0 - 0.75 * ordre);
  gl_Position = clip;

  // Taille : perspective, plafonnée ; un grain plus petit qu'un pixel pâlit au lieu de scintiller.
  float profondeur = max(-mv.z, 0.01);
  float taille = uTaille * mix(0.5 + 1.9 * pow(aGraine.w, 4.0), 1.15, ordre);
  float pixels = taille * uEchelle / profondeur;
  float alpha = uOpacite * ouverture * mix(0.18 + 0.82 * aGraine.x * aGraine.x, uGainTreillis, ordre);
  alpha *= smoothstep(0.12, 1.5, profondeur); // les grains qui frôlent la caméra s'effacent
  alpha *= 0.78 + 0.22 * sin(uTemps * (0.8 + aGraine.y * 2.6) + aGraine.z * 40.0);
  if (pixels < 1.2) {
    alpha *= pixels / 1.2;
    pixels = 1.2;
  }
  gl_PointSize = min(pixels, uTailleMax);
  vAlpha = alpha;

  // Couleur : chaude près du noyau, plus froide au loin ; claire et précise dans le treillis.
  float chaleur = clamp(1.08 - (rayon0 - 1.3) / 5.2, 0.0, 1.0) * (0.5 + 0.5 * aGraine.y) + eclat * 0.45;
  vec3 couleur = rampe(chaleur) * (0.5 + 0.75 * chaleur) * (1.0 + eclat * 1.6);
  vCouleur = mix(couleur, mix(uAmbre, uCoeur, 0.35 + 0.65 * aGraine.y) * 0.9, ordre * 0.85);
}
`;

export const particulesFragment = /* glsl */ `
precision highp float;
varying vec3 vCouleur;
varying float vAlpha;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = dot(c, c) * 4.0; // 0 au centre, 1 au bord
  float disque = exp(-d * 4.2) - 0.015;
  if (disque <= 0.0) discard;
  gl_FragColor = vec4(vCouleur * disque * vAlpha, 1.0);
}
`;
