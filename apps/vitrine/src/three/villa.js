// Maquette de la villa : servie en direct sur la vitrine (WebGL) et rendue hors ligne pour les images de secours.
// D'après les photos de la maison : maison à étage enduite de blanc, rez-de-chaussée anthracite, toit de tuiles
// en croupe, balcon à garde-corps noir, store banne sur la terrasse en bois ; aile basse en pierre avec garage ;
// studio indépendant bardé de bois au fond du jardin ; piscine en pierre grise avec bassin surélevé en cascade
// spa et pataugeoire ; cèdres, pins, oliviers en pot. Intérieur : parquet chêne clair, canapé d'angle blanc, fauteuil rouge,
// cuisine vert olive à îlot, escalier blanc. Les cotes sont estimées à l'œil : maquette d'intention, signalée comme telle.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const C = {
  plaster: 0xf1ece2, ipe: 0x7d4f33, ipeDark: 0x4e3020, glass: 0x0f1416, frame: 0x16191b, pool: 0x0d2a2e,
  coping: 0xe7e0d3, cypress: 0x3d4a36, olive: 0x7f8a68, cedar: 0x55634c, trunk: 0x5d4a3a, gravel: 0xd8d0c0,
  stone: 0xe3dbcc, oak: 0xc9a57a, render: 0x3b3d40, tile: 0xb4613b, poolStone: 0x8f9396, sage: 0x66704f, linen: 0xe8e1d4, charcoal: 0x2b2c2e, brass: 0xc79a4e, navy: 0x15233b,
};

// ---------------------------------------------------------------- outils
let seed = 11;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const s = (t) => t * t * (3 - 2 * t);
  const u = s(xf), v = s(yf), w = s(zf);
  const l = (a, b, t) => a + (b - a) * t;
  const c = (i, j, k) => hash(xi + i, yi + j, zi + k);
  return l(l(l(c(0, 0, 0), c(1, 0, 0), u), l(c(0, 1, 0), c(1, 1, 0), u), v), l(l(c(0, 0, 1), c(1, 0, 1), u), l(c(0, 1, 1), c(1, 1, 1), u), v), w);
}

/** Texture de bruit doux (enduit, pierre, sol), pour casser l'aplat numérique. */
function noiseTex(base, spread, repeat = 4, tiles = 0) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d');
  const col = new THREE.Color(base);
  const img = x.createImageData(256, 256);
  for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) {
    const n = (noise3(i / 18, j / 18, 1) * 0.6 + noise3(i / 5, j / 5, 7) * 0.4 - 0.5) * spread;
    const k = (j * 256 + i) * 4;
    img.data[k] = Math.max(0, Math.min(255, col.r * 255 * (1 + n)));
    img.data[k + 1] = Math.max(0, Math.min(255, col.g * 255 * (1 + n)));
    img.data[k + 2] = Math.max(0, Math.min(255, col.b * 255 * (1 + n)));
    img.data[k + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  if (tiles) { x.strokeStyle = 'rgba(0,0,0,.10)'; x.lineWidth = 2; for (let i = 0; i <= 256; i += 256 / tiles) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 256); x.moveTo(0, i); x.lineTo(256, i); x.stroke(); } }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...o });

function box(w, h, d, m, x, y, z, round = 0.03) {
  const g = round ? new RoundedBoxGeometry(w, h, d, 2, Math.min(round, w / 3, h / 3, d / 3)) : new THREE.BoxGeometry(w, h, d);
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y + h / 2, z);
  o.castShadow = o.receiveShadow = true;
  return o;
}
/** Pavé donné par ses bornes (murs, pièces de façade). */
const slab = (x0, x1, y0, y1, z0, z1, m, round = 0) => box(x1 - x0, y1 - y0, z1 - z0, m, (x0 + x1) / 2, y0, (z0 + z1) / 2, round);

/** Masse de feuillage : icosphère déformée par du bruit, teintes légèrement variées. */
function blob(r, sx, sy, sz, ox, oy, oz, amp, shade) {
  let g = new THREE.IcosahedronGeometry(r, 3);
  g.deleteAttribute('normal'); g.deleteAttribute('uv');
  g = mergeVertices(g);
  const p = g.attributes.position, col = [];
  const k = rnd() * 50;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = noise3(x * 2.2 + k, y * 2.2, z * 2.2) * 0.65 + noise3(x * 6 + k, y * 6, z * 6) * 0.35;
    const f = 1 + amp * (n - 0.5) * 2;
    p.setXYZ(i, x * f * sx + ox, y * f * sy + oy, z * f * sz + oz);
    const v = shade * (0.82 + n * 0.36) * (0.85 + 0.15 * Math.max(0, y / r));
    col.push(v, v, v);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
const leafMat = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.95, vertexColors: true });
function foliage(geos, m) {
  const o = new THREE.Mesh(mergeGeometries(geos), m);
  o.castShadow = o.receiveShadow = true;
  return o;
}

// ---------------------------------------------------------------- végétation
function cypress(x, z, h, m) {
  const g = new THREE.Group();
  g.add(box(0.14, 0.6, 0.14, m.trunk, 0, 0, 0, 0));
  const parts = [];
  const R = 0.36 * h / 5;
  for (let i = 0; i < 11; i++) {
    const t = i / 10;
    const y = 0.4 + t * (h - 0.6);
    const r = R * Math.max(0.12, Math.sin(Math.PI * Math.pow(1 - t, 0.75) * 0.92 + 0.12)) * (0.92 + rnd() * 0.16);
    parts.push(blob(1, r, h / 9, r, (rnd() - 0.5) * 0.12, y, (rnd() - 0.5) * 0.12, 0.28, 0.9));
  }
  g.add(foliage(parts, m.cypress));
  g.position.set(x, 0, z);
  return g;
}

function olive(x, z, s, m) {
  // Tronc tordu en deux branches, houppier argenté en masses.
  const g = new THREE.Group();
  const trunk = (pts, r) => { const t = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 16, r, 8), m.trunk); t.castShadow = true; return t; };
  g.add(trunk([[0, 0, 0], [0.15, 0.6, 0.05], [-0.05, 1.2, 0.1], [0.25, 1.7, 0.2]], 0.16 * s));
  g.add(trunk([[0.05, 1.0, 0.05], [-0.35, 1.5, -0.1], [-0.6, 1.9, -0.25]], 0.08 * s));
  const parts = [];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + rnd();
    parts.push(blob(1, 0.75 * s, 0.45 * s, 0.75 * s, Math.cos(a) * 0.7 * s, 2.0 * s + rnd() * 0.5 * s, Math.sin(a) * 0.7 * s, 0.35, 1));
  }
  parts.push(blob(1, 0.9 * s, 0.55 * s, 0.9 * s, 0, 2.5 * s, 0, 0.35, 1.05));
  g.add(foliage(parts, m.olive));
  g.position.set(x, 0, z);
  return g;
}

