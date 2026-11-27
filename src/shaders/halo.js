// Anneau halo : le motif de signature (le « o » qui brille). Un anneau plat,
// dessiné dans le shader d'un plan : corps net, lueur douce, énergie qui circule.
// Il sert aussi de repère aux étapes (perle et graduations) et, en tirets,
// de tracé d'orbite pour l'étoile double.

export const haloVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv * 2.0 - 1.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const haloFragment = /* glsl */ `
precision highp float;
uniform vec3 uCouleur;
uniform vec3 uCoeur;
uniform vec3 uRouge;
uniform float uTemps;
uniform float uRayon;       // rayon de l'anneau, en fraction du demi-plan
uniform float uEpaisseur;   // demi-épaisseur, même unité
uniform float uOpacite;
uniform float uInterne;     // lueur sombre à l'intérieur (façon éclipse)
uniform float uRepere;      // angle de la perle-repère (tours)
uniform float uGraduations; // visibilité des quatre graduations
uniform float uTirets;      // 0 : anneau plein ; sinon nombre de tirets
uniform float uLueur;       // ampleur du halo lumineux

varying vec2 vUv;

const float TAU = 6.28318530718;

void main() {
  float r = length(vUv);
  float d = abs(r - uRayon);
  float angle = atan(vUv.y, vUv.x);
  float tour = angle / TAU + 0.5; // 0 → 1 autour de l'anneau

  // Corps de l'anneau, bords adoucis sur un pixel.
  float flou = fwidth(r) * 1.5;
  float corps = 1.0 - smoothstep(uEpaisseur - flou, uEpaisseur + flou, d);

  // Halo : une lueur serrée et une lueur large, toutes deux discrètes.
  float lueur = uLueur * (exp(-d / (uEpaisseur * 2.2 + 0.012)) * 0.5 + exp(-d / (uEpaisseur * 7.0 + 0.05)) * 0.12);

  // L'énergie circule lentement le long de l'anneau.
  float flux = 0.82 + 0.18 * sin(angle * 2.0 - uTemps * 0.5) * sin(angle * 5.0 + uTemps * 0.23);

  float tirets = 1.0;
  if (uTirets > 0.5) {
    float motif = fract(tour * uTirets + uTemps * 0.01);
    tirets = smoothstep(0.0, 0.06, motif) * (1.0 - smoothstep(0.5, 0.56, motif));
  }

  // Un anneau fin doit briller fort pour exister ; un anneau épais garde sa couleur ambre.
  float eclat = mix(2.3, 1.05, smoothstep(0.008, 0.03, uEpaisseur));
  vec3 couleur = uCouleur * (corps * eclat * flux * tirets + lueur * tirets);

  if (uGraduations > 0.001) {
    // Graduations : quatre traits fins à cheval sur l'anneau (haut, droite, bas, gauche).
    float quart = abs(fract(angle / (TAU * 0.25) + 0.5) - 0.5) * (TAU * 0.25) * r; // distance le long de l'arc
    float trait = (1.0 - smoothstep(0.004, 0.009, quart)) * (1.0 - smoothstep(uEpaisseur * 3.2, uEpaisseur * 3.6, d));
    couleur += uCoeur * trait * 1.6 * uGraduations;

    // Perle-repère : un point très lumineux qui part du haut et parcourt l'anneau
    // dans le sens des aiguilles d'une montre.
    float cible = TAU * 0.25 - uRepere * TAU;
    vec2 perle = vec2(cos(cible), sin(cible)) * uRayon;
    float e = length(vUv - perle);
    couleur += uCoeur * (exp(-e / 0.012) * 5.0 + exp(-e / 0.05) * 0.9) * uGraduations;

    // Arc déjà parcouru : un peu plus vif.
    float parcours = fract((TAU * 0.25 - angle) / TAU);
    couleur += uCouleur * corps * step(parcours, uRepere) * 1.1 * uGraduations;
  }

  // Intérieur : une lueur rouge sombre, comme derrière une éclipse.
  float dedans = 1.0 - smoothstep(uRayon * 0.55, uRayon, r);
  couleur += uRouge * dedans * 0.07 * uInterne + uCouleur * exp(-max(uRayon - r, 0.0) * 16.0) * step(r, uRayon) * 0.07 * uInterne;

  // Fondu au bord du plan.
  couleur *= 1.0 - smoothstep(0.86, 1.0, r);
  gl_FragColor = vec4(couleur * uOpacite, 1.0);
}
`;
