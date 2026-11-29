// Fluide visqueux : passes de la simulation (méthode des fluides stables), le
// tourbillon du trou noir qui enroule la matière et l'avale, et la passe de
// composition qui lui donne son aspect de matière épaisse (miel, lave).
//
// Conventions :
//   - la vitesse est stockée en « hauteurs d'écran par seconde » (canaux rg) ;
//   - la teinture est une chaleur scalaire (canal r), colorée à la composition ;
//   - `uTexel` est la taille d'une cellule en coordonnées de texture ;
//   - la grille a des cellules carrées à l'écran (largeur = hauteur × format).
import { RAMPE } from './rampe.js';

export const NB_ECLATS = 8; // injections traitées par passe

export const pleinEcranVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

// Advection : chaque cellule va chercher la valeur qui se trouvait en amont du
// courant un instant plus tôt (schéma semi-lagrangien, stable quel que soit le pas).
export const advectionFragment = /* glsl */ `
precision highp float;
uniform sampler2D uVitesse;
uniform sampler2D uSource;
uniform float uPas;
uniform float uAspect;
uniform float uPersistance; // facteur d'amortissement appliqué sur ce pas
varying vec2 vUv;
void main() {
  vec2 vitesse = texture2D(uVitesse, vUv).xy;
  vec2 amont = vUv - vitesse * uPas * vec2(1.0 / uAspect, 1.0);
  gl_FragColor = texture2D(uSource, amont) * uPersistance;
}
`;

// Injection : ajoute des taches gaussiennes (force ou chaleur) au champ.
export const injectionFragment = /* glsl */ `
precision highp float;
#define NB ${NB_ECLATS}
uniform sampler2D uSource;
uniform float uAspect;
uniform int uNombre;
uniform vec4 uPoints[NB];  // xy : position (0 → 1), z : rayon (hauteurs d'écran)
uniform vec4 uValeurs[NB]; // valeur ajoutée au centre de la tache
uniform float uPlafond;    // valeur maximale par canal (0 : sans plafond)
varying vec2 vUv;
void main() {
  vec4 champ = texture2D(uSource, vUv);
  for (int i = 0; i < NB; i++) {
    if (i >= uNombre) break;
    vec2 ecart = (vUv - uPoints[i].xy) * vec2(uAspect, 1.0);
    float tache = exp(-dot(ecart, ecart) / (uPoints[i].z * uPoints[i].z));
    champ += uValeurs[i] * tache;
  }
  if (uPlafond > 0.0) champ = min(champ, vec4(uPlafond));
  gl_FragColor = champ;
}
`;

// Diffusion visqueuse : une itération de Jacobi du système implicite
// (I - ν·dt·∇²) u = u₀. Plus la viscosité est forte, plus la vitesse s'étale
// vers les cellules voisines : le fluide devient épais et ne tourbillonne plus.
export const diffusionFragment = /* glsl */ `
precision highp float;
uniform sampler2D uCourant; // itération précédente
uniform sampler2D uDepart;  // champ avant diffusion (u₀)
uniform vec2 uTexel;
uniform float uAlpha;       // ν · dt / h²
varying vec2 vUv;
void main() {
  vec2 gauche = texture2D(uCourant, vUv - vec2(uTexel.x, 0.0)).xy;
  vec2 droite = texture2D(uCourant, vUv + vec2(uTexel.x, 0.0)).xy;
  vec2 bas = texture2D(uCourant, vUv - vec2(0.0, uTexel.y)).xy;
  vec2 haut = texture2D(uCourant, vUv + vec2(0.0, uTexel.y)).xy;
  vec2 depart = texture2D(uDepart, vUv).xy;
  gl_FragColor = vec4((depart + uAlpha * (gauche + droite + bas + haut)) / (1.0 + 4.0 * uAlpha), 0.0, 1.0);
}
`;

