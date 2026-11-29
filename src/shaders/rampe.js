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