function cedar(x, z, m) {
  const g = new THREE.Group();
  g.add(box(0.4, 3.8, 0.4, m.trunk, 0, 0, 0, 0.05));
  const parts = [];
  for (const [r, y, n] of [[4.2, 1.9, 10], [3.5, 3.0, 9], [2.8, 4.0, 8], [2.0, 4.9, 6], [1.1, 5.7, 4]]) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd() * 0.6, d = r * (0.35 + rnd() * 0.45);
      parts.push(blob(1, r * (0.42 + rnd() * 0.2), 0.34 + rnd() * 0.16, r * (0.36 + rnd() * 0.18), Math.cos(a) * d, y + rnd() * 0.35, Math.sin(a) * d, 0.3, 0.95));
    }
  }
  g.add(foliage(parts, m.cedar));
  g.position.set(x, 0, z);
  return g;
}

/** Haie basse de lavandes ou de buis le long d'une ligne. */
function hedge(x0, z0, x1, z1, n, m, h = 0.45) {
  const parts = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    parts.push(blob(1, 0.32, h * 0.6, 0.32, x0 + (x1 - x0) * t + (rnd() - 0.5) * 0.1, h * 0.5, z0 + (z1 - z0) * t + (rnd() - 0.5) * 0.1, 0.3, 0.9));
  }
  return foliage(parts, m);
}

function pot(x, z, h, m, leaves) {
  const g = new THREE.Group();
  const p = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.5, 24), m.potMat);
  p.position.y = 0.25; p.castShadow = p.receiveShadow = true;
  g.add(p);
  const parts = [blob(1, 0.38, h * 0.35, 0.38, 0, 0.5 + h * 0.45, 0, 0.4, 1), blob(1, 0.3, h * 0.25, 0.3, 0.12, 0.5 + h * 0.85, -0.05, 0.4, 1.05)];
  g.add(foliage(parts, leaves));
  g.position.set(x, 0, z);
  return g;
}

/** Tuiles canal : rangs ondulés terre cuite, chaque tuile légèrement d'une autre teinte. */
function tileTex() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d');
  for (let row = 0; row < 8; row++) for (let col = 0; col < 16; col++) {
    const h = 18 + (hash(row, col, 3) - 0.5) * 8, l = 38 + (hash(col, row, 5) - 0.5) * 12;
    const g = x.createLinearGradient(col * 16, 0, col * 16 + 16, 0);
    g.addColorStop(0, `hsl(${h},48%,${l - 12}%)`); g.addColorStop(0.5, `hsl(${h},52%,${l + 6}%)`); g.addColorStop(1, `hsl(${h},48%,${l - 14}%)`);
    x.fillStyle = g; x.fillRect(col * 16, row * 32, 16, 32);
    x.fillStyle = 'rgba(30,12,4,.35)'; x.fillRect(col * 16, row * 32 + 28, 16, 4);
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
/** Parement de pierre sèche : moellons plats beiges et ocre, joints sombres. */
function stoneTex(scale = 1) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#4a4036'; x.fillRect(0, 0, 256, 256);
  let y = 0, k = 0;
  while (y < 256) {
    const hgt = 8 + hash(k, 1, 2) * 14; let px = -hash(k, 2, 3) * 30;
    while (px < 256) {
      const w = 22 + hash(k, px, 4) * 46, l = 52 + (hash(px, k, 6) - 0.5) * 26, hu = 28 + (hash(k, px, 7) - 0.5) * 16;
      x.fillStyle = `hsl(${hu},${22 + hash(px, k, 9) * 18}%,${l}%)`; x.fillRect(px + 1, y + 1, w - 2, hgt - 2);
      px += w; k++;
    }
    y += hgt;
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(scale, scale); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
/** Bardage de bois à lames horizontales. */
function cladTex() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d');
  for (let i = 0; i < 16; i++) {
    x.fillStyle = `hsl(${26 + (hash(i, 1, 1) - 0.5) * 8},${38 + hash(i, 2, 2) * 12}%,${44 + (hash(i, 3, 3) - 0.5) * 12}%)`;
    x.fillRect(0, i * 16, 256, 15); x.fillStyle = 'rgba(20,10,5,.45)'; x.fillRect(0, i * 16 + 15, 256, 1);
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/** Toit en croupe (quatre pans) sur un rectangle w × d, faîtage dans le sens le plus long. UV : tuiles suivant la pente. */
function hipRoof(w, d, h, m, x, y, z, over = 0.45) {
  const W = w + over * 2, D = d + over * 2, alongX = W >= D;
  const L = alongX ? W : D, S = alongX ? D : W, r = (L - S) / 2;
  const P = (a, b, c) => (alongX ? [a, c, b] : [b, c, a]);       // (long, court, hauteur) → (x, y, z)
  const A = P(-L / 2, -S / 2, 0), B = P(L / 2, -S / 2, 0), Cc = P(L / 2, S / 2, 0), Dd = P(-L / 2, S / 2, 0);
  const R1 = P(-r, 0, h), R2 = P(r, 0, h);
  const slope = Math.hypot(S / 2, h);
  const pos = [], uv = [];
  const tri = (a, b, c, ua, ub, uc) => { pos.push(...a, ...b, ...c); uv.push(...ua, ...ub, ...uc); };
  const sl = (k) => k * slope / (S / 2);
  // pans longs
  tri(Dd, Cc, R2, [-L / 2, 0], [L / 2, 0], [r, slope]); tri(Dd, R2, R1, [-L / 2, 0], [r, slope], [-r, slope]);
  tri(B, A, R1, [L / 2, 0], [-L / 2, 0], [-r, slope]); tri(B, R1, R2, [L / 2, 0], [-r, slope], [r, slope]);
  // croupes
  tri(A, Dd, R1, [-S / 2, 0], [S / 2, 0], [0, sl(S / 2)]); tri(Cc, B, R2, [S / 2, 0], [-S / 2, 0], [0, sl(S / 2)]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv.map((v, i) => (i % 2 ? v * 0.31 : v * 0.31)), 2));
  g.computeVertexNormals();
  const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true;
  const grp = new THREE.Group(); grp.add(o);
  // sous-face sombre (débord de toit vu d'en dessous)
  const soffit = new THREE.Mesh(new THREE.PlaneGeometry(alongX ? W : D, alongX ? D : W), m.soffit ?? m);
  soffit.rotation.x = Math.PI / 2; if (!alongX) soffit.rotation.z = Math.PI / 2; soffit.position.set(x, y - 0.01, z); grp.add(soffit);
  return grp;
}

/** Pin parasol : tronc haut et penché, houppier large et plat. */
function pine(x, z, h, m) {
  const g = new THREE.Group();
  const lean = (rnd() - 0.5) * 0.8;
  const t = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(lean * 0.4, h * 0.45, 0.1), new THREE.Vector3(lean, h * 0.78, 0)]), 12, 0.2, 8), m.trunk);
  t.castShadow = true; g.add(t);
  const parts = [];
  const R = h * 0.42;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + rnd() * 0.5, d = R * (0.2 + rnd() * 0.55);
    parts.push(blob(1, R * (0.35 + rnd() * 0.2), h * 0.07 + rnd() * h * 0.04, R * (0.35 + rnd() * 0.2), lean + Math.cos(a) * d, h * (0.8 + rnd() * 0.08), Math.sin(a) * d, 0.3, 0.95));
  }
  g.add(foliage(parts, m.pine));
  g.position.set(x, 0, z);
  return g;
}

