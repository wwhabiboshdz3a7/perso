// Noyau de la supernova : une sphère déformée en lobes qui fusionnent
// (façon métaballes), couverte d'une matière incandescente qui convecte lentement.
import { BRUIT, RAMPE } from './bruit.js';

export const LOBES = 5;

export const noyauVertex = /* glsl */ `
#define LOBES ${LOBES}
uniform float uTemps;
uniform float uGraine;
uniform float uSerrage;       // finesse des lobes
uniform vec4 uLobes[LOBES];   // xyz : direction du lobe, w : amplitude

varying vec3 vNormale;
varying vec3 vVue;
varying vec3 vDirection;
varying float vRelief;

${BRUIT}

// Rayon de la surface dans la direction n. Chaque lobe est une bosse ; les
// bosses sont réunies par un maximum lisse : deux lobes qui se rapprochent
// se soudent en un seul volume au lieu de s'additionner.
float rayon(vec3 n) {
  const float K = 13.0;
  float somme = 0.0;
  for (int i = 0; i < LOBES; i++) {
    float alignement = dot(n, uLobes[i].xyz);
    float bosse = uLobes[i].w * exp(-uSerrage * (1.0 - alignement));
    somme += exp(K * bosse);
  }
  float lobes = log(somme / float(LOBES)) / K;
  float houle = simplex(n * 1.1 + vec3(uGraine, uTemps * 0.05, uTemps * 0.035)) * 0.05;
  return 1.0 + lobes + houle;
}

void main() {
  vec3 n = normalize(position);
  // Normale recalculée par différences finies sur la surface déformée.
  vec3 t1 = normalize(cross(n, abs(n.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
  vec3 t2 = cross(n, t1);
  const float PAS = 0.03;
  vec3 n1 = normalize(n + t1 * PAS);
  vec3 n2 = normalize(n + t2 * PAS);
  float r = rayon(n);
  vec3 p0 = n * r;
  vec3 p1 = n1 * rayon(n1);
  vec3 p2 = n2 * rayon(n2);
  vec3 normale = normalize(cross(p1 - p0, p2 - p0));

  vec4 mv = modelViewMatrix * vec4(p0, 1.0);
  vNormale = normalMatrix * normale;
  vVue = -mv.xyz;
  vDirection = n;
  vRelief = r - 1.0;
  gl_Position = projectionMatrix * mv;
}
`;

export const noyauFragment = /* glsl */ `
precision highp float;
uniform float uTemps;
uniform float uGraine;
uniform float uEnergie;

varying vec3 vNormale;
varying vec3 vVue;
varying vec3 vDirection;
varying float vRelief;

${BRUIT}
${RAMPE}

void main() {
  vec3 n = normalize(vNormale);
  vec3 v = normalize(vVue);
  float face = max(dot(n, v), 0.0);
  float bord = 1.0 - face;

  // Convection lente : de grandes volutes épaisses, un grain plus fin par-dessus.
  float flux = volutes(vDirection * 1.25 + uGraine, uTemps * 0.04);
  float grain = simplex(vDirection * 6.5 + vec3(uGraine, -uTemps * 0.1, 0.0));

  float chaleur = 0.6 + 0.66 * flux + 0.06 * grain + vRelief * 0.55;
  chaleur -= 0.46 * pow(bord, 1.5); // le bord est plus froid que le centre

  // Les zones froides figent en croûte sombre, comme une lave qui refroidit.
  float croute = smoothstep(0.36, 0.1, chaleur);

  vec3 couleur = rampe(chaleur);
  float puissance = mix(0.5, 3.6, smoothstep(0.22, 1.0, chaleur));
  couleur *= puissance * (1.0 - 0.62 * croute);

  // Liseré : une pellicule vive sur le contour.
  float lisere = pow(bord, 2.4);
  couleur += uOrange * lisere * 1.7 + uAmbre * pow(bord, 5.0) * 1.3;

  gl_FragColor = vec4(couleur * uEnergie, 1.0);
}
`;
