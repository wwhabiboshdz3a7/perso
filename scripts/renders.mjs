// Images de secours de la scène de nuit (repli sans WebGL, mouvement réduit, partage) → apps/vitrine/public/renders/nuit/
//   npm run renders                 toutes les vues, ordinateur et téléphone
//   npm run renders -- --preview    basse définition, dans le dossier temporaire
// La scène est celle que la vitrine affiche en direct : apps/vitrine/src/three/.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const root = path.resolve(import.meta.dirname, '..');
const preview = process.argv.includes('--preview');
const only = process.argv.find((a) => a.startsWith('--view='))?.slice(7);
const out = preview ? path.join(process.env.TMPDIR || '/tmp', 'renders-night') : path.join(root, 'apps/vitrine/public/renders/nuit');

const page = `<!doctype html><meta charset="utf-8"><canvas id="c"></canvas>
<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>
<script type="module">
import { renderer } from '/apps/vitrine/src/three/villa.js';
import { buildNight } from '/apps/vitrine/src/three/night.js';
const c = document.getElementById('c');
window.shot = (view, w, h, type, q) => {
  const r = renderer(c, w, h);
  const job = buildNight(r, 'high');
  job.setSize(w, h);
  job.view(view);
  job.render();
  const url = c.toDataURL(type, q);
  r.dispose();
  return url;
};
window.ready = true;
</script>`;

const types = { '.js': 'text/javascript' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (u === '/') { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end(page); }
  const f = path.join(root, u);
  if (!f.startsWith(root) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': types[path.extname(f)] ?? 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
}).listen(0);
const port = server.address().port;

// [vue, largeur, hauteur, suffixe] : 16:9 pour l'ordinateur, 4:5 pour le téléphone.
const S = preview ? 0.4 : 1;
const jobs = ['large', 'facade', 'bassin', 'salon', 'repas', 'vue'].filter((v) => !only || v === only).flatMap((v) => [
  [v, 2400, 1350, ''], ...(['large', 'facade', 'bassin'].includes(v) ? [[v, 1080, 1350, '-m']] : []),
]);
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  for (const [v, w, h, suf] of jobs) {
    const p = await browser.newPage();
    p.on('pageerror', (e) => console.error(e));
    p.on('console', (m) => m.type() === 'error' && console.error(m.text()));
    await p.goto(`http://127.0.0.1:${port}/`);
    await p.waitForFunction(() => window.ready);
    const W = Math.round(w * S), H = Math.round(h * S);
    for (const [type, ext, q] of preview ? [['image/jpeg', 'jpg', 0.8]] : [['image/webp', 'webp', 0.86], ['image/jpeg', 'jpg', 0.86]]) {
      const url = await p.evaluate(([v, W, H, type, q]) => window.shot(v, W, H, type, q), [v, W, H, type, q]);
      fs.writeFileSync(path.join(out, `${v}${suf}.${ext}`), Buffer.from(url.split(',')[1], 'base64'));
      if (preview || suf === '-m') break;   // téléphone : WebP seulement
    }
    await p.close();
    console.log(`${v}${suf}`);
  }
} finally { await browser.close(); server.close(); }
console.log(`Vues écrites dans ${out}`);