/** Grand pot (blanc ou gris) avec un olivier taillé en boule. */
function potOlive(x, z, m, s = 0.6) {
  const g = new THREE.Group();
  const p = new THREE.Mesh(new THREE.CylinderGeometry(0.45 * s * 1.6, 0.32 * s * 1.6, 0.9 * s * 1.6, 28), m.whitePot);
  p.position.y = 0.45 * s * 1.6; p.castShadow = p.receiveShadow = true; g.add(p);
  const o = olive(0, 0, s, m); o.position.y = 0.8 * s * 1.6; g.add(o);
  g.position.set(x, 0, z);
  return g;
}

// ---------------------------------------------------------------- baies
function frameRect(x0, x1, y0, y1, z, m, axis = 'z', t = 0.07) {
  const g = new THREE.Group();
  if (axis === 'z') {
    g.add(slab(x0 - t, x1 + t, y0 - t, y0, z - 0.06, z + 0.06, m), slab(x0 - t, x1 + t, y1, y1 + t, z - 0.06, z + 0.06, m),
      slab(x0 - t, x0, y0, y1, z - 0.06, z + 0.06, m), slab(x1, x1 + t, y0, y1, z - 0.06, z + 0.06, m));
  } else {
    g.add(slab(z - 0.06, z + 0.06, y0 - t, y0, x0 - t, x1 + t, m), slab(z - 0.06, z + 0.06, y1, y1 + t, x0 - t, x1 + t, m),
      slab(z - 0.06, z + 0.06, y0, y1, x0 - t, x0, m), slab(z - 0.06, z + 0.06, y0, y1, x1, x1 + t, m));
  }
  return g;
}

/** Baie vitrée « vraie » : cadre fin, vantaux transparents ; `open` : index du vantail glissé derrière son voisin. */
function slider(x0, x1, y0, y1, z, n, m, open = []) {
  const g = frameRect(x0, x1, y0, y1, z, m.frame);
  const w = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    let a = x0 + i * w;
    let dz = 0;
    const k = open.indexOf(i);
    if (k >= 0) { a -= w * 0.92 * (k + 1); dz = -0.09 * (k + 1); }     // vantaux repliés les uns derrière les autres
    g.add(slab(a, a + 0.04, y0, y1, z - 0.03 + dz, z + 0.03 + dz, m.frame), slab(a + w - 0.04, a + w, y0, y1, z - 0.03 + dz, z + 0.03 + dz, m.frame));
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.08, y1 - y0), m.clear);
    pane.position.set(a + w / 2, (y0 + y1) / 2, z + dz);
    pane.renderOrder = 2;
    g.add(pane);
  }
  return g;
}
function sliderX(z0, z1, y0, y1, x, n, m) {
  const g = slider(z0, z1, y0, y1, 0, n, m);
  g.rotation.y = -Math.PI / 2;
  g.position.x = x;
  return g;
}

/** Dégradé de lumière d'une pièce vue de dehors : plafond éclairé, sol plus sombre, halo de lampe. */
let glow;
function glowTex() {
  if (glow) return glow;
  const c = document.createElement('canvas'); c.width = 64; c.height = 128;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, '#9a8a70'); g.addColorStop(0.12, '#ffffff'); g.addColorStop(0.55, '#d9c6a2'); g.addColorStop(1, '#5c4a35');
  x.fillStyle = g; x.fillRect(0, 0, 64, 128);
  const r = x.createRadialGradient(44, 58, 2, 44, 58, 40);
  r.addColorStop(0, 'rgba(255,240,210,.9)'); r.addColorStop(1, 'rgba(255,240,210,0)');
  x.fillStyle = r; x.fillRect(0, 0, 64, 128);
  glow = new THREE.CanvasTexture(c); glow.colorSpace = THREE.SRGBColorSpace;
  return glow;
}

/** Baie opaque éclairée de l'intérieur (étage, annexe, pool house : on n'y entre pas). */
function litBay(w, h, m, x, y, z, axis = 'z') {
  const g = new THREE.Group();
  g.add(frameRect(-w / 2, w / 2, 0, h, 0, m.frame, axis));
  const glass = axis === 'z' ? slab(-w / 2, w / 2, 0, h, -0.05, 0.05, m.lit) : slab(-0.05, 0.05, 0, h, -w / 2, w / 2, m.lit);
  glass.castShadow = false;
  g.add(glass);
  const n = Math.max(1, Math.round(w / 1.4));
  for (let i = 1; i < n; i++) {
    const t = -w / 2 + (w / n) * i;
    g.add(axis === 'z' ? slab(t - 0.025, t + 0.025, 0, h, -0.07, 0.07, m.frame) : slab(-0.07, 0.07, 0, h, t - 0.025, t + 0.025, m.frame));
  }
  // Rideau de lin à moitié tiré : la baie n'est plus un aplat.
  const cw = w * 0.32;
  const curtain = axis === 'z' ? slab(w / 2 - cw, w / 2 - 0.05, 0.02, h - 0.02, -0.12, -0.08, m.curtain) : slab(-0.12, -0.08, 0.02, h - 0.02, w / 2 - cw, w / 2 - 0.05, m.curtain);
  g.add(curtain);
  g.position.set(x, y, z);
  return g;
}