// Divergence du champ de vitesse (ce qui « gonfle » ou « se creuse »).
export const divergenceFragment = /* glsl */ `
precision highp float;
uniform sampler2D uVitesse;
uniform vec2 uTexel;
varying vec2 vUv;
void main() {
  float gauche = texture2D(uVitesse, vUv - vec2(uTexel.x, 0.0)).x;
  float droite = texture2D(uVitesse, vUv + vec2(uTexel.x, 0.0)).x;
  float bas = texture2D(uVitesse, vUv - vec2(0.0, uTexel.y)).y;
  float haut = texture2D(uVitesse, vUv + vec2(0.0, uTexel.y)).y;
  gl_FragColor = vec4(0.5 * (droite - gauche + haut - bas), 0.0, 0.0, 1.0);
}
`;

// Pression : une itération de Jacobi de l'équation de Poisson ∇²p = div(u).
export const pressionFragment = /* glsl */ `
precision highp float;
uniform sampler2D uPression;
uniform sampler2D uDivergence;
uniform vec2 uTexel;
varying vec2 vUv;
void main() {
  float gauche = texture2D(uPression, vUv - vec2(uTexel.x, 0.0)).x;
  float droite = texture2D(uPression, vUv + vec2(uTexel.x, 0.0)).x;
  float bas = texture2D(uPression, vUv - vec2(0.0, uTexel.y)).x;
  float haut = texture2D(uPression, vUv + vec2(0.0, uTexel.y)).x;
  float divergence = texture2D(uDivergence, vUv).x;
  gl_FragColor = vec4((gauche + droite + bas + haut - divergence) * 0.25, 0.0, 0.0, 1.0);
}
`;

// Projection : on retire le gradient de pression. Le champ devient
// incompressible : la matière s'écoule sans se comprimer.
export const projectionFragment = /* glsl */ `
precision highp float;
uniform sampler2D uVitesse;
uniform sampler2D uPression;
uniform vec2 uTexel;
uniform float uPersistance;
varying vec2 vUv;
void main() {
  float gauche = texture2D(uPression, vUv - vec2(uTexel.x, 0.0)).x;
  float droite = texture2D(uPression, vUv + vec2(uTexel.x, 0.0)).x;
  float bas = texture2D(uPression, vUv - vec2(0.0, uTexel.y)).x;
  float haut = texture2D(uPression, vUv + vec2(0.0, uTexel.y)).x;
  vec2 vitesse = texture2D(uVitesse, vUv).xy - 0.5 * vec2(droite - gauche, haut - bas);
  // Parois : la vitesse s'annule en approchant des bords de l'écran.
  vec2 bord = smoothstep(vec2(0.0), uTexel * 3.0, vUv) * smoothstep(vec2(0.0), uTexel * 3.0, 1.0 - vUv);
  gl_FragColor = vec4(vitesse * uPersistance * bord.x * bord.y, 0.0, 1.0);
}
`;

// Tourbillon du trou noir : autour de son centre à l'écran, la vitesse est
// ramenée vers une rotation dans le plan du disque (vu de biais : une ellipse),
// avec une lente chute vers l'horizon. La matière injectée s'y enroule.
export const tourbillonFragment = /* glsl */ `
precision highp float;
uniform sampler2D uVitesse;
uniform vec2 uCentre;      // centre du trou noir (0 → 1)
uniform float uAspect;
uniform float uRs;         // rayon de l'horizon, en hauteurs d'écran
uniform float uAplati;     // aplatissement du disque vu de biais (1 = de face)
uniform vec2 uAxe;         // grand axe de l'ellipse à l'écran (cos, sin)
uniform float uTourbillon; // vitesse de rotation à 3 rayons de l'horizon (hauteurs d'écran / s)
uniform float uChute;      // vitesse de chute, même unité
uniform float uPortee;     // rayon d'influence, en rayons de l'horizon
uniform float uPrise;      // part de la vitesse remplacée à chaque pas (0 → 1)
varying vec2 vUv;
void main() {
  vec2 v = texture2D(uVitesse, vUv).xy;
  vec2 e = (vUv - uCentre) * vec2(uAspect, 1.0);
  vec2 normale = vec2(-uAxe.y, uAxe.x);
  // Repère du disque « déplié » : l'ellipse redevient un cercle.
  vec2 q = vec2(dot(e, uAxe), dot(e, normale) / max(uAplati, 0.08));
  float l = max(length(q), 1e-5);
  float r = l / uRs;
  vec2 radial = q / l;
  vec2 tangente = vec2(radial.y, -radial.x);
  float loi = pow(max(r, 2.0) / 3.0, -0.5);
  vec2 cibleQ = tangente * uTourbillon * loi - radial * uChute * loi;
  cibleQ.y *= max(uAplati, 0.08);
  vec2 cible = cibleQ.x * uAxe + cibleQ.y * normale;
  float zone = (1.0 - smoothstep(uPortee * 0.55, uPortee, r)) * smoothstep(0.6, 2.2, r);
  gl_FragColor = vec4(mix(v, cible, uPrise * zone), 0.0, 1.0);
}
`;

