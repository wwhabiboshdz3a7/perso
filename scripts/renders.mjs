// Rendus pré-calculés de la maquette (three.js dans Chromium sans écran) → apps/vitrine/public/renders/
//   npm run renders              tout
//   npm run renders -- --preview quelques images basse définition dans le dossier temporaire
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const root = path.resolve(import.meta.dirname, '..');
const preview = process.argv.includes('--preview');
const onlyLayers = process.argv.includes('--layers');
const out = preview ? path.join(process.env.TMPDIR || '/tmp', 'renders-preview') : path.join(root, 'apps/vitrine/public/renders');

const types = { '.js': 'text/javascript', '.html': 'text/html' };
const page = `<!doctype html><meta charset="utf-8"><canvas id="c"></canvas><canvas id="s"></canvas>
<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>
<script type="module">
import * as S from '/scripts/renders/scene.js';
const c = document.getElementById('c'), small = document.getElementById('s');
function encode(w, h, type, q) {
  small.width = w; small.height = h;
  const x = small.getContext('2d'); x.clearRect(0, 0, w, h); x.imageSmoothingQuality = 'high';
  x.drawImage(c, 0, 0, w, h);
  return small.toDataURL(type, q);
}
window.setup = (kind, w, h) => {
  window.r = S.renderer(c, w, h);
  window.job = kind === 'dusk' ? S.dusk(window.r) : kind === 'noon' ? S.noonLayers(window.r) : S.turntable(window.r);
  window.job.camera.aspect = w / h; window.job.camera.updateProjectionMatrix();
};
window.shot = (i, total, pass, sizes, type, q) => {
  window.job.frame(i, total, pass);
  return sizes.map(([w, h]) => encode(w, h, type, q));
};
window.ready = true;
</script>`;

const server = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (u === '/') { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end(page); }
  const f = path.join(root, u);
  if (!f.startsWith(root) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': types[path.extname(f)] ?? 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
}).listen(0);
const port = server.address().port;

const write = (name, dataUrl) => {
  fs.mkdirSync(path.dirname(path.join(out, name)), { recursive: true });
  fs.writeFileSync(path.join(out, name), Buffer.from(dataUrl.split(',')[1], 'base64'));
};

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const p = await browser.newPage();
  p.on('console', (m) => m.type() === 'error' && console.error(m.text()));
  p.on('pageerror', (e) => console.error(e));
  await p.goto(`http://127.0.0.1:${port}/`);
  await p.waitForFunction(() => window.ready);

  if (!onlyLayers) await sequences(p);
  // 4. Midi en deux plans (parallaxe de l'univers « La villa »). Nouvelle page : matériaux neufs.
  for (const pass of ['back', 'front']) {
    const q = await browser.newPage();
    await q.goto(`http://127.0.0.1:${port}/`);
    await q.waitForFunction(() => window.ready);
    const [w, h] = preview ? [1200, 800] : [2400, 1600];
    await q.evaluate(([w, h]) => window.setup('noon', w, h), [w, h]);
    const [img] = await q.evaluate(([w, h, pass]) => window.shot(0, 1, pass, [[w, h]], 'image/webp', 0.84), [w, h, pass]);
    write(`still/villa-${pass}.webp`, img);
    await q.close();
  }
  console.log(`\nRendus écrits dans ${out}`);
} finally {
  await browser.close();
  server.close();
}

async function sequences(p) {
  // 1. Tour de la maquette : 72 images (5°), objet et ombre séparés. 1600×1200 et 800×600.
  const T = preview ? [0, 9, 18] : [...Array(72).keys()];
  const [tw, th] = preview ? [800, 600] : [1600, 1200];
  await p.evaluate(([w, h]) => window.setup('turntable', w, h), [tw, th]);
  for (const i of T) {
    const n = String(i).padStart(2, '0');
    const [big, small] = await p.evaluate(([i, w, h]) => window.shot(i, 72, 'object', [[w, h], [w / 2, h / 2]], 'image/webp', 0.84), [i, tw, th]);
    write(`turn/${n}.webp`, big); write(`turn-m/${n}.webp`, small);
    const [sb, ss] = await p.evaluate(([i, w, h]) => window.shot(i, 72, 'shadow', [[w, h], [w / 2, h / 2]], 'image/webp', 0.8), [i, tw, th]);
    write(`shadow/${n}.webp`, sb); write(`shadow-m/${n}.webp`, ss);
    process.stdout.write(`tour ${n}\r`);
  }
  // Image fixe du héros (repli « mouvement réduit »), en PNG détouré.
  const [hero] = await p.evaluate(([w, h]) => window.shot(0, 72, 'object', [[w, h]], 'image/png'), [tw, th]);
  write('still/hero.png', hero);

  // 2. Jour → crépuscule : 24 images 2400×1350 et 1200×675.
  const D = preview ? [0, 12, 23] : [...Array(24).keys()];
  const [dw, dh] = preview ? [1200, 675] : [2400, 1350];
  await p.evaluate(([w, h]) => window.setup('dusk', w, h), [dw, dh]);
  for (const i of D) {
    const n = String(i).padStart(2, '0');
    const [big, small] = await p.evaluate(([i, w, h]) => window.shot(i, 24, 'full', [[w, h], [w / 2, h / 2]], 'image/webp', 0.82), [i, dw, dh]);
    write(`dusk/${n}.webp`, big); write(`dusk-m/${n}.webp`, small);
    process.stdout.write(`crépuscule ${n}\r`);
  }
  // 3. Vues fixes : après-midi, fin de journée, crépuscule (JPEG pour l'Open Graph, WebP pour le site).
  for (const [name, i] of [['apres-midi', 0], ['fin-de-journee', 12], ['crepuscule', 23]]) {
    const [jpg] = await p.evaluate(([i, w, h]) => window.shot(i, 24, 'full', [[w, h]], 'image/jpeg', 0.86), [i, dw, dh]);
    const [webp] = await p.evaluate(([i, w, h]) => window.shot(i, 24, 'full', [[w, h]], 'image/webp', 0.84), [i, dw, dh]);
    write(`still/${name}.jpg`, jpg); write(`still/${name}.webp`, webp);
  }
}
