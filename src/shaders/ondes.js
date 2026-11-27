// Ondes de choc : des fronts lumineux qui partent du noyau et se propagent.
// Anneaux dans le plan équatorial (un seul plan pour toutes les ondes) et
// bulles sphériques visibles par leur contour.

export const NB_ONDES = 5; // quatre ondes périodiques + une onde d'événement

export const ondesVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv * 2.0 - 1.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const ondesFragment = /* glsl */ `
precision highp float;
#define NB ${NB_ONDES}
uniform float uOndes[NB];      // rayon de chaque front
uniform float uOndeForces[NB]; // intensité de chaque front
uniform float uEtendue;        // demi-côté du plan, en unités de scène
uniform float uTemps;
uniform float uIntensite;
uniform vec3 uOrange;
uniform vec3 uAmbre;
uniform vec3 uCoeur;

varying vec2 vUv;

float ondulation(float a, float t) {
  return 0.72 + 0.28 * sin(a * 3.0 + t * 0.3) * sin(a * 7.0 - t * 0.17);
}

void main() {
  float r = length(vUv) * uEtendue;
  float angle = atan(vUv.y, vUv.x);
  vec3 couleur = vec3(0.0);
  for (int i = 0; i < NB; i++) {
    float front = uOndes[i];
    float force = uOndeForces[i];
    float largeur = 0.022 + 0.012 * front;
    float ecart = r - front;
    float chaleur = clamp(1.0 - front / 9.0, 0.0, 1.0);
    // Front net à l'avant, traîne plus longue à l'arrière.
    float profil = ecart > 0.0 ? exp(-ecart * ecart / (largeur * largeur)) : exp(-ecart * ecart / (largeur * largeur)) * 0.6 + exp(-ecart * ecart / (largeur * largeur * 24.0)) * 0.1 * chaleur;
    vec3 teinte = mix(uOrange, mix(uAmbre, uCoeur, chaleur), chaleur);
    couleur += teinte * profil * force * ondulation(angle + float(i), uTemps);
  }
  couleur *= 1.0 - smoothstep(0.8, 1.0, length(vUv));
  gl_FragColor = vec4(couleur * uIntensite, 1.0);
}
`;

// Bulle : une sphère dont on ne voit que le contour (effet de fresnel).
export const bulleVertex = /* glsl */ `
varying vec3 vNormale;
varying vec3 vVue;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vNormale = normalMatrix * normal;
  vVue = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`;

export const bulleFragment = /* glsl */ `
precision highp float;
uniform vec3 uCouleur;
uniform float uForce;
varying vec3 vNormale;
varying vec3 vVue;
void main() {
  float face = abs(dot(normalize(vNormale), normalize(vVue)));
  float contour = pow(1.0 - face, 5.0);
  gl_FragColor = vec4(uCouleur * contour * uForce, 1.0);
}
`;