// Puits : la matière qui atteint l'ombre du trou noir disparaît.
export const puitsFragment = /* glsl */ `
precision highp float;
uniform sampler2D uSource;
uniform vec2 uCentre;
uniform float uAspect;
uniform float uOmbre;      // rayon de l'ombre, en hauteurs d'écran
uniform float uAvale;      // part avalée à chaque pas, au centre
varying vec2 vUv;
void main() {
  vec2 e = (vUv - uCentre) * vec2(uAspect, 1.0);
  float dedans = 1.0 - smoothstep(uOmbre * 0.7, uOmbre * 1.05, length(e));
  gl_FragColor = texture2D(uSource, vUv) * (1.0 - uAvale * dedans);
}
`;

export const effacementFragment = /* glsl */ `
precision highp float;
uniform sampler2D uSource;
uniform float uFacteur;
varying vec2 vUv;
void main() {
  gl_FragColor = texture2D(uSource, vUv) * uFacteur;
}
`;

// Composition : la chaleur devient une matière incandescente. Un seuil doux lui
// donne des bords de goutte, le relief de sa densité accroche un reflet :
// on lit une lave ou un miel qui coule, pas une fumée. Les cœurs les plus
// chauds tirent vers le blanc doré, les bords refroidis vers le rouge profond.
export const compositionVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

export const compositionFragment = /* glsl */ `
precision highp float;
uniform sampler2D uTeinture;
uniform vec2 uTexel;
uniform float uIntensite;
varying vec2 vUv;

${RAMPE}

float chaleur(vec2 uv) {
  return texture2D(uTeinture, uv).r;
}

void main() {
  float centre = chaleur(vUv);
  float gauche = chaleur(vUv - vec2(uTexel.x, 0.0));
  float droite = chaleur(vUv + vec2(uTexel.x, 0.0));
  float bas = chaleur(vUv - vec2(0.0, uTexel.y));
  float haut = chaleur(vUv + vec2(0.0, uTexel.y));

  // Matière : en dessous du seuil, rien ; au-dessus, un volume plein.
  float matiere = smoothstep(0.05, 0.22, centre);

  // Relief : la densité sert de hauteur, sa pente donne une normale.
  vec3 normale = normalize(vec3((gauche - droite) * 6.0, (bas - haut) * 6.0, 1.0));
  vec3 lumiere = normalize(vec3(-0.4, 0.6, 0.7));
  float diffus = clamp(dot(normale, lumiere), 0.0, 1.0);
  float reflet = pow(clamp(dot(reflect(-lumiere, normale), vec3(0.0, 0.0, 1.0)), 0.0, 1.0), 18.0);

  // La matière est chaude au cœur de la coulée, plus froide sur ses bords.
  float temperature = clamp(centre * 0.75, 0.0, 1.0);
  vec3 couleur = rampe(temperature * (0.7 + 0.3 * diffus)) * (0.35 + 2.2 * temperature * temperature);
  float presence = matiere * (0.3 + 0.7 * smoothstep(0.06, 0.4, temperature));
  couleur *= presence;

  // Liseré : le bord de la goutte est plus vif, comme une tension de surface.
  float bord = matiere * (1.0 - matiere) * 4.0;
  couleur += uOrange * bord * 0.25 * (0.3 + 0.7 * temperature);
  couleur += uCoeur * reflet * presence * (0.35 + 0.9 * temperature);

  gl_FragColor = vec4(couleur * uIntensite, 1.0);
}
`;
