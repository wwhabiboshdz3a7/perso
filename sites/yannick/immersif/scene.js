// Scène 3D : un ballon stylisé (panneaux pentagones aux couleurs de l'agence) au-dessus d'un terrain
// en lignes lumineuses. Il suit le défilement de la page et la souris.
import * as THREE from 'three';

export function lancer(canvas, couleurs, reduit) {
  const rendu = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  rendu.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 200);
  camera.position.set(0, 0.4, 9);

  // Ballon : icosaèdre subdivisé, faces autour des 12 sommets d'origine = pentagones
  const geo = new THREE.IcosahedronGeometry(1.5, 4);
  const base = new THREE.IcosahedronGeometry(1, 0); const pos0 = base.attributes.position; const sommets = [];
  for (let i = 0; i < pos0.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(pos0, i).normalize(); if (!sommets.some((s) => s.distanceTo(v) < 1e-3)) sommets.push(v); }
  const pos = geo.attributes.position; const cols = new Float32Array(pos.count * 3);
  const panneau = new THREE.Color(), blanc = new THREE.Color('#f4f1ea');
  const sombres = [];
  for (let f = 0; f < pos.count; f += 3) {
    const c = new THREE.Vector3(); for (let k = 0; k < 3; k++) c.add(new THREE.Vector3().fromBufferAttribute(pos, f + k)); c.normalize();
    const estPenta = sommets.some((s) => s.dot(c) > 0.94); sombres.push(estPenta);
  }
  function teinter(coul) {
    panneau.set(coul.fond);
    for (let f = 0, n = 0; f < pos.count; f += 3, n++) { const col = sombres[n] ? panneau : blanc; for (let k = 0; k < 3; k++) col.toArray(cols, (f + k) * 3); }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3)); geo.attributes.color.needsUpdate = true;
  }
  teinter(couleurs);
  const ballon = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: false, roughness: 0.38, metalness: 0.02 }));
  const aretes = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: couleurs.accent, transparent: true, opacity: 0 }));
  ballon.add(aretes);
  const groupe = new THREE.Group(); groupe.add(ballon); scene.add(groupe);

  // Anneau lumineux autour
  const anneau = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.012, 8, 160), new THREE.MeshBasicMaterial({ color: couleurs.accent, transparent: true, opacity: 0.7 }));
  anneau.rotation.x = Math.PI / 2.4; groupe.add(anneau);

  // Terrain : lignes d'un demi-terrain en perspective
  const terrain = new THREE.Group(); const matT = new THREE.LineBasicMaterial({ color: couleurs.accent, transparent: true, opacity: 0.22 });
  const ligne = (pts) => terrain.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts.map(([x, z]) => new THREE.Vector3(x, 0, z))), matT));
  ligne([[-14, -20], [14, -20], [14, 20], [-14, 20], [-14, -20]]); ligne([[-14, 0], [14, 0]]);
  const cercle = []; for (let a = 0; a <= 64; a++) cercle.push([Math.cos(a / 64 * Math.PI * 2) * 4.5, Math.sin(a / 64 * Math.PI * 2) * 4.5]); ligne(cercle);
  ligne([[-8, 20], [-8, 13], [8, 13], [8, 20]]); ligne([[-8, -20], [-8, -13], [8, -13], [8, -20]]);
  for (let i = -13; i <= 13; i += 2.6) ligne([[i, -20], [i, 20]]);
  terrain.children.forEach((l, n) => { if (n > 6) l.material = new THREE.LineBasicMaterial({ color: couleurs.accent, transparent: true, opacity: 0.05 }); });
  terrain.position.y = -3.2; scene.add(terrain);

  // Poussière lumineuse (projecteurs)
  const N = 700, pp = new Float32Array(N * 3); for (let i = 0; i < N; i++) { pp[i * 3] = (Math.random() - 0.5) * 30; pp[i * 3 + 1] = Math.random() * 14 - 3; pp[i * 3 + 2] = (Math.random() - 0.5) * 30; }
  const gp = new THREE.BufferGeometry(); gp.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  const points = new THREE.Points(gp, new THREE.PointsMaterial({ color: couleurs.clair, size: 0.035, transparent: true, opacity: 0.6 })); scene.add(points);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x334455, 1.8));
  const spot = new THREE.DirectionalLight(0xffffff, 2.2); spot.position.set(4, 6, 5); scene.add(spot);
  const contre = new THREE.PointLight(new THREE.Color(couleurs.accent), 30, 20); contre.position.set(-4, -1, -2); scene.add(contre);

  let sx = 0, sy = 0, mx = 0, my = 0, vit = 0, dernier = scrollY;
  addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; });
  function taille() { const w = innerWidth, h = innerHeight; rendu.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  addEventListener('resize', taille); taille();

  const t0 = performance.now();
  function boucle() {
    const t = (performance.now() - t0) / 1000;
    const p = scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight);
    vit += ((scrollY - dernier) - vit) * 0.1; dernier = scrollY;
    sx += (mx - sx) * 0.05; sy += (my - sy) * 0.05;
    const mobile = innerWidth < 760;
    // Trajet : à droite en haut de page, au centre puis à gauche, redescend vers le terrain
    const cible = new THREE.Vector3(mobile ? 0.6 : 2.6 - Math.sin(p * Math.PI * 1.5) * 4.2, (mobile ? 1.6 : 0.3) - p * 1.6 + Math.sin(t * 1.3) * 0.12, -p * 3);
    groupe.position.lerp(cible, 0.06);
    ballon.rotation.y += 0.004 + vit * 0.0015; ballon.rotation.x = t * 0.15 + p * 6;
    anneau.rotation.z = t * 0.3; anneau.scale.setScalar(1 + Math.sin(t * 2) * 0.02);
    terrain.rotation.y = sx * 0.2 + p * 0.6; terrain.position.z = p * 10 - 6;
    points.rotation.y = t * 0.02;
    camera.position.x = sx * 0.8; camera.position.y = 0.4 - sy * 0.5; camera.lookAt(0, -0.3, 0);
    rendu.render(scene, camera);
    if (!reduit) requestAnimationFrame(boucle);
  }
  boucle();
  return {
    couleurs(c) { teinter(c); aretes.material.color.set(c.accent); anneau.material.color.set(c.accent); matT.color.set(c.accent); contre.color.set(c.accent); points.material.color.set(c.clair); if (reduit) rendu.render(scene, camera); },
  };
}
