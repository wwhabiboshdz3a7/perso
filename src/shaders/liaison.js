// Trait de constellation : un ruban fin, toujours face à la caméra, tendu
// entre les deux étoiles de l'étoile double.

export const liaisonVertex = /* glsl */ `
attribute float aBout; // 0 : première étoile, 1 : seconde
attribute float aCote; // -1 ou +1 : de part et d'autre du trait
uniform vec3 uA;
uniform vec3 uB;
uniform float uLargeur; // demi-largeur en pixels
uniform vec2 uCadre;    // taille du rendu en pixels
varying float vLong;
varying float vTravers;
varying float vPixels;

void main() {
  vec4 a = projectionMatrix * viewMatrix * vec4(uA, 1.0);
  vec4 b = projectionMatrix * viewMatrix * vec4(uB, 1.0);
  vec2 ea = a.xy / a.w * uCadre * 0.5;
  vec2 eb = b.xy / b.w * uCadre * 0.5;
  vec2 direction = eb - ea;
  float longueur = max(length(direction), 1e-3);
  vec2 travers = vec2(-direction.y, direction.x) / longueur;
  vec4 clip = mix(a, b, aBout);
  clip.xy += travers * aCote * uLargeur / (uCadre * 0.5) * clip.w;
  vLong = aBout;
  vTravers = aCote;
  vPixels = longueur;
  gl_Position = clip;
}
`;

export const liaisonFragment = /* glsl */ `
precision highp float;
uniform vec3 uCouleur;
uniform float uOpacite;
uniform float uTemps;
varying float vLong;
varying float vTravers;
varying float vPixels;
void main() {
  float profil = 1.0 - smoothstep(0.25, 1.0, abs(vTravers));
  // Tirets réguliers qui glissent lentement d'une étoile vers l'autre.
  float motif = fract(vLong * vPixels / 14.0 - uTemps * 0.35);
  float tirets = smoothstep(0.0, 0.12, motif) * (1.0 - smoothstep(0.55, 0.67, motif));
  // Le trait s'efface en touchant les étoiles.
  float bouts = smoothstep(0.0, 0.08, vLong) * (1.0 - smoothstep(0.92, 1.0, vLong));
  gl_FragColor = vec4(uCouleur * profil * tirets * bouts * uOpacite, 1.0);
}
`;