/** Tableau abstrait bleu et or pour le mur du séjour. */
function artwork() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 280;
  const x = c.getContext('2d');
  x.fillStyle = '#16243c'; x.fillRect(0, 0, 512, 280);
  x.fillStyle = '#c79a4e'; x.beginPath(); x.arc(330, 150, 92, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#e9dcc0'; x.fillRect(70, 60, 120, 160);
  x.strokeStyle = 'rgba(233,220,192,.6)'; x.lineWidth = 3; x.beginPath(); x.moveTo(40, 240); x.lineTo(470, 240); x.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 });
}

// ---------------------------------------------------------------- intérieur
function interior(m) {
  const g = new THREE.Group();
  // Parquet chêne clair, plafond blanc, spots encastrés.
  const floor = slab(-7.75, 4.75, 0, 0.12, -6.25, 0.25, m.floor); floor.castShadow = false; g.add(floor);
  for (const [x, z] of [[-5.5, -1.5], [-5.5, -4.5], [-2.5, -1.5], [-2.5, -4.5], [0.5, -1.5], [0.5, -4.5], [3.5, -1.5], [3.5, -4.5]]) {
    const s = new THREE.Mesh(new THREE.CircleGeometry(0.07, 16), m.lamp); s.rotation.x = Math.PI / 2; s.position.set(x, 3.19, z); g.add(s);
  }
  // Séjour : tapis, canapé d'angle face au jardin, table basse en travertin, fauteuil, lampadaire arc, tableau.
  const rug = slab(-0.8, 4.2, 0.12, 0.14, -5.2, -1.6, m.rug); rug.castShadow = false; g.add(rug);
  g.add(box(4.0, 0.42, 1.0, m.linen, 1.5, 0.14, -4.85, 0.12), box(4.0, 0.5, 0.24, m.linen, 1.5, 0.56, -5.25, 0.1));
  g.add(box(1.0, 0.42, 2.2, m.linen, 3.95, 0.14, -3.6, 0.12), box(0.24, 0.5, 2.2, m.linen, 4.37, 0.56, -3.6, 0.1));
  for (const x of [0.2, 1.1, 2.0, 2.9]) g.add(box(0.75, 0.42, 0.18, m.cushion, x, 0.58, -5.05, 0.08));
  const table = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.34, 48), m.travertine);
  table.position.set(1.7, 0.31, -3.15); table.castShadow = table.receiveShadow = true; g.add(table);
  g.add(box(0.36, 0.06, 0.26, m.navy, 1.5, 0.48, -3.05, 0.01), box(0.3, 0.05, 0.22, m.linen, 1.52, 0.54, -3.06, 0.01));
  const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 0.3, 24), m.brass); vase.position.set(1.95, 0.63, -3.3); g.add(vase);
  // Fauteuil rouge aux formes rondes (une boule pour assise, une pour pouf).
  const red = new THREE.Mesh(new THREE.SphereGeometry(0.5, 32, 20), m.red); red.scale.set(1, 0.85, 1); red.position.set(-0.45, 0.55, -2.7); red.castShadow = true; g.add(red);
  const ottoman = new THREE.Mesh(new THREE.SphereGeometry(0.28, 24, 16), m.red); ottoman.position.set(-0.2, 0.36, -1.85); g.add(ottoman);
  const arc = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(4.5, 0.12, -5.6), new THREE.Vector3(4.4, 3.0, -5.0), new THREE.Vector3(2.4, 2.2, -3.5)), 24, 0.025, 8), m.brass);
  g.add(arc);
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.24, 32, 1, true), m.shade); shade.position.set(2.4, 2.1, -3.5); g.add(shade);
  const art = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.42), m.art); art.position.set(1.5, 1.95, -6.215); g.add(art);
  g.add(slab(0.16, 2.84, 1.21, 1.24, -6.25, -6.2, m.brass), slab(0.16, 2.84, 2.66, 2.69, -6.25, -6.2, m.brass));
  // Salle à manger : table sombre, six chaises grises, trois suspensions.
  g.add(box(2.4, 0.06, 1.0, m.charcoal, -4.6, 0.74, -3.0, 0.02));
  for (const dx of [-1, 1]) g.add(box(0.08, 0.62, 0.8, m.charcoal, -4.6 + dx * 1.0, 0.12, -3.0, 0.01));
  for (const [dx, dz] of [[-0.8, -0.75], [0, -0.75], [0.8, -0.75], [-0.8, 0.75], [0, 0.75], [0.8, 0.75]]) {
    g.add(box(0.46, 0.06, 0.46, m.chair, -4.6 + dx, 0.46, -3.0 + dz, 0.02), box(0.46, 0.5, 0.06, m.chair, -4.6 + dx, 0.51, -3.0 + dz + Math.sign(dz) * 0.21, 0.02));
    for (const lx of [-0.18, 0.18]) for (const lz of [-0.18, 0.18]) g.add(slab(-4.6 + dx + lx - 0.015, -4.6 + dx + lx + 0.015, 0.12, 0.46, -3.0 + dz + lz - 0.015, -3.0 + dz + lz + 0.015, m.charcoal));
  }
  for (const dx of [-0.8, 0, 0.8]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.26, 32, 1, true), m.brassLamp); p.position.set(-4.6 + dx, 2.3, -3.0); g.add(p);
    g.add(slab(-4.6 + dx - 0.005, -4.6 + dx + 0.005, 2.43, 3.2, -3.005, -2.995, m.charcoal));
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), m.lamp); bulb.position.set(-4.6 + dx, 2.22, -3.0); g.add(bulb);
  }
  // Cuisine : façades vert olive, plan de travail noir, colonne haute, îlot noir avec tabourets.
  g.add(box(4.8, 0.9, 0.62, m.sage, -5.0, 0.12, -5.92, 0.01), box(4.84, 0.04, 0.66, m.charcoal, -5.0, 1.02, -5.92, 0.005));
  g.add(box(1.2, 2.3, 0.62, m.sage, -7.1, 0.12, -5.92, 0.01));
  g.add(slab(-7.4, -2.6, 1.9, 1.94, -6.25, -5.95, m.oak));
  for (let i = 0; i < 7; i++) g.add(box(0.16, 0.2 + rnd() * 0.18, 0.16, i % 2 ? m.linen : m.navy, -7.1 + i * 0.7, 1.94, -6.08, 0.02));
  g.add(box(2.6, 0.92, 0.9, m.sage, -4.8, 0.12, -4.75, 0.01), box(2.64, 0.05, 0.94, m.charcoal, -4.8, 1.04, -4.75, 0.005));
  for (const dx of [-0.7, 0.1, 0.9]) g.add(box(0.38, 0.06, 0.38, m.chair, -4.8 + dx, 0.72, -4.05, 0.05), slab(-4.8 + dx - 0.02, -4.8 + dx + 0.02, 0.12, 0.72, -4.07, -4.03, m.charcoal));
  // Escalier blanc maçonné vers l'étage, main courante en bois, le long du mur ouest.
  for (let i = 0; i < 14; i++) g.add(box(0.95, 0.22, 0.3, m.inner, -7.28, 0.12 + i * 0.22, -0.4 - i * 0.28, 0.01));
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(-6.78, 1.05, -0.3), new THREE.Vector3(-6.78, 4.1, -4.2)), 4, 0.03, 8), m.oak));
  // Plantes
  g.add(pot(4.3, -0.4, 1.5, m, m.leaf), pot(-2.1, -5.9, 1.2, m, m.leaf), pot(-3.3, -0.3, 1.0, m, m.leaf));
  return g;
}

