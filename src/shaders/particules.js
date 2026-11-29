// Particules : la matière qui tombe dans le trou noir. Chaque grain est un
// filet de lumière (un segment : sa position et celle d'un instant plus tôt),
// entièrement animé sur le GPU. Trois familles :
//   - la matière accrétée, qui spirale dans le plan du disque jusqu'à l'horizon,
//     de plus en plus vite et de plus en plus chaude ;
//   - une poussière lointaine, ivoire et gris lune, qui tourne lentement ;
//   - au chapitre « Formules », deux orbites : une serrée et rapide, une ample et lente.
// Les positions sont exprimées dans le repère du disque (unité : rayon de l'horizon).
import { RAMPE } from './rampe.js';

export const particulesVertex = /* glsl */ `
attribute vec4 aGraine;
attribute float aBout; // 0 : queue du filet, 1 : tête

uniform float uTemps;
uniform float uRotation;   // angle accumulé, accéléré par le défilement
uniform float uDispersion;
uniform float uAgitation;
uniform float uOrbites;
uniform float uAllumage;
uniform float uOpacite;
uniform float uTaille;
uniform float uAttraction;
uniform float uAspect;
uniform vec4 uCorpsA;      // position locale, masse
uniform vec4 uCorpsB;
uniform float uRayonA;
uniform float uRayonB;
uniform vec2 uPointeurLent;
uniform vec2 uPointeurTresLent;
uniform vec2 uElan;
uniform vec2 uOnde;        // onde d'événement : rayon (unités locales), intensité
uniform sampler2D uFluide; // champ de vitesse du fluide visqueux
uniform float uCouplage;
uniform vec4 uOmbreA;      // centre de l'ombre (repère de la caméra), rayon (unités de scène)
uniform vec4 uOmbreB;
uniform vec3 uEncre;
uniform vec3 uGris;
uniform vec3 uAnneau;

varying vec3 vCouleur;
varying float vAlpha;

${RAMPE}

const float TAU = 6.2831853;

// Matière accrétée : position au moment s (0 → 1) de sa chute.
vec3 chute(float s, vec4 g, vec4 corps, float rayonExt) {
  float m = max(corps.w, 1e-3);
  float depart = mix(4.5, max(rayonExt, 5.0), pow(g.z, 0.7)) * uDispersion;
  // Lente dérive vers l'intérieur, puis plongée rapide après la dernière orbite stable.
  float r = depart * pow(1.0 - s, 0.62) + 0.9 * s;
  float theta = g.y * TAU + 11.0 * (1.0 / r - 1.0 / depart) + uRotation * 0.9 * pow(r / 3.0, -1.5);
  float epaisseur = (g.w - 0.5) * 0.09 * r * (1.0 + uAgitation * 0.6);
  vec3 p = vec3(cos(theta) * r, epaisseur, sin(theta) * r);
  // Turbulence lente.
  p.xz += uAgitation * 0.06 * r * vec2(sin(uTemps * 0.37 + g.x * 40.0), cos(uTemps * 0.31 + g.z * 40.0));
  return corps.xyz + p * m;
}

// Deux orbites : la première serrée et rapide, la seconde ample et lente.
vec3 orbite(float decalage, vec4 g) {
  bool serree = g.y < 0.42;
  float r = serree ? 4.8 + (g.z - 0.5) * 0.16 : 10.0 + (g.z - 0.5) * 0.3;
  float allure = serree ? 1.15 : 0.24;
  float theta = g.x * TAU + (uTemps + uRotation * 2.0) * allure - decalage * allure * 0.35;
  return vec3(cos(theta) * r, (g.w - 0.5) * 0.12, sin(theta) * r);
}

// Masque : un grain situé derrière l'ombre d'un trou noir est caché par elle.
float cache(vec3 p, vec4 ombre) {
  if (ombre.w <= 0.0) return 1.0;
  float dp = length(p);
  if (dp < length(ombre.xyz)) return 1.0;
  vec3 dir = p / dp;
  float ecart = length(ombre.xyz - dir * dot(ombre.xyz, dir));
  return smoothstep(ombre.w * 0.9, ombre.w * 1.15, ecart);
}

void main() {
  vec4 g = aGraine;
  float famille = g.w; // < 0.78 : matière accrétée ; au-delà : poussière lointaine
  vec3 p;
  float chaleur;
  float alpha;
  vec3 couleur;

  if (famille < 0.78) {
    // Chaque grain fait une chute complète en 20 à 45 secondes, puis recommence.
    float allure = 0.022 + 0.028 * fract(g.x * 7.31);
    float s = fract(g.x + uTemps * allure + uRotation * allure * 0.6);
    float queue = max(s - 0.0055 - 0.006 * fract(g.z * 13.7), 0.0);
    bool versB = uCorpsB.w > 0.0 && fract(g.y * 3.7) < 0.5;
    vec4 corps = versB ? uCorpsB : uCorpsA;
    float rayonExt = versB ? uRayonB : uRayonA;
    vec3 tete = chute(s, vec4(g.xyz, fract(g.w * 5.3)), corps, rayonExt);
    vec3 avant = chute(queue, vec4(g.xyz, fract(g.w * 5.3)), corps, rayonExt);
    vec3 spirale = mix(avant, tete, aBout);
    vec3 cercle = orbite(1.0 - aBout, g) * max(uCorpsA.w + uCorpsB.w, 0.05);
    p = mix(spirale, cercle, uOrbites);

    float r = length(tete.xz - corps.xz) / max(corps.w, 1e-3);
    chaleur = clamp(pow(3.0 / max(r, 0.5), 1.05), 0.0, 1.0);
    // Elle apparaît doucement au bord du disque et s'éteint en passant l'horizon.
    // Elle s'efface avant la dernière orbite stable : plus près, c'est la lentille qui la montre.
    alpha = smoothstep(0.0, 0.08, s) * smoothstep(3.2, 5.0, r) * (0.3 + 0.5 * chaleur);
    couleur = rampe(chaleur * 0.85) * (0.45 + 0.7 * chaleur * chaleur);
    // Aux orbites : des filets d'ambre, plus vifs sur l'orbite rapide.
    vec3 couleurOrbite = mix(uAnneau, uCoeur, g.y < 0.42 ? 0.35 : 0.1) * (g.y < 0.42 ? 0.55 : 0.7);
    couleur = mix(couleur, couleurOrbite, uOrbites);
    alpha = mix(alpha, 0.25 + 0.35 * g.z, uOrbites);
  } else {
    // Poussière lointaine : une coquille large, qui tourne lentement.
    float r = (9.0 + 13.0 * pow(g.z, 0.8)) * uDispersion;
    float inclinaison = acos(1.0 - 2.0 * fract(g.y * 5.1));
    // Un point à peine étiré dans le sens de sa course.
    float theta = g.x * TAU + uTemps * 0.02 + uRotation * 0.08 - 0.0025 * (1.0 - aBout);
    p = vec3(cos(theta) * sin(inclinaison), cos(inclinaison) * 0.6, sin(theta) * sin(inclinaison)) * r;
    p *= max(uCorpsA.w + uCorpsB.w, 0.05);
    chaleur = 0.0;
    couleur = mix(uGris, uEncre, fract(g.y * 9.1)) * 0.55;
    alpha = 0.35 + 0.65 * fract(g.z * 3.3);
  }

  // Onde d'événement : le front pousse les grains et les fait briller.
  float distance0 = length(p);
  float e = (distance0 - uOnde.x) / 1.4;
  float eclat = exp(-e * e) * uOnde.y;
  p += normalize(p + 1e-4) * eclat * 0.5;
  alpha *= 1.0 + eclat * 1.5;

  // Allumage : la matière apparaît avec le disque.
  alpha *= smoothstep(0.25, 0.9, uAllumage);

  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  alpha *= cache(mv.xyz, uOmbreA) * cache(mv.xyz, uOmbreB);
  vec4 clip = projectionMatrix * mv;
  vec2 ndc = clip.xy / clip.w;
  vec2 format = vec2(uAspect, 1.0);

  // Pointeur : chaque grain vise une traîne plus ou moins retardée du pointeur.
  // Les grains suivent donc le geste avec inertie, comme brassés dans un liquide épais.
  vec2 cible = mix(uPointeurLent, uPointeurTresLent, g.z);
  vec2 versCible = (cible - ndc) * format;
  float proximite = dot(versCible, versCible);
  vec2 deplacement = versCible * exp(-proximite / 0.06) * 0.22;
  deplacement += uElan * format * exp(-proximite / 0.16) * 0.04 * (0.35 + g.z);
  deplacement *= uAttraction * (1.0 - uOrbites * 0.7);

  // Fluide visqueux : les grains sont emportés par le courant simulé.
  vec2 courant = texture2D(uFluide, ndc * 0.5 + 0.5).xy;
  deplacement += courant * uCouplage * (1.0 - uOrbites * 0.8);

  deplacement.x /= uAspect;
  clip.xy += deplacement * clip.w;
  gl_Position = clip;

  // Les grains qui frôlent la caméra s'effacent.
  alpha *= smoothstep(0.15, 1.6, -mv.z);
  vAlpha = alpha * uOpacite * mix(0.15, 1.0, aBout);
  vCouleur = couleur * (1.0 + eclat * 1.2);
}
`;

export const particulesFragment = /* glsl */ `
precision highp float;
varying vec3 vCouleur;
varying float vAlpha;
void main() {
  gl_FragColor = vec4(vCouleur * vAlpha, 1.0);
}
`;
