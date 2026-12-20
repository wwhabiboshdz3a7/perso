// Scène 3D : la barre dorée du logo YB/SM, en relief et en métal.
// Au chargement elle est posée exactement entre « YB » et « SM » (le logo se recompose),
// puis elle se détache et accompagne le défilement de la page. Poussière d'or en fond.
import * as THREE from 'three';
import { RoomEnvironment } from '../vendor/RoomEnvironment.js';
import { BARRE } from '../commun/marque/barre.js';

export function lancer(canvas, { accent }, lireCible, reduit) {
  const rendu = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  rendu.setPixelRatio(Math.min(devicePixelRatio, 2));
  rendu.toneMapping = THREE.ACESFilmicToneMapping;
  rendu.toneMappingExposure = 0.9;
  rendu.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(rendu);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;

  const FOV = 35, DIST = 10;
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
  camera.position.set(0, 0, DIST);
  const hauteurVue = 2 * DIST * Math.tan(THREE.MathUtils.degToRad(FOV / 2));

  // Barre : contour relevé sur le logo (hauteur 100) → forme de hauteur 1, centrée
  const L = BARRE.largeur / 100;
  // contour lissé : bord gauche puis bord droit, en courbes (pas de marches sur la tranche)
  const v = ([x, y]) => new THREE.Vector2(x / 100 - L / 2, 0.5 - y / 100);
  const moitie = BARRE.points.length / 2;
  const gauche = BARRE.points.slice(0, moitie), droite = BARRE.points.slice(moitie);
  const echant = (pts) => pts.filter((_, i) => i % 4 === 0 || i === pts.length - 1).map(v);
  const g = echant(gauche), dr = echant(droite);
  const forme = new THREE.Shape();
  forme.moveTo(g[0].x, g[0].y); forme.splineThru(g.slice(1));
  forme.lineTo(dr[0].x, dr[0].y); forme.splineThru(dr.slice(1)); forme.closePath();
  const geo = new THREE.ExtrudeGeometry(forme, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.016, bevelSize: 0.007, bevelSegments: 6, curveSegments: 10 });
  geo.translate(0, 0, -0.025);
  geo.computeVertexNormals();
  const or = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(accent), metalness: 1, roughness: 0.34, clearcoat: 0.5, clearcoatRoughness: 0.25, envMapIntensity: 0.85 });
  const barre = new THREE.Mesh(geo, or);
  const pivot = new THREE.Group(); pivot.add(barre); scene.add(pivot);

  const lum = new THREE.DirectionalLight('#fff6e0', 1.6); lum.position.set(3, 4, 6); scene.add(lum);
  const contre = new THREE.PointLight(accent, 6, 20); contre.position.set(-3, -2, -2); scene.add(contre);

  // Poussière d'or
  const N = reduit ? 0 : 520, pos = new Float32Array(N * 3), vit = new Float32Array(N);
  for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - 0.5) * 22; pos[i * 3 + 1] = (Math.random() - 0.5) * 14; pos[i * 3 + 2] = -Math.random() * 12 + 2; vit[i] = 0.1 + Math.random() * 0.4; }
  const gPous = new THREE.BufferGeometry(); gPous.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const point = document.createElement('canvas'); point.width = point.height = 64;
  const pc = point.getContext('2d'); const rg = pc.createRadialGradient(32, 32, 0, 32, 32, 32); rg.addColorStop(0, 'rgba(255,240,200,1)'); rg.addColorStop(0.35, 'rgba(230,200,130,.55)'); rg.addColorStop(1, 'rgba(230,200,130,0)'); pc.fillStyle = rg; pc.fillRect(0, 0, 64, 64);
  const pous = new THREE.Points(gPous, new THREE.PointsMaterial({ size: 0.07, map: new THREE.CanvasTexture(point), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.75 }));
  scene.add(pous);

  let W = 1, H = 1;
  function taille() {
    W = innerWidth; H = innerHeight;
    rendu.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix();
  }
  addEventListener('resize', taille); taille();

  // Conversion : rectangle écran (px) → position et échelle dans la scène (plan z = 0)
  const largeurVue = () => hauteurVue * camera.aspect;
  const depuisEcran = (cx, cy, h) => ({ x: (cx / W - 0.5) * largeurVue(), y: -(cy / H - 0.5) * hauteurVue, s: (h / H) * hauteurVue });

  const souris = { x: 0, y: 0 }, lisse = { x: 0, y: 0 };
  addEventListener('pointermove', (e) => { souris.x = e.clientX / W - 0.5; souris.y = e.clientY / H - 0.5; }, { passive: true });

  const etat = { x: 0, y: 0, s: 1, rx: 0, ry: 0, rz: 0, o: 1 };
  const lerp = (a, b, t) => a + (b - a) * t;
  let t0 = performance.now(), premier = true;

  function image(t) {
    const dt = Math.min(0.05, (t - t0) / 1000); t0 = t;
    const c = lireCible(); // { logo: {cx,cy,h}, ouverture: 0..1, libre: {x,y,h,ry,rz}, defil }
    const a = c.logo ? depuisEcran(c.logo.cx, c.logo.cy, c.logo.h) : null;
    const b = depuisEcran((c.libre.x * 0.5 + 0.5) * W, (0.5 - c.libre.y * 0.5) * H, c.libre.h * H);
    const k = c.ouverture, e = k * k * (3 - 2 * k);
    lisse.x = lerp(lisse.x, souris.x, 0.06); lisse.y = lerp(lisse.y, souris.y, 0.06);
    const flottement = reduit ? 0 : Math.sin(t / 1400) * 0.04;
    const cible = a ? {
      x: lerp(a.x, b.x, e), y: lerp(a.y, b.y, e), s: lerp(a.s, b.s, e),
      rx: lerp(0, -0.12 + lisse.y * 0.5, e), ry: lerp(lisse.x * 0.25, c.libre.ry + lisse.x * 0.6, e) + flottement, rz: lerp(0, c.libre.rz, e),
    } : { ...b, rx: -0.12 + lisse.y * 0.5, ry: c.libre.ry + lisse.x * 0.6 + flottement, rz: c.libre.rz };
    // tant que le logo est fermé, la barre reste collée à son emplacement ; ensuite elle glisse en douceur
    const f = premier || k < 0.02 ? 1 : 1 - Math.pow(0.0015, dt);
    for (const p of ['x', 'y', 's', 'rx', 'ry', 'rz']) etat[p] = lerp(etat[p], cible[p], f);
    premier = false;
    pivot.position.set(etat.x, etat.y, 0); pivot.scale.setScalar(etat.s);
    pivot.rotation.set(etat.rx, etat.ry + (c.defil || 0) * (reduit ? 0 : 1), etat.rz);
    if (N) { const p = gPous.attributes.position; for (let i = 0; i < N; i++) { p.array[i * 3 + 1] += vit[i] * dt * 0.25; if (p.array[i * 3 + 1] > 7) p.array[i * 3 + 1] = -7; } p.needsUpdate = true; pous.rotation.y = lisse.x * 0.08; pous.position.y = (c.defil || 0) * 0.6; }
    rendu.render(scene, camera);
    requestAnimationFrame(image);
  }
  requestAnimationFrame(image);
  return { couleur(hex) { or.color.set(hex); contre.color.set(hex); } };
}