// ---------------------------------------------------------------- maison
/** La maison, son jardin et son intérieur. `night` (0..1) règle la lumière des baies opaques. */
export function villa(night = 0) {
  seed = 11;
  const warm = new THREE.Color(0xffb46a);
  const m = {
    wall: mat(C.plaster, { roughness: 0.95, map: noiseTex(C.plaster, 0.06, 3) }),
    render: mat(C.render, { roughness: 0.95, map: noiseTex(C.render, 0.1, 3) }),
    tile: Object.assign(mat(C.tile, { roughness: 0.8, map: tileTex(), side: THREE.DoubleSide }), {}),
    soffit: mat(0x2a2b2d, { roughness: 0.9, side: THREE.DoubleSide }),
    stone: mat(0xffffff, { roughness: 0.95, map: stoneTex(1.5) }),
    clad: mat(0xffffff, { roughness: 0.8, map: cladTex() }),
    poolStone: mat(C.poolStone, { roughness: 0.85, map: noiseTex(C.poolStone, 0.14, 6, 3) }),
    whitePot: mat(0xece9e2, { roughness: 0.7 }), red: mat(0xc0201b, { roughness: 0.75 }),
    sage: mat(C.sage, { roughness: 0.55 }), chair: mat(0x8c8a86, { roughness: 0.9 }),
    awning: mat(0x8d8f8c, { roughness: 1, side: THREE.DoubleSide, map: noiseTex(0x8d8f8c, 0.08, 4) }),
    cascade: new THREE.MeshStandardMaterial({ color: 0xbfe6ec, roughness: 0.1, transparent: true, opacity: 0.55, emissive: new THREE.Color(0x3fa7b4), emissiveIntensity: night * 0.6, side: THREE.DoubleSide, depthWrite: false }),
    inner: mat(0xf3efe7, { roughness: 0.95 }),
    ipe: mat(C.ipe, { roughness: 0.7, map: noiseTex(C.ipe, 0.25, 6) }),
    ipeDark: mat(C.ipeDark, { roughness: 0.75 }),
    frame: mat(C.frame, { roughness: 0.45, metalness: 0.4 }),
    clear: new THREE.MeshStandardMaterial({ color: 0x0b1018, roughness: 0.05, metalness: 0.9, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }),
    lit: mat(C.glass, { roughness: 0.08, metalness: 0.6, emissive: warm, emissiveMap: glowTex(), emissiveIntensity: night * 2.4 }),
    curtain: mat(C.linen, { roughness: 1, emissive: warm, emissiveIntensity: night * 0.35 }),
    pool: mat(C.pool, { roughness: 0.05, metalness: 0.2, emissive: new THREE.Color(0x2b6f70), emissiveIntensity: night * 0.32 }),
    coping: mat(C.coping, { roughness: 0.9, map: noiseTex(C.coping, 0.08, 8) }),
    cypress: leafMat(C.cypress), cedar: leafMat(C.cedar), pine: leafMat(0x4b5a3c), olive: leafMat(C.olive), leaf: leafMat(0x4f6a44), lavender: leafMat(0x5d5a66), box: leafMat(0x3f5a3a),
    trunk: mat(C.trunk, { roughness: 1 }),
    gravel: mat(C.gravel, { roughness: 1, map: noiseTex(C.gravel, 0.3, 10) }),
    floor: mat(C.oak, { roughness: 0.5, map: noiseTex(C.oak, 0.16, 8, 6) }),
    rug: mat(0xb9ad99, { roughness: 1 }), linen: mat(0xefece6, { roughness: 1 }), cushion: mat(0xd8d3ca, { roughness: 1 }),
    travertine: mat(0xd9ccb4, { roughness: 0.55, map: noiseTex(0xd9ccb4, 0.18, 2) }), oak: mat(C.oak, { roughness: 0.6, map: noiseTex(C.oak, 0.2, 3) }),
    charcoal: mat(C.charcoal, { roughness: 0.5 }), navy: mat(C.navy, { roughness: 0.8 }),
    brass: mat(C.brass, { roughness: 0.3, metalness: 1 }),
    brassLamp: mat(C.brass, { roughness: 0.3, metalness: 1, side: THREE.DoubleSide, emissive: warm, emissiveIntensity: night * 0.15 }),
    shade: mat(0xf2e6cf, { roughness: 1, side: THREE.DoubleSide, emissive: warm, emissiveIntensity: night * 1.2 }),
    lamp: new THREE.MeshBasicMaterial({ color: 0xffe2b0 }),
    art: artwork(),
    potMat: mat(0xc7b9a2, { roughness: 0.9 }),
    garage: mat(0x6f7378, { roughness: 0.6, metalness: 0.3 }),
    canvas: mat(0xefe6d6, { roughness: 1, side: THREE.DoubleSide }),
  };
  const g = new THREE.Group();

  // Rez-de-chaussée creux : x de -8 à 5, z de -6,5 à 0,5, hauteur 3,2. Murs de 25 cm.
  const W = m.wall;
  g.add(slab(-8, 5, 0, 3.2, -6.5, -6.25, W));                                   // fond
  g.add(slab(-8, -7.75, 0, 3.2, -6.5, 0.5, W));                                 // ouest
  g.add(slab(4.75, 5, 0, 3.2, -6.5, -4.5, W), slab(4.75, 5, 0, 3.2, -1.9, 0.5, W), slab(4.75, 5, 2.65, 3.2, -4.5, -1.9, W), slab(4.75, 5, 0, 0.25, -4.5, -1.9, W));
  // façade jardin, percée de deux baies : [-6,8 ; -4,4] et [-2,2 ; 3,4]
  g.add(slab(-8, -6.8, 0, 3.2, 0.25, 0.5, W), slab(-4.4, -2.2, 0, 3.2, 0.25, 0.5, W), slab(3.4, 5, 0, 3.2, 0.25, 0.5, W));
  g.add(slab(-6.8, -4.4, 2.7, 3.2, 0.25, 0.5, W), slab(-2.2, 3.4, 2.7, 3.2, 0.25, 0.5, W));
  g.add(slab(-6.8, -4.4, 0, 0.12, 0.25, 0.5, W), slab(-2.2, 3.4, 0, 0.12, 0.25, 0.5, W));
  // faces intérieures plus douces
  // (décollée de 1 cm du mur : deux faces dans le même plan se disputent l'écran et font une grille qui scintille)
  const innerWall = slab(-7.75, 4.75, 0.12, 3.18, -6.25, -6.24, m.inner); innerWall.receiveShadow = false; g.add(innerWall);
  g.add(box(8.7, 0.25, 7.2, W, -3.75, 3.2, -3, 0.02));                          // plancher de l'étage et balcon
  // Rez-de-chaussée enduit anthracite côté jardin (parement posé 1 cm devant l'enduit blanc).
  for (const [a, b] of [[-8, -6.8], [-4.4, -2.2], [3.4, 5]]) g.add(slab(a, b, 0, 3.2, 0.5, 0.52, m.render));
  g.add(slab(-6.8, -4.4, 2.7, 3.2, 0.5, 0.52, m.render), slab(-2.2, 3.4, 2.7, 3.2, 0.5, 0.52, m.render));
  // Aile basse (séjour côté est) couverte de tuiles.
  g.add(hipRoof(4.6, 7.2, 1.1, Object.assign(m.tile, { soffit: m.soffit }), 2.75, 3.2, -3));
  const ceil = slab(-7.75, 4.75, 3.18, 3.2, -6.25, 0.25, m.inner); ceil.castShadow = false; g.add(ceil);
  g.add(slider(-2.2, 3.4, 0.12, 2.7, 0.38, 4, m, [2, 3]));                     // grande baie, deux vantaux ouverts (passage de 2,5 m)
  g.add(slider(-6.8, -4.4, 0.12, 2.7, 0.38, 2, m));
  g.add(sliderX(-4.5, -1.9, 0.25, 2.65, 4.88, 2, m));
  // Pas d'ombre de lune à l'intérieur : elle n'y entre pas, et ses ombres projetées y faisaient des motifs.
  const inside = interior(m); inside.traverse((o) => { if (o.isMesh) o.receiveShadow = false; }); g.add(inside);

  // Étage : volume enduit blanc, baies éclairées, toit de tuiles en croupe.
  g.add(box(8, 2.9, 6, W, -3.5, 3.45, -3.8));
  g.add(box(8.1, 0.12, 6.1, W, -3.5, 6.35, -3.8, 0.01));
  g.add(hipRoof(8, 6, 1.7, m.tile, -3.5, 6.47, -3.8, 0.55));
  g.add(litBay(4.4, 2.1, m, -2.6, 3.65, -0.78), litBay(1.2, 2.1, m, -6.6, 3.65, -0.78));
  // Balcon : garde-corps en métal noir à lisses horizontales.
  for (const y of [3.75, 4.05, 4.35]) g.add(slab(-8, 0.4, y, y + 0.04, 0.42, 0.46, m.frame));
  for (let x = -8; x <= 0.4; x += 1.2) g.add(slab(x, x + 0.05, 3.45, 4.45, 0.41, 0.47, m.frame));
  g.add(slab(-8, 0.4, 4.42, 4.47, 0.38, 0.5, m.frame));
  // Store banne gris déroulé au-dessus de la terrasse.
  const awn = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 2.6), m.awning);
  awn.rotation.x = -Math.PI / 2 + 0.17; awn.position.set(0.6, 2.95, 1.75); awn.castShadow = true; g.add(awn);
  g.add(slab(-2.2, 3.4, 3.0, 3.12, 0.5, 0.68, m.frame), slab(-2.2, 3.4, 2.68, 2.74, 2.95, 3.05, m.frame));

  // Aile en pierre : garage à porte sectionnelle grise, mur enduit anthracite, toit de tuiles.
  const ax = 8.6, az = -3.4;
  g.add(box(4.6, 3, 4.2, m.render, ax, 0, az, 0.01));
  g.add(slab(ax - 2.3, ax + 0.2, 0, 3, az + 2.1, az + 2.13, m.stone));
  g.add(slab(ax + 2.3, ax + 2.33, 0, 3, az - 2.1, az + 2.1, m.stone));
  g.add(slab(ax - 2.0, ax - 0.2, 0, 2.3, az + 2.13, az + 2.17, m.garage));
  for (let i = 1; i < 6; i++) g.add(slab(ax - 2.0, ax - 0.2, i * 0.38, i * 0.38 + 0.02, az + 2.17, az + 2.18, m.frame));
  g.add(hipRoof(4.6, 4.2, 1.0, m.tile, ax, 3, az, 0.4));
  g.add(litBay(1.6, 2.3, m, ax + 1.2, 0.15, az + 2.26));

  // Terrasse en ipé.
  const planks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.08, 16), m.ipe, 34);
  for (let i = 0; i < 34; i++) { const mm = new THREE.Matrix4(); mm.makeRotationY(Math.PI / 2); mm.setPosition(0.5, 0.04, 0.7 + i * 0.165); planks.setMatrixAt(i, mm); }
  planks.receiveShadow = true;
  g.add(planks);

  // Piscine.
  const px = 1.5, pz = 9.2, pw = 11, pd = 4;
  g.add(box(pw + 1.2, 0.12, 0.6, m.poolStone, px, 0, pz - pd / 2 - 0.3, 0.02), box(pw + 1.2, 0.12, 0.6, m.poolStone, px, 0, pz + pd / 2 + 0.3, 0.02));
  g.add(box(0.6, 0.12, pd, m.poolStone, px - pw / 2 - 0.3, 0, pz, 0.02), box(0.6, 0.12, pd, m.poolStone, px + pw / 2 + 0.3, 0, pz, 0.02));
  // Bassin surélevé en pierre sèche côté maison : l'eau retombe en lames dans la piscine.
  const bz = pz - pd / 2 - 0.95;
  g.add(slab(px - 1.5, px + 5.2, 0, 0.62, bz - 0.35, bz + 0.35, m.stone));
  g.add(slab(px - 1.55, px + 5.25, 0.62, 0.7, bz - 0.4, bz + 0.4, m.poolStone));
  const basin = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 0.5), m.pool); basin.rotation.x = -Math.PI / 2; basin.position.set(px + 1.85, 0.71, bz); g.add(basin);
  for (const cx of [px - 0.4, px + 1.8, px + 4.0]) {
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.68), m.cascade);
    sheet.position.set(cx, 0.36, pz - pd / 2 - 0.62); sheet.rotation.x = 0.12; g.add(sheet);
  }
  // Spa carré à l'angle, coque grise.
  g.add(box(2.1, 0.85, 2.1, m.poolStone, px - pw / 2 - 2.0, 0, pz - 0.6, 0.06));
  const spa = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), m.pool); spa.rotation.x = -Math.PI / 2; spa.position.set(px - pw / 2 - 2.0, 0.86, pz - 0.6); g.add(spa);
  // Pataugeoire pour les enfants, à l'autre bout du bassin, à fleur de margelle.
  g.add(box(2.6, 0.12, 2.0, m.poolStone, px + pw / 2 + 1.7, 0, pz + 0.4, 0.04));
  const kid = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.6), m.pool); kid.rotation.x = -Math.PI / 2; kid.position.set(px + pw / 2 + 1.7, 0.13, pz + 0.4); g.add(kid);
  // Olivier en pots blancs sur la terrasse.
  g.add(potOlive(-3.2, 5.6, m, 0.55), potOlive(4.6, 5.4, m, 0.6), potOlive(-6.6, 3.2, m, 0.5));
  const water = new THREE.Mesh(new THREE.PlaneGeometry(pw, pd), m.pool);
  water.rotation.x = -Math.PI / 2; water.position.set(px, 0.05, pz); water.receiveShadow = true;
  g.add(water);
  // Transats et parasol, côté jardin du bassin.
  for (const x of [-2.6, -0.6, 1.4]) {
    g.add(box(0.75, 0.22, 1.9, m.ipe, x, 0.1, 12.6, 0.03), box(0.7, 0.1, 1.3, m.linen, x, 0.32, 12.85, 0.05));
    const back = box(0.7, 0.1, 0.7, m.linen, x, 0, 0, 0.05); back.rotation.x = -0.9; back.position.set(x, 0.62, 11.95); g.add(back);
  }
  const pole = slab(-4.53, -4.47, 0, 2.5, 12.6, 12.66, m.ipeDark); g.add(pole);
  const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.5, 0.5, 8, 1, true), m.canvas); canopy.position.set(-4.5, 2.45, 12.63); canopy.castShadow = true; g.add(canopy);

  // Studio indépendant au fond du jardin : bardage bois horizontal, toit plat à rive sombre, baie vitrée.
  const hx = 10.4, hz = 9.4;
  g.add(box(3.4, 2.6, 3, m.clad, hx, 0, hz, 0.01), box(3.7, 0.2, 3.3, m.soffit, hx, 2.6, hz, 0.01));
  g.add(litBay(1.6, 2.0, m, hx - 1.72, 0.1, hz, 'x'));
  // Salon de jardin et table ronde devant le studio.
  const tbl = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.05, 32), m.linen); tbl.position.set(hx - 3.4, 0.74, hz); g.add(tbl);
  g.add(slab(hx - 3.43, hx - 3.37, 0, 0.74, hz - 0.03, hz + 0.03, m.charcoal));
  for (const dz of [-0.8, 0.8]) g.add(box(0.5, 0.45, 0.5, m.chair, hx - 3.4, 0, hz + dz, 0.05));

  // Allée de gravier, haies et lavandes.
  const path = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 9), m.gravel);
  path.rotation.x = -Math.PI / 2; path.position.set(-9.4, 0.015, 3.5); path.receiveShadow = true;
  g.add(path);
  g.add(hedge(-8.3, 1.0, -8.3, 7.8, 16, m.box, 0.55), hedge(-10.5, 1.0, -10.5, 7.8, 16, m.box, 0.7));
  g.add(hedge(5.6, 0.9, 5.6, 6.4, 12, m.box, 0.6), hedge(-4.5, 6.4, -1.2, 6.4, 8, m.box, 0.5));

  // Arbres : grands cèdres et pins autour de la pelouse, quelques cyprès, oliviers.
  g.add(cedar(-12.3, -3.0, m), cedar(-9.5, -11.2, m), cedar(15.5, -2.0, m));
  g.add(pine(-12.2, -6.8, 9, m), pine(-12.5, 2.0, 8.5, m), pine(14.2, 4.0, 8, m));
  g.add(cypress(-12.4, -0.8, 7.2, m), cypress(14.0, 6.5, 7.4, m));
  g.add(olive(19.0, 13.0, 1.1, m), olive(18.5, -8.5, 0.95, m), olive(-17.0, -10.0, 1.2, m));
  // Détails : lavandes le long de l'allée, muret de pierre sèche en limite avec portail, table sous le store.
  const lav = mat(0x8a77b8, { roughness: 1 }), lavLeaf = mat(0x7f8c6c, { roughness: 1 });
  const bush = new THREE.SphereGeometry(0.3, 10, 8);
  for (let i = 0; i < 12; i++) for (const x of [-7.75, -11.05]) {
    const b = new THREE.Mesh(bush, (i + (x < -9 ? 1 : 0)) % 3 ? lav : lavLeaf);
    b.scale.set(1, 0.75, 1); b.position.set(x, 0.17, 1.4 + i * 0.55); b.castShadow = true; g.add(b);
  }
  g.add(box(40, 0.9, 0.45, m.stone, 1, 0, -15, 0.04), box(0.45, 0.9, 33, m.stone, -19, 0, 1.5, 0.04), box(0.45, 0.9, 33, m.stone, 21, 0, 1.5, 0.04));
  g.add(box(26.5, 0.9, 0.45, m.stone, 7.75, 0, 18, 0.04), box(9.5, 0.9, 0.45, m.stone, -14.25, 0, 18, 0.04));
  for (const x of [-9.3, -5.7]) g.add(box(0.6, 1.8, 0.6, m.render, x, 0, 18, 0.03));
  for (let i = 0; i < 15; i++) g.add(slab(-9.0 + i * 0.22, -8.97 + i * 0.22, 0.05, 1.55, 17.97, 18.03, m.charcoal));
  g.add(slab(-9.0, -6.0, 1.5, 1.56, 17.96, 18.04, m.charcoal), slab(-9.0, -6.0, 0.08, 0.14, 17.96, 18.04, m.charcoal));
  const tbl2 = box(1.9, 0.06, 0.95, m.ipeDark, -2.2, 0.72, 2.3, 0.02); g.add(tbl2);
  for (const dx of [-0.75, 0.75]) g.add(slab(-2.2 + dx - 0.04, -2.2 + dx + 0.04, 0, 0.72, 2.26, 2.34, m.charcoal));
  for (const dx of [-0.55, 0.55]) for (const dz of [-0.75, 0.75]) g.add(box(0.46, 0.46, 0.46, m.chair, -2.2 + dx, 0, 2.3 + dz, 0.05));
  // D'après les photos : guirlande guinguette au-dessus de la terrasse, lampadaires blancs, bouledogue rouge
  // au bord du bassin, terrain de pétanque près du studio.
  const bulbMat = mat(0xfff1d0, { roughness: 0.3, emissive: new THREE.Color(0xffc477), emissiveIntensity: night * 2.2 });
  const bulbGeo = new THREE.SphereGeometry(0.03, 8, 6);
  const wireMat = new THREE.LineBasicMaterial({ color: 0x1a1a1a });
  const posts = [[-7.2, 6.2], [-1.4, 6.2], [4.6, 6.2]];
  for (const [x, z] of posts) g.add(slab(x - 0.04, x + 0.04, 0, 2.7, z - 0.04, z + 0.04, m.charcoal));
  const strands = [[[-7.4, 2.75, 0.62], [-1.4, 2.7, 6.2]], [[-1.4, 2.75, 0.62], [-7.2, 2.7, 6.2]], [[-1.4, 2.75, 0.62], [4.6, 2.7, 6.2]], [[4.4, 2.75, 0.62], [-1.4, 2.7, 6.2]]];
  for (const [a, b] of strands) {
    const pts = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24, sag = Math.sin(Math.PI * t) * 0.4;
      pts.push(new THREE.Vector3(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag, a[2] + (b[2] - a[2]) * t));
    }
    g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wireMat));
    const bulbs = new THREE.InstancedMesh(bulbGeo, bulbMat, 12);
    for (let i = 0; i < 12; i++) { const q = pts[1 + i * 2]; const mm = new THREE.Matrix4(); mm.setPosition(q.x, q.y - 0.06, q.z); bulbs.setMatrixAt(i, mm); }
    g.add(bulbs);
  }
  const shade = mat(0xf7f3ea, { roughness: 0.6, emissive: new THREE.Color(0xffd9a0), emissiveIntensity: night * 1.6 });
  for (const [x, z] of [[-6.6, 5.4], [3.9, 5.6]]) {
    g.add(slab(x - 0.02, x + 0.02, 0, 1.25, z - 0.02, z + 0.02, m.charcoal));
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.22, 0.42, 20), shade); l.position.set(x, 1.45, z); g.add(l);
  }
  const red = mat(0xc8231d, { roughness: 0.25, metalness: 0.1 });
  const dog = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 12), red); body.scale.set(1, 0.8, 1.35); body.position.y = 0.42;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), red); head.scale.set(1.15, 0.95, 0.9); head.position.set(0, 0.68, 0.42);
  dog.add(body, head);
  for (const [dx, dz] of [[-0.16, 0.25], [0.16, 0.25], [-0.17, -0.25], [0.17, -0.25]]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.24, 8), red); leg.position.set(dx, 0.12, dz); dog.add(leg); }
  dog.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  dog.position.set(px + pw / 2 + 0.9, 0.12, pz - pd / 2 - 0.9); dog.rotation.y = -2.3; g.add(dog);
  const sand = new THREE.Mesh(new THREE.PlaneGeometry(8, 2.2), mat(0xd8c49a, { roughness: 1, map: noiseTex(0xd8c49a, 0.18, 8) }));
  sand.rotation.x = -Math.PI / 2; sand.position.set(10, 0.02, 14.2); sand.receiveShadow = true; g.add(sand);
  for (const dz of [-1.15, 1.15]) g.add(box(8.3, 0.12, 0.12, m.ipe, 10, 0, 14.2 + dz, 0.01));
  for (const dx of [-4.1, 4.1]) g.add(box(0.12, 0.12, 2.42, m.ipe, 10 + dx, 0, 14.2, 0.01));
  return g;
}

/** Moteur de rendu. `live` : page web (anticrénelage, densité de pixels bornée) ; sinon : image fixe hors ligne. */
export function renderer(canvas, w, h, live = false) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: !live, preserveDrawingBuffer: !live, powerPreference: 'high-performance' });
  r.setPixelRatio(live ? Math.min(window.devicePixelRatio || 1, 1.5) : 1);
  r.setSize(w, h, false);
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.shadowMap.enabled = true;
  r.shadowMap.type = live ? THREE.PCFShadowMap : THREE.VSMShadowMap;
  return r;
}
