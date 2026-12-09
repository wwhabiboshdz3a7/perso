// Maquette de la villa : servie en direct sur la vitrine (WebGL) et rendue hors ligne pour les images de secours.
// Volumes d'après la description : cubes blancs à toits plats, annexe bardée de bois, grandes baies, terrasse en ipé,
// piscine, cyprès, cèdre, pool house. Le rez-de-chaussée est ouvert et meublé : la visite y entre par la baie.
// Aucune cote réelle : c'est une maquette d'intention, signalée comme telle sur le site.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const C = {
  plaster: 0xf1ece2, ipe: 0x7d4f33, ipeDark: 0x4e3020, glass: 0x0f1416, frame: 0x16191b, pool: 0x0d2a2e,
  coping: 0xe7e0d3, cypress: 0x3d4a36, olive: 0x7f8a68, cedar: 0x55634c, trunk: 0x5d4a3a, gravel: 0xd8d0c0,
  stone: 0xe3dbcc, oak: 0xb08a62, linen: 0xe8e1d4, charcoal: 0x2b2c2e, brass: 0xc79a4e, navy: 0x15233b,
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
  // Sol en pierre claire, plafond blanc, spots encastrés.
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
  g.add(box(0.9, 0.38, 0.85, m.cushion, -0.45, 0.14, -2.6, 0.1), box(0.9, 0.45, 0.2, m.cushion, -0.45, 0.52, -2.95, 0.08));
  const arc = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(4.5, 0.12, -5.6), new THREE.Vector3(4.4, 3.0, -5.0), new THREE.Vector3(2.4, 2.2, -3.5)), 24, 0.025, 8), m.brass);
  g.add(arc);
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.24, 32, 1, true), m.shade); shade.position.set(2.4, 2.1, -3.5); g.add(shade);
  const art = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.42), m.art); art.position.set(1.5, 1.95, -6.215); g.add(art);
  g.add(slab(0.16, 2.84, 1.21, 1.24, -6.25, -6.2, m.brass), slab(0.16, 2.84, 2.66, 2.69, -6.25, -6.2, m.brass));
  // Salle à manger : table en chêne, six chaises, trois suspensions dorées.
  g.add(box(2.4, 0.06, 1.0, m.oak, -4.6, 0.74, -3.0, 0.02));
  for (const dx of [-1, 1]) g.add(box(0.08, 0.62, 0.8, m.oak, -4.6 + dx * 1.0, 0.12, -3.0, 0.01));
  for (const [dx, dz] of [[-0.8, -0.75], [0, -0.75], [0.8, -0.75], [-0.8, 0.75], [0, 0.75], [0.8, 0.75]]) {
    g.add(box(0.46, 0.05, 0.46, m.oak, -4.6 + dx, 0.46, -3.0 + dz, 0.01), box(0.46, 0.46, 0.05, m.oak, -4.6 + dx, 0.51, -3.0 + dz + Math.sign(dz) * 0.21, 0.01));
    for (const lx of [-0.18, 0.18]) for (const lz of [-0.18, 0.18]) g.add(slab(-4.6 + dx + lx - 0.02, -4.6 + dx + lx + 0.02, 0.12, 0.46, -3.0 + dz + lz - 0.02, -3.0 + dz + lz + 0.02, m.oak));
  }
  for (const dx of [-0.8, 0, 0.8]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.26, 32, 1, true), m.brassLamp); p.position.set(-4.6 + dx, 2.3, -3.0); g.add(p);
    g.add(slab(-4.6 + dx - 0.005, -4.6 + dx + 0.005, 2.43, 3.2, -3.005, -2.995, m.charcoal));
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), m.lamp); bulb.position.set(-4.6 + dx, 2.22, -3.0); g.add(bulb);
  }
  // Cuisine : linéaire le long du mur du fond, îlot en pierre, tabourets, étagère.
  g.add(box(4.8, 0.9, 0.62, m.charcoal, -5.0, 0.12, -5.92, 0.01), box(4.84, 0.04, 0.66, m.travertine, -5.0, 1.02, -5.92, 0.005));
  g.add(slab(-7.4, -2.6, 1.9, 1.94, -6.25, -5.95, m.oak));
  for (let i = 0; i < 7; i++) g.add(box(0.16, 0.2 + rnd() * 0.18, 0.16, i % 2 ? m.linen : m.navy, -7.1 + i * 0.7, 1.94, -6.08, 0.02));
  g.add(box(2.6, 0.92, 0.9, m.oak, -4.8, 0.12, -4.75, 0.01), box(2.64, 0.05, 0.94, m.travertine, -4.8, 1.04, -4.75, 0.005));
  // Escalier vers l'étage, le long du mur ouest.
  for (let i = 0; i < 14; i++) g.add(box(0.95, 0.06, 0.3, m.oak, -7.28, 0.12 + (i + 1) * 0.22, -0.4 - i * 0.28, 0.01));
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
    inner: mat(0xf3efe7, { roughness: 0.95 }),
    ipe: mat(C.ipe, { roughness: 0.7, map: noiseTex(C.ipe, 0.25, 6) }),
    ipeDark: mat(C.ipeDark, { roughness: 0.75 }),
    frame: mat(C.frame, { roughness: 0.45, metalness: 0.4 }),
    clear: new THREE.MeshStandardMaterial({ color: 0x0b1018, roughness: 0.05, metalness: 0.9, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }),
    lit: mat(C.glass, { roughness: 0.08, metalness: 0.6, emissive: warm, emissiveMap: glowTex(), emissiveIntensity: night * 2.4 }),
    curtain: mat(C.linen, { roughness: 1, emissive: warm, emissiveIntensity: night * 0.35 }),
    pool: mat(C.pool, { roughness: 0.05, metalness: 0.2, emissive: new THREE.Color(0x2b6f70), emissiveIntensity: night * 0.32 }),
    coping: mat(C.coping, { roughness: 0.9, map: noiseTex(C.coping, 0.08, 8) }),
    cypress: leafMat(C.cypress), cedar: leafMat(C.cedar), olive: leafMat(C.olive), leaf: leafMat(0x4f6a44), lavender: leafMat(0x5d5a66), box: leafMat(0x3f5a3a),
    trunk: mat(C.trunk, { roughness: 1 }),
    gravel: mat(C.gravel, { roughness: 1, map: noiseTex(C.gravel, 0.3, 10) }),
    floor: mat(C.stone, { roughness: 0.6, map: noiseTex(C.stone, 0.1, 6, 2) }),
    rug: mat(0xb9ad99, { roughness: 1 }), linen: mat(C.linen, { roughness: 1 }), cushion: mat(0xcbbba0, { roughness: 1 }),
    travertine: mat(0xd9ccb4, { roughness: 0.55, map: noiseTex(0xd9ccb4, 0.18, 2) }), oak: mat(C.oak, { roughness: 0.6, map: noiseTex(C.oak, 0.2, 3) }),
    charcoal: mat(C.charcoal, { roughness: 0.5 }), navy: mat(C.navy, { roughness: 0.8 }),
    brass: mat(C.brass, { roughness: 0.3, metalness: 1 }),
    brassLamp: mat(C.brass, { roughness: 0.3, metalness: 1, side: THREE.DoubleSide, emissive: warm, emissiveIntensity: night * 0.15 }),
    shade: mat(0xf2e6cf, { roughness: 1, side: THREE.DoubleSide, emissive: warm, emissiveIntensity: night * 1.2 }),
    lamp: new THREE.MeshBasicMaterial({ color: 0xffe2b0 }),
    art: artwork(),
    potMat: mat(0xc7b9a2, { roughness: 0.9 }),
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
  g.add(box(13.2, 0.25, 7.2, W, -1.5, 3.2, -3, 0.02));                         // toit-terrasse du rez
  const ceil = slab(-7.75, 4.75, 3.18, 3.2, -6.25, 0.25, m.inner); ceil.castShadow = false; g.add(ceil);
  g.add(slider(-2.2, 3.4, 0.12, 2.7, 0.38, 4, m, [2, 3]));                     // grande baie, deux vantaux ouverts (passage de 2,5 m)
  g.add(slider(-6.8, -4.4, 0.12, 2.7, 0.38, 2, m));
  g.add(sliderX(-4.5, -1.9, 0.25, 2.65, 4.88, 2, m));
  // Pas d'ombre de lune à l'intérieur : elle n'y entre pas, et ses ombres projetées y faisaient des motifs.
  const inside = interior(m); inside.traverse((o) => { if (o.isMesh) o.receiveShadow = false; }); g.add(inside);

  // Étage : volume plein, baies éclairées.
  g.add(box(8, 2.9, 6, W, -3.5, 3.45, -3.8));
  g.add(box(8.2, 0.25, 6.2, W, -3.5, 6.35, -3.8, 0.02));
  g.add(litBay(4.4, 2.1, m, -2.6, 3.65, -0.78), litBay(1.2, 2.1, m, -6.6, 3.65, -0.78));
  g.add(box(6.6, 0.18, 1.6, W, 0.6, 3.0, 1.2, 0.02));                          // casquette au-dessus de la grande baie
  // Garde-corps vitré sur le toit du rez.
  g.add(slab(0.5, 5, 3.45, 4.45, 0.45, 0.5, m.clear));

  // Annexe en bois : bardage vertical d'ipé à claire-voie.
  const ax = 8.6, az = -3.4;
  g.add(box(4.6, 3, 4.2, m.ipeDark, ax, 0, az));
  g.add(box(4.9, 0.2, 4.5, W, ax, 3, az, 0.02));
  const slats = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 2.9, 0.09), m.ipe, 52);
  let k = 0;
  for (let i = 0; i < 26; i++) {
    const mm = new THREE.Matrix4(); mm.setPosition(ax - 2.3 + 0.09 + i * 0.176, 1.45, az + 2.16); slats.setMatrixAt(k++, mm);
    const mm2 = new THREE.Matrix4(); mm2.makeRotationY(Math.PI / 2); mm2.setPosition(ax + 2.36, 1.45, az - 2.0 + i * 0.155); slats.setMatrixAt(k++, mm2);
  }
  slats.castShadow = slats.receiveShadow = true;
  g.add(slats);
  g.add(litBay(1.6, 2.3, m, ax - 0.6, 0.15, az + 2.26));

  // Terrasse en ipé.
  const planks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.08, 16), m.ipe, 34);
  for (let i = 0; i < 34; i++) { const mm = new THREE.Matrix4(); mm.makeRotationY(Math.PI / 2); mm.setPosition(0.5, 0.04, 0.7 + i * 0.165); planks.setMatrixAt(i, mm); }
  planks.receiveShadow = true;
  g.add(planks);

  // Piscine.
  const px = 1.5, pz = 9.2, pw = 11, pd = 4;
  g.add(box(pw + 1.2, 0.12, 0.6, m.coping, px, 0, pz - pd / 2 - 0.3, 0.02), box(pw + 1.2, 0.12, 0.6, m.coping, px, 0, pz + pd / 2 + 0.3, 0.02));
  g.add(box(0.6, 0.12, pd, m.coping, px - pw / 2 - 0.3, 0, pz, 0.02), box(0.6, 0.12, pd, m.coping, px + pw / 2 + 0.3, 0, pz, 0.02));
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

  // Pool house et pergola, avec une table.
  const hx = 10.4, hz = 9.4;
  g.add(box(3.4, 2.6, 3, W, hx, 0, hz), box(3.6, 0.18, 3.2, W, hx, 2.6, hz, 0.02));
  for (let i = 0; i < 7; i++) g.add(box(0.08, 0.14, 3, m.ipe, hx - 4.6 + i * 0.36, 2.48, hz, 0.01));
  g.add(box(0.14, 2.5, 0.14, m.ipeDark, hx - 4.6, 0, hz - 1.4, 0.02), box(0.14, 2.5, 0.14, m.ipeDark, hx - 4.6, 0, hz + 1.4, 0.02));
  g.add(litBay(1.4, 2.0, m, hx - 1.72, 0.1, hz, 'x'));
  g.add(box(1.6, 0.06, 0.9, m.ipe, hx - 3.4, 0.74, hz, 0.02), slab(hx - 3.45, hx - 3.35, 0, 0.74, hz - 0.05, hz + 0.05, m.ipeDark));

  // Allée de gravier, haies et lavandes.
  const path = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 9), m.gravel);
  path.rotation.x = -Math.PI / 2; path.position.set(-9.4, 0.015, 3.5); path.receiveShadow = true;
  g.add(path);
  g.add(hedge(-8.3, 1.0, -8.3, 7.8, 16, m.lavender, 0.5), hedge(-10.5, 1.0, -10.5, 7.8, 16, m.lavender, 0.5));
  g.add(hedge(5.6, 0.9, 5.6, 6.4, 12, m.box, 0.6), hedge(-4.5, 6.4, -1.2, 6.4, 8, m.box, 0.5));

  // Arbres : rang de cyprès, cèdre au coin, oliviers dans le jardin.
  for (const [x, z, h] of [[-12.2, -6.5, 7.5], [-12.4, -3.6, 8.2], [-12.3, -0.8, 7.2], [-12.5, 2.0, 7.9], [14.2, 4.0, 6.8], [14.0, 6.5, 7.4], [15.5, -2.0, 8.0]]) g.add(cypress(x, z, h, m));
  g.add(cedar(-9.5, -11.2, m));
  g.add(olive(19.0, 13.0, 1.1, m), olive(18.5, -8.5, 0.95, m), olive(-17.0, -10.0, 1.2, m));
  return g;
}

/** Moteur de rendu. `live` : page web (anticrénelage, densité de pixels bornée) ; sinon : image fixe hors ligne. */
export function renderer(canvas, w, h, live = false) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: !live, preserveDrawingBuffer: !live, powerPreference: 'high-performance' });
  r.setPixelRatio(live ? Math.min(window.devicePixelRatio || 1, 1.75) : 1);
  r.setSize(w, h, false);
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.shadowMap.enabled = true;
  r.shadowMap.type = live ? THREE.PCFShadowMap : THREE.VSMShadowMap;
  return r;
}
