// Lentille gravitationnelle : la marche de rayons qui dessine le trou noir.
//
// Pour chaque pixel, on lance un rayon depuis la caméra et on le fait avancer
// pas à pas dans le champ de gravité. L'accélération est celle des rayons
// lumineux autour d'une masse de Schwarzschild, écrite en coordonnées
// cartésiennes : a = −1,5 · Rs · h² · r / |r|⁵, où h = |r × v| (moment
// cinétique du rayon). Elle reproduit l'ombre (rayon 2,6 Rs), l'anneau de
// photons et l'image de l'arrière du disque, rabattue au-dessus et en dessous
// de l'ombre.
//
// Repère local : le plan du disque est y = 0, l'unité est le rayon de
// l'horizon (Rs) du trou noir de masse 1. Un ou deux corps (`uCorpsA`,
// `uCorpsB` : position, masse).
//
// Économies :
//   - on ne marche qu'à l'intérieur d'une sphère d'influence ; au-delà, la
//     déviation restante est calculée d'un coup (formule exacte pour cette loi) ;
//   - pas adaptatifs : longs loin du trou noir, courts près de l'horizon ;
//   - le nombre de pas et la résolution dépendent du palier de qualité.
import { RAMPE } from './rampe.js';

export const PAS_MAX = 140;

export const lentilleVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

