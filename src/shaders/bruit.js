// Bruit simplex 3D et bruit fractal avec déformation de domaine (GLSL).
// Le nombre d'octaves vient de la constante OCTAVES, définie par le palier de qualité.

export const BRUIT = /* glsl */ `
vec3 gradient(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return -1.0 + 2.0 * fract((p.xxy + p.yxx) * p.zyx);
}

// Bruit simplex : grille de tétraèdres, quatre contributions par point.
float simplex(vec3 p) {
  const float F = 1.0 / 3.0;
  const float G = 1.0 / 6.0;
  vec3 cellule = floor(p + dot(p, vec3(F)));
  vec3 x0 = p - cellule + dot(cellule, vec3(G));
  vec3 e = step(vec3(0.0), x0 - x0.yzx);
  vec3 i1 = e * (1.0 - e.zxy);
  vec3 i2 = 1.0 - e.zxy * (1.0 - e);
  vec3 x1 = x0 - i1 + G;
  vec3 x2 = x0 - i2 + 2.0 * G;
  vec3 x3 = x0 - 1.0 + 3.0 * G;
  vec4 poids = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  poids *= poids;
  poids *= poids;
  vec4 valeurs = vec4(
    dot(gradient(cellule), x0),
    dot(gradient(cellule + i1), x1),
    dot(gradient(cellule + i2), x2),
    dot(gradient(cellule + 1.0), x3)
  );
  return dot(valeurs, poids) * 52.0;
}

#ifndef OCTAVES
#define OCTAVES 3
#endif

// Bruit fractal : somme d'octaves de plus en plus fines.
float fractal(vec3 p) {
  float somme = 0.0;
  float amplitude = 0.5;
  for (int i = 0; i < OCTAVES; i++) {
    somme += amplitude * simplex(p);
    p = p * 2.03 + vec3(1.7, 9.2, 3.1);
    amplitude *= 0.5;
  }
  return somme;
}

// Déformation de domaine : le bruit est échantillonné à travers un autre bruit,
// ce qui donne des volutes épaisses qui s'étirent comme une matière visqueuse.
float volutes(vec3 p, float t) {
  vec3 q = vec3(
    fractal(p + vec3(0.0, 0.0, t)),
    fractal(p + vec3(5.2, 1.3, -t)),
    fractal(p + vec3(-3.1, 7.7, t * 0.7))
  );
  return fractal(p + 1.7 * q + vec3(0.0, t * 0.6, 0.0));
}
`;

// Rampe incandescente : rouge profond → orange → ambre → cœur blanc doré.
// Les quatre couleurs viennent de la marque (uniformes).
export const RAMPE = /* glsl */ `
uniform vec3 uRouge;
uniform vec3 uOrange;
uniform vec3 uAmbre;
uniform vec3 uCoeur;

vec3 rampe(float chaleur) {
  chaleur = clamp(chaleur, 0.0, 1.0);
  vec3 c = mix(uRouge, uOrange, smoothstep(0.0, 0.38, chaleur));
  c = mix(c, uAmbre, smoothstep(0.3, 0.64, chaleur));
  c = mix(c, uCoeur, smoothstep(0.58, 0.92, chaleur));
  return c;
}
`;