export const lentilleFragment = /* glsl */ `
precision highp float;
#define PAS_MAX ${PAS_MAX}

uniform mat4 uProjInv;      // inverse de la projection (avec le décalage d'objectif)
uniform mat4 uCamMonde;     // caméra → monde
uniform vec3 uCamPos;
uniform mat3 uVersLocal;    // monde → repère du disque
uniform mat3 uVersMonde;    // repère du disque → monde
uniform vec3 uCentre;       // centre du système, dans le monde
uniform float uEchelle;     // unités de scène par unité locale
uniform vec4 uCorpsA;       // position locale, masse
uniform vec4 uCorpsB;
uniform float uRayonA;      // rayon extérieur de chaque disque, en rayons de son horizon
uniform float uRayonB;
uniform int uPas;           // nombre de pas au plus (palier de qualité)
uniform float uFinesse;     // longueur d'un pas, en fraction de la distance au corps le plus proche
uniform float uTour;        // temps propre du disque (accéléré par le défilement)
uniform float uDisque;      // luminosité du disque
uniform float uAnneauEclat;
uniform float uEtoiles;
uniform float uAllumage;
uniform float uPixel;       // taille d'un pixel du rendu, en unités locales, à la distance du trou noir
uniform vec2 uOnde;         // onde d'événement : rayon (unités locales), intensité
uniform vec2 uSpirale;      // ondes de l'approche : amplitude, phase orbitale
uniform sampler2D uBruit;   // bruit périodique (voir textureBruit.js)
uniform vec3 uAnneau;
uniform vec3 uEncre;
uniform vec3 uGris;
uniform vec3 uFond;
varying vec2 vUv;

${RAMPE}

const float OMBRE = 2.598;   // rayon critique : 3√3 / 2 rayons de l'horizon
const float ISCO = 3.0;      // bord intérieur du disque : dernière orbite stable

vec3 hachage(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx);
}

// Champ d'étoiles discret : deux couches (rares et vives, nombreuses et faibles),
// ivoire et gris lune. Il est lu dans la direction d'arrivée du rayon : près de
// l'horizon, il se déforme avec la lentille.
vec3 champEtoiles(vec3 d) {
  vec3 c = vec3(0.0);
  for (int k = 0; k < 2; k++) {
    float n = k == 0 ? 55.0 : 140.0;
    vec3 p = d * n;
    vec3 cellule = floor(p);
    vec3 h = hachage(cellule + float(k) * 41.0);
    float seuil = k == 0 ? 0.9 : 0.78;
    if (h.x > seuil) {
      vec3 centre = cellule + 0.3 + 0.4 * hachage(cellule + 7.3);
      float e = length(p - centre);
      float eclat = (h.x - seuil) / (1.0 - seuil);
      float taille = k == 0 ? 0.075 : 0.07;
      vec3 teinte = mix(uGris, uEncre, h.y * h.y);
      c += teinte * eclat * eclat * exp(-e * e / (taille * taille)) * (k == 0 ? 2.0 : 0.65);
    }
  }
  return c;
}

// Déviation subie hors de la sphère d'influence (une branche du trajet), pour
// un rayon de paramètre d'impact b : intégrale exacte de la même loi.
float devExterieure(float b, float R, float m) {
  float s = sqrt(max(R * R - b * b, 0.0));
  return 0.5 * m / max(b, 1e-3) * (2.0 - s * (2.0 * s * s + 3.0 * b * b) / (R * R * R));
}

// Tourne la direction d vers le centre (x : un point du rayon, relatif au centre).
vec3 devier(vec3 d, vec3 x, float angle) {
  vec3 perp = x - dot(x, d) * d;
  float l = length(perp);
  if (l < 1e-5) return d;
  return normalize(d * cos(angle) - perp / l * sin(angle));
}

// Matière du disque au point q du plan, pour un corps et son rayon extérieur.
// Retourne la lumière émise (rgb) et l'opacité (a).
vec4 matiere(vec3 q, vec3 v, vec4 corps, float rayonExt) {
  if (corps.w <= 0.0) return vec4(0.0);
  vec2 xz = (q.xz - corps.xz) / corps.w; // en rayons de l'horizon de ce corps
  float r = length(xz);
  if (r < ISCO * 0.9 || r > rayonExt) return vec4(0.0);
  float phi = atan(xz.y, xz.x);

  // Rotation différentielle (Kepler) : l'intérieur tourne plus vite. Le bruit
  // est transporté par cette rotation sur deux phases décalées : le motif
  // s'étire en spirales, puis se renouvelle avant d'être trop cisaillé.
  float omega = 1.2 * pow(r / ISCO, -1.5);
  const float PERIODE = 5.5;
  float t1 = fract(uTour / PERIODE);
  float t2 = fract(uTour / PERIODE + 0.5);
  float w1 = 1.0 - abs(2.0 * t1 - 1.0);
  float lr = log(r);
  const float TOURS = 3.0 / 6.2831853; // le motif se répète trois fois autour du disque
  vec2 uv1 = vec2((phi - omega * t1 * PERIODE) * TOURS, lr * 0.95 + 0.13);
  vec2 uv2 = vec2((phi - omega * t2 * PERIODE) * TOURS + 0.5, lr * 0.95 + 0.61);
  vec4 n = mix(textureLod(uBruit, uv2, 0.0), textureLod(uBruit, uv1, 0.0), w1);
  // Détail fin : filaments étirés le long de l'orbite.
  vec4 f = mix(textureLod(uBruit, uv2 * vec2(2.0, 3.1) + 0.37, 0.0), textureLod(uBruit, uv1 * vec2(2.0, 3.1) + 0.11, 0.0), w1);
  float nuage = n.r * 0.6 + f.b * 0.4;
  float filaments = pow(clamp(n.g * 0.55 + f.g * 0.55, 0.0, 1.0), 4.0);
  float densite = mix(0.18, 1.0, smoothstep(0.34, 0.68, nuage));

  // Température : maximale au bord intérieur, elle décroît vers l'extérieur.
  float tc = pow(ISCO / r, 1.05);

  // Effet Doppler relativiste : le côté qui vient vers nous est plus vif et
  // plus chaud, l'autre plus sombre et plus rouge. S'y ajoute le décalage
  // gravitationnel près de l'horizon.
  vec3 tangente = vec3(-xz.y, 0.0, xz.x) / r;
  float beta = min(sqrt(0.5 / r), 0.6);
  float gamma = inversesqrt(1.0 - beta * beta);
  float doppler = 1.0 / (gamma * (1.0 - beta * dot(tangente, -v)));
  float g = clamp(doppler * sqrt(max(1.0 - 1.0 / r, 0.0)), 0.2, 2.2);
  float temperature = clamp(tc * mix(1.0, g, 0.6), 0.0, 1.0);
  vec3 couleur = rampe(temperature);
  float intensite = pow(g, 2.4) * (0.07 + 1.45 * pow(tc, 2.4));

  // Bords : le bord intérieur est net, la matière se perd dans le vide à l'extérieur.
  float bordInt = smoothstep(ISCO * 0.9, ISCO * 1.12, r);
  float bordExt = 1.0 - smoothstep(rayonExt * 0.4, rayonExt, r);
  // Allumage : le disque s'embrase du bord intérieur vers l'extérieur.
  float front = ISCO + (rayonExt + 3.0) * uAllumage;
  float allume = 1.0 - smoothstep(front - 2.5, front, r);
  float presence = bordInt * bordExt * allume;

  vec3 emission = couleur * intensite * densite * (1.0 + 1.8 * filaments) * presence * uDisque;
  float alpha = clamp(presence * (0.3 + 0.62 * densite) * (0.4 + 0.6 * tc), 0.0, 0.94);
  return vec4(emission, alpha);
}

// Anneau de photons : la lumière qui a frôlé la sphère des photons forme un
// cercle fin et brillant au bord de l'ombre (le halo de la marque).
vec3 anneauPhotons(vec3 o, vec3 d, vec4 corps) {
  if (corps.w <= 0.0) return vec3(0.0);
  vec3 x = o - corps.xyz;
  vec3 perp = x - dot(x, d) * d;
  float b = length(perp) / corps.w;
  float ecart = b - OMBRE;
  float l = max(0.04, uPixel * 1.25 / corps.w);
  float fin = exp(-ecart * ecart / (l * l));
  float lueur = ecart > 0.0 ? exp(-ecart / 0.4) * 0.2 : exp(ecart / 0.1) * 0.25;
  // Le côté qui vient vers nous brille un peu plus, comme le disque.
  vec3 cote = cross(vec3(0.0, 1.0, 0.0), -d);
  float asym = length(cote) > 1e-3 && length(perp) > 1e-4 ? dot(normalize(perp), normalize(cote)) : 0.0;
  float eclat = 1.0 + 0.4 * asym;
  return (mix(uAnneau, uCoeur, 0.55) * fin * 2.2 + uAnneau * lueur) * eclat;
}

void main() {
  // Rayon issu de la caméra, dans le monde puis dans le repère du disque.
  vec4 cible = uProjInv * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
  vec3 dirVue = normalize(cible.xyz / cible.w);
  vec3 dirMonde = normalize((uCamMonde * vec4(dirVue, 0.0)).xyz);
  float masse = uCorpsA.w + uCorpsB.w;
  if (masse < 0.004) {
    gl_FragColor = vec4(uFond + champEtoiles(dirMonde) * uEtoiles, 1.0);
    return;
  }
  vec3 o = uVersLocal * (uCamPos - uCentre) / uEchelle;
  vec3 d = normalize(uVersLocal * dirMonde);
  vec3 cm = (uCorpsA.xyz * uCorpsA.w + uCorpsB.xyz * uCorpsB.w) / masse;

  // Ondes gravitationnelles : l'espace ondule autour du système. Le rayon est
  // légèrement décalé, et l'image (étoiles, disque, anneau) avec lui.
  // Les crêtes de l'onde s'éclairent à peine : on voit l'espace onduler.
  vec3 perp0 = (o - cm) - dot(o - cm, d) * d;
  float b0 = length(perp0);
  float vague = 0.0;   // crêtes de l'onde de fusion
  float spirale = 0.0; // crêtes de la spirale de l'approche
  if (b0 > 1e-4 && (uOnde.y > 0.001 || uSpirale.x > 0.0001)) {
    vec3 u = perp0 / b0;
    // Onde d'événement (allumage, fusion) : un train de fronts qui s'éloigne.
    float e = (b0 - uOnde.x) / 2.4;
    float enveloppe = uOnde.y * exp(-e * e);
    float crete = sin((b0 - uOnde.x) * 1.9);
    float decalage = 0.75 * enveloppe * crete;
    vague += enveloppe * pow(max(crete, 0.0), 4.0);
    // Pendant l'approche : une spirale à deux bras qui tourne avec le couple et
    // s'éloigne de lui (la fréquence de l'onde est le double de celle de l'orbite).
    float angle = atan(u.z, u.x);
    float bras = sin(b0 * 1.1 + 2.0 * (angle - uSpirale.y));
    float portee = smoothstep(1.0, 4.0, b0) * exp(-b0 * 0.04);
    decalage += uSpirale.x * bras * portee;
    spirale += uSpirale.x * pow(max(bras, 0.0), 8.0) * portee;
    o += u * decalage;
  }

  // Sphère d'influence : elle contient les disques ; au-delà, la gravité ne fait
  // presque plus que dévier les étoiles.
  float R = max(max(length(uCorpsA.xyz - cm) + uRayonA * uCorpsA.w, length(uCorpsB.xyz - cm) + uRayonB * uCorpsB.w), 8.0 * masse) + 1.5;

  vec3 couleur = vec3(0.0);
  float trans = 1.0;
  bool englouti = false;
  vec3 dirFinale = d;

  vec3 x0 = o - cm;
  float bo = dot(x0, d);
  float c = dot(x0, x0) - R * R;
  float disc = bo * bo - c;
  float bImpact = length(x0 - bo * d);
  if (disc <= 0.0 || -bo + sqrt(max(disc, 0.0)) <= 0.0) {
    // Le rayon passe au large : sa déviation se calcule d'un coup (2 Rs / b).
    dirFinale = devier(d, x0, min(2.0 * masse / max(bImpact, 1e-3), 0.6));
  } else {
    vec3 p;
    vec3 v = d;
    if (c > 0.0) {
      // Caméra hors de la sphère : on part du point d'entrée, après la déviation
      // subie pour l'atteindre.
      p = x0 + d * (-bo - sqrt(disc));
      v = devier(d, p, devExterieure(bImpact, R, masse));
    } else {
      p = x0;
    }
    p += cm;

    for (int i = 0; i < PAS_MAX; i++) {
      if (i >= uPas) break;
      vec3 ra = p - uCorpsA.xyz;
      float da = length(ra);
      if (da < uCorpsA.w) { englouti = true; break; }
      vec3 ha = cross(ra, v);
      float da2 = da * da;
      vec3 acc = -1.5 * uCorpsA.w * dot(ha, ha) * ra / (da2 * da2 * da);
      float proche = da;
      if (uCorpsB.w > 0.0) {
        vec3 rb = p - uCorpsB.xyz;
        float db = length(rb);
        if (db < uCorpsB.w) { englouti = true; break; }
        vec3 hb = cross(rb, v);
        float db2 = db * db;
        acc += -1.5 * uCorpsB.w * dot(hb, hb) * rb / (db2 * db2 * db);
        proche = min(proche, db);
      }
      float dt = clamp(uFinesse * proche, 0.015, 2.0);
      vec3 avant = p;
      v += acc * dt;
      p += v * dt;

      // Traversée du plan du disque.
      if (avant.y * p.y < 0.0) {
        vec3 q = mix(avant, p, avant.y / (avant.y - p.y));
        vec3 vn = normalize(v);
        vec4 m = matiere(q, vn, uCorpsA, uRayonA);
        if (uCorpsB.w > 0.0) {
          vec4 mb = matiere(q, vn, uCorpsB, uRayonB);
          m = vec4(m.rgb + mb.rgb, max(m.a, mb.a));
        }
        if (m.a > 0.0) {
          // À angle rasant, le rayon traverse plus de matière : le disque s'épaissit.
          float rasant = min(1.0 / max(abs(vn.y), 0.08), 2.2);
          float alpha = 1.0 - pow(1.0 - m.a, rasant);
          couleur += trans * m.rgb * (alpha / m.a);
          trans *= 1.0 - alpha;
          if (trans < 0.015) break;
        }
      }

      vec3 xc = p - cm;
      if (dot(xc, xc) > R * R && dot(xc, v) > 0.0) break;
    }
    if (!englouti) {
      vec3 vn = normalize(v);
      vec3 xc = p - cm;
      dirFinale = devier(vn, xc, devExterieure(length(xc - dot(xc, vn) * vn), R, masse));
    }
  }

  vec3 ciel = englouti ? vec3(0.0) : uFond + champEtoiles(uVersMonde * dirFinale) * uEtoiles;
  vec3 anneau = (anneauPhotons(o, d, uCorpsA) + anneauPhotons(o, d, uCorpsB)) * uAnneauEclat;
  gl_FragColor = vec4(couleur + trans * (ciel + anneau + uAnneau * (vague * 0.14 + spirale * 0.035)), 1.0);
}
`;

// Composition : le rendu de la lentille (résolution réduite) est étiré sur tout l'écran.
export const compositionLentilleVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

export const compositionLentilleFragment = /* glsl */ `
precision highp float;
uniform sampler2D uImage;
varying vec2 vUv;
void main() {
  gl_FragColor = vec4(texture2D(uImage, vUv).rgb, 1.0);
}
`;
