// Maquette de la villa, rendue hors ligne (navigateur sans écran) par scripts/renders.mjs.
// Volumes d'après la description : blancs, toits plats, annexe en bois, baies noires, terrasse en ipé,
// piscine vert-noir, cyprès, cèdre, pool house. Aucune cote réelle : c'est une maquette d'intention.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const C = {
  chalk: 0xefe9df, plaster: 0xf4f0e8, ipe: 0x7d4f33, ipeDark: 0x5b3824, glass: 0x0f1416, frame: 0x16191b,
  pool: 0x0d2a2e, coping: 0xe7e0d3, cypress: 0x56604f, cedar: 0x6a7262, trunk: 0x6d5a48, gravel: 0xe2dacb, grass: 0xd8d2c4, lawn: 0x8e9270,
};

const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...o });

function box(w, h, d, m, x, y, z, round = 0.04) {
  const g = round ? new RoundedBoxGeometry(w, h, d, 2, Math.min(round, w / 3, h / 3, d / 3)) : new THREE.BoxGeometry(w, h, d);
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y + h / 2, z);
  o.castShadow = o.receiveShadow = true;
  return o;
}

/** Baie vitrée noire avec cadre fin, posée sur une façade (axe z ou x). */
function bay(w, h, m, x, y, z, axis = 'z', glow = null) {
  const g = new THREE.Group();
  const frame = box(axis === 'z' ? w + 0.12 : 0.1, h + 0.12, axis === 'z' ? 0.1 : w + 0.12, m.frame, 0, -0.06, 0, 0.01);
  const glass = box(axis === 'z' ? w : 0.11, h, axis === 'z' ? 0.11 : w, glow ?? m.glass, 0, 0, 0, 0);
  glass.castShadow = false;
  g.add(frame, glass);
  // meneaux verticaux
  const n = Math.max(1, Math.round(w / 1.4));
  for (let i = 1; i < n; i++) {
    const t = -w / 2 + (w / n) * i;
    g.add(box(axis === 'z' ? 0.05 : 0.12, h, axis === 'z' ? 0.12 : 0.05, m.frame, axis === 'z' ? t : 0, 0, axis === 'z' ? 0 : t, 0));
  }
  g.position.set(x, y, z);
  return g;
}

function cypress(x, z, h, m) {
  const g = new THREE.Group();
  const geo = new THREE.SphereGeometry(1, 20, 24);
  const crown = new THREE.Mesh(geo, m.cypress);
  crown.scale.set(0.42 * h / 5, h / 2, 0.42 * h / 5);
  crown.position.y = h / 2 + 0.25;
  crown.castShadow = crown.receiveShadow = true;
  const trunk = box(0.12, 0.5, 0.12, m.trunk, 0, 0, 0, 0);
  g.add(trunk, crown);
  g.position.set(x, 0, z);
  return g;
}

function cedar(x, z, m) {
  // Cèdre de l'Atlas : étages horizontaux irréguliers, chacun fait de plusieurs masses.
  const g = new THREE.Group();
  g.add(box(0.35, 3.6, 0.35, m.trunk, 0, 0, 0, 0.05));
  const blob = new THREE.SphereGeometry(1, 16, 10);
  const tiers = [[3.8, 1.8, 9], [3.2, 2.9, 8], [2.6, 3.9, 7], [1.9, 4.8, 6], [1.0, 5.6, 4]];
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (const [r, y, n] of tiers) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd() * 0.6, d = r * (0.35 + rnd() * 0.45);
      const t = new THREE.Mesh(blob, m.cedar);
      t.scale.set(r * (0.45 + rnd() * 0.25), 0.32 + rnd() * 0.18, r * (0.4 + rnd() * 0.2));
      t.position.set(Math.cos(a) * d, y + rnd() * 0.35, Math.sin(a) * d);
      t.rotation.y = a;
      t.castShadow = t.receiveShadow = true;
      g.add(t);
    }
  }
  g.position.set(x, 0, z);
  return g;
}

/** La maison et son jardin. `night` (0..1) allume les baies et la piscine. */
export function villa(night = 0) {
  const warm = new THREE.Color(0xffb46a);
  const m = {
    wall: mat(C.plaster, { roughness: 0.92 }),
    ipe: mat(C.ipe, { roughness: 0.7 }),
    ipeDark: mat(C.ipeDark, { roughness: 0.75 }),
    frame: mat(C.frame, { roughness: 0.5, metalness: 0.3 }),
    glass: mat(C.glass, { roughness: 0.08, metalness: 0.6, emissive: warm, emissiveIntensity: night * 2.2 }),
    pool: mat(C.pool, { roughness: 0.05, metalness: 0.2, emissive: new THREE.Color(0x2b6f70), emissiveIntensity: night * 0.32 }),
    coping: mat(C.coping, { roughness: 0.9 }),
    cypress: mat(C.cypress, { roughness: 1 }),
    cedar: mat(C.cedar, { roughness: 1 }),
    trunk: mat(C.trunk, { roughness: 1 }),
    gravel: mat(C.gravel, { roughness: 1 }),
  };
  const g = new THREE.Group();

  // Volume principal (rez-de-chaussée) et volume haut décalé : toits plats à acrotère fin.
  g.add(box(13, 3.2, 7, m.wall, -1.5, 0, -3));
  g.add(box(13.2, 0.25, 7.2, m.wall, -1.5, 3.2, -3, 0.02));
  g.add(box(8, 2.9, 6, m.wall, -3.5, 3.45, -3.8));
  g.add(box(8.2, 0.25, 6.2, m.wall, -3.5, 6.35, -3.8, 0.02));
  // Baies noires, façade jardin (z+)
  g.add(bay(5.6, 2.5, m, 0.6, 0.2, 0.52, 'z'));
  g.add(bay(2.4, 2.5, m, -5.6, 0.2, 0.52, 'z'));
  g.add(bay(4.4, 2.1, m, -2.6, 3.65, -0.78, 'z'));
  g.add(bay(1.2, 2.1, m, -6.6, 3.65, -0.78, 'z'));
  // pignon est
  g.add(bay(2.6, 2.4, m, 5.02, 0.25, -3.2, 'x'));
  // débord de toit au-dessus de la grande baie (casquette)
  g.add(box(6.6, 0.18, 1.6, m.wall, 0.6, 3.0, 1.2, 0.02));

  // Annexe en bois : bardage vertical d'ipé à claire-voie.
  const ax = 8.6, az = -3.4;
  g.add(box(4.6, 3, 4.2, m.ipeDark, ax, 0, az));
  g.add(box(4.9, 0.2, 4.5, m.wall, ax, 3, az, 0.02));
  const slat = new THREE.BoxGeometry(0.07, 2.9, 0.09);
  const slats = new THREE.InstancedMesh(slat, m.ipe, 52);
  let k = 0;
  for (let i = 0; i < 26; i++) {
    const x = ax - 2.3 + 0.09 + i * 0.176;
    const mm = new THREE.Matrix4();
    mm.setPosition(x, 1.45, az + 2.16); slats.setMatrixAt(k++, mm);
    const mm2 = new THREE.Matrix4();
    mm2.makeRotationY(Math.PI / 2); mm2.setPosition(ax + 2.36, 1.45, az - 2.0 + i * 0.155); slats.setMatrixAt(k++, mm2);
  }
  slats.castShadow = slats.receiveShadow = true;
  g.add(slats);
  g.add(bay(1.6, 2.3, m, ax - 0.6, 0.15, az + 2.26, 'z'));

  // Terrasse en ipé : lames posées devant la maison.
  const deck = new THREE.Group();
  const plank = new THREE.BoxGeometry(0.16, 0.08, 16);
  const planks = new THREE.InstancedMesh(plank, m.ipe, 34);
  for (let i = 0; i < 34; i++) {
    const mm = new THREE.Matrix4();
    mm.makeRotationY(Math.PI / 2);
    mm.setPosition(0, 0.04, 0.6 + i * 0.165);
    planks.setMatrixAt(i, mm);
  }
  planks.receiveShadow = true;
  deck.add(planks);
  deck.position.set(0.5, 0, 0.1);
  g.add(deck);

  // Piscine : bassin vert-noir, margelle claire.
  const px = 1.5, pz = 9.2, pw = 11, pd = 4;
  g.add(box(pw + 1.2, 0.12, 0.6, m.coping, px, 0, pz - pd / 2 - 0.3, 0.02));
  g.add(box(pw + 1.2, 0.12, 0.6, m.coping, px, 0, pz + pd / 2 + 0.3, 0.02));
  g.add(box(0.6, 0.12, pd, m.coping, px - pw / 2 - 0.3, 0, pz, 0.02));
  g.add(box(0.6, 0.12, pd, m.coping, px + pw / 2 + 0.3, 0, pz, 0.02));
  const water = new THREE.Mesh(new THREE.PlaneGeometry(pw, pd), m.pool);
  water.rotation.x = -Math.PI / 2; water.position.set(px, 0.05, pz); water.receiveShadow = true;
  g.add(water);

  // Pool house : petit volume blanc, pergola en ipé.
  const hx = 10.4, hz = 9.4;
  g.add(box(3.4, 2.6, 3, m.wall, hx, 0, hz));
  g.add(box(3.6, 0.18, 3.2, m.wall, hx, 2.6, hz, 0.02));
  for (let i = 0; i < 7; i++) g.add(box(0.08, 0.14, 3, m.ipe, hx - 4.6 + i * 0.36, 2.48, hz, 0.01));
  g.add(box(0.14, 2.5, 0.14, m.ipeDark, hx - 4.6, 0, hz - 1.4, 0.02));
  g.add(box(0.14, 2.5, 0.14, m.ipeDark, hx - 4.6, 0, hz + 1.4, 0.02));
  g.add(bay(1.4, 2.0, m, hx - 1.72, 0.1, hz, 'x'));

  // Allée de gravier
  const path = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 9), m.gravel);
  path.rotation.x = -Math.PI / 2; path.position.set(-9.4, 0.015, 3.5); path.receiveShadow = true;
  g.add(path);

  // Cyprès en rang, cèdre au coin.
  [[-12.2, -6.5, 7.5], [-12.4, -3.6, 8.2], [-12.3, -0.8, 7.2], [-12.5, 2.0, 7.9], [14.2, 4.0, 6.8], [14.0, 6.5, 7.4]]
    .forEach(([x, z, h]) => g.add(cypress(x, z, h, m)));
  g.add(cedar(-9.5, -11.2, m));
  g.traverse((o) => { if (o.isMesh) o.castShadow = o.castShadow !== false; });
  return g;
}

export function renderer(canvas, w, h) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setPixelRatio(1);
  r.setSize(w, h, false);
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.VSMShadowMap;
  return r;
}

function sun(scene, shadowSize = 44) {
  const s = new THREE.DirectionalLight(0xfff3e2, 3.2);
  s.castShadow = true;
  s.shadow.mapSize.set(4096, 4096);
  Object.assign(s.shadow.camera, { left: -shadowSize, right: shadowSize, top: shadowSize, bottom: -shadowSize, near: 1, far: 160 });
  s.shadow.radius = 9;
  s.shadow.blurSamples = 24;
  s.shadow.bias = -0.0004;
  scene.add(s, s.target);
  return s;
}

/**
 * Tour de la maquette : la maison sur un socle rond (le cadran), lumière fixe.
 * layer 'object' : maquette + socle (fond transparent) ; layer 'shadow' : ombre portée seule, sur la page.
 */
export function turntable(r) {
  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(r);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  const s = sun(scene, 30);
  s.position.set(-46, 30, 22);

  const model = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(19.5, 19.8, 1.1, 128), mat(C.chalk, { roughness: 0.95 }));
  base.position.y = -0.55; base.castShadow = base.receiveShadow = true;
  // Fines graduations sur la tranche du socle : 60 traits, comme un cadran.
  const tick = new THREE.BoxGeometry(0.05, 0.5, 0.06);
  const ticks = new THREE.InstancedMesh(tick, mat(0x8f877a, { roughness: 0.9 }), 60);
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2, mm = new THREE.Matrix4();
    mm.makeRotationY(-a); mm.setPosition(Math.cos(a) * 19.68, -0.5, Math.sin(a) * 19.68);
    ticks.setMatrixAt(i, mm);
  }
  const ground = new THREE.Mesh(new THREE.CircleGeometry(19.2, 96), mat(C.grass, { roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = 0.005; ground.receiveShadow = true;
  // La maquette reste blanche : seuls l'ipé, l'eau et la végétation gardent une couleur.
  const house = villa(0);
  house.position.set(-0.5, 0, -1.6);
  model.add(base, ticks, ground, house);
  model.position.y = 1.1;
  scene.add(model);

  // La page : reçoit l'ombre portée (passe « ombre » seulement).
  const page = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.ShadowMaterial({ opacity: 0.22 }));
  page.rotation.x = -Math.PI / 2; page.receiveShadow = true;
  scene.add(page);

  const cam = new THREE.PerspectiveCamera(14.5, 4 / 3, 10, 600);
  cam.position.set(0, 58, 152);
  cam.lookAt(0, 3.5, 0);

  const hidden = [];
  model.traverse((o) => { if (o.isMesh) hidden.push(o); });

  return {
    camera: cam,
    frame(i, total, pass) {
      model.rotation.y = (i / total) * Math.PI * 2;
      page.visible = pass === 'shadow';
      for (const o of hidden) {
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        for (const mm of ms) { mm.colorWrite = pass === 'object'; mm.depthWrite = pass === 'object'; }
      }
      r.setClearColor(0x000000, 0);
      r.render(scene, cam);
    },
  };
}

/** Grain du sol : bruit doux, pour éviter l'aplat numérique. */
function grain() {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const x = c.getContext('2d'), img = x.createImageData(512, 512);
  for (let i = 0; i < img.data.length; i += 4) { const v = 215 + Math.random() * 40; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
  x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(60, 60); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Collines lointaines et rideaux d'arbres : casse la ligne d'horizon. */
function hills() {
  const g = new THREE.Group();
  const m1 = mat(0x7b8068, { roughness: 1 }), m2 = mat(0x5f6656, { roughness: 1 });
  for (let i = 0; i < 9; i++) {
    const h = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 12), i % 2 ? m1 : m2);
    const a = -0.9 + i * 0.32;
    h.scale.set(70 + (i % 3) * 25, 9 + (i % 4) * 4, 40);
    h.position.set(Math.sin(a) * 230 + 40, -2, -Math.cos(a) * 230 + 30);
    g.add(h);
  }
  const cm = mat(C.cypress, { roughness: 1 });
  for (let i = 0; i < 26; i++) {
    const c = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 12), cm);
    const h = 4 + ((i * 37) % 5);
    c.scale.set(0.5 + (i % 3) * 0.6, h, 0.5 + (i % 3) * 0.6);
    c.position.set(-60 + i * 6.5 + ((i * 13) % 4), h * 0.8, -42 - ((i * 7) % 9));
    c.castShadow = true;
    g.add(c);
  }
  return g;
}

/** Le jardin du jour au crépuscule, point de vue fixe, à hauteur d'homme un peu relevée. */
export function dusk(r) {
  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(r);
  const envTex = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;

  const sky = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { top: { value: new THREE.Color() }, bottom: { value: new THREE.Color() } },
    vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 p; void main(){ float t = smoothstep(-0.01, 0.2, p.y); gl_FragColor = vec4(mix(bottom, top, t), 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
  }));
  scene.add(sky);

  const land = new THREE.Mesh(new THREE.CircleGeometry(300, 64), mat(C.lawn, { roughness: 1, map: grain() }));
  land.rotation.x = -Math.PI / 2; land.receiveShadow = true;
  scene.add(land);

  const hemi = new THREE.HemisphereLight(0xdfe8f0, 0x6b6450, 0.8);
  scene.add(hemi);
  const s = sun(scene, 40);
  const cam = new THREE.PerspectiveCamera(30, 16 / 9, 1, 1200);
  cam.position.set(-21, 4.4, 31);
  cam.lookAt(3, 3.0, 0);
  scene.fog = new THREE.Fog(0xffffff, 60, 300);
  scene.add(hills());

  let house = null;
  const lerp = (a, b, t) => a + (b - a) * t;
  const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t);

  return {
    camera: cam, scene, sky,
    house: () => house,
    frame(i, total) {
      const t = i / (total - 1);                        // 0 = après-midi, 1 = crépuscule
      if (house) scene.remove(house);
      house = villa(Math.max(0, (t - 0.45) / 0.55));
      house.position.set(0, 0, -2);
      scene.add(house);
      const elev = lerp(42, -3, t) * Math.PI / 180, az = lerp(200, 255, t) * Math.PI / 180;
      s.position.set(Math.cos(az) * 80 * Math.cos(elev), Math.max(0.5, Math.sin(elev) * 80), Math.sin(az) * 80 * Math.cos(elev));
      s.intensity = Math.max(0, lerp(3.4, 0, Math.pow(t, 1.3)));
      s.color = mix(0xfff1dc, 0xff8a3d, Math.min(1, t * 1.25));
      hemi.intensity = lerp(0.9, 0.32, t);
      hemi.color = mix(0xdfe8f0, 0x41557a, t);
      scene.environmentIntensity = lerp(0.5, 0.05, t);
      sky.material.uniforms.top.value = t < 0.6 ? mix(0xa9c3d3, 0x4f6684, t / 0.6) : mix(0x4f6684, 0x1a2336, (t - 0.6) / 0.4);
      sky.material.uniforms.bottom.value = t < 0.6 ? mix(0xf1e6d2, 0xf2b27c, t / 0.6) : mix(0xf2b27c, 0x8a5a4c, (t - 0.6) / 0.4);
      scene.fog.color = sky.material.uniforms.bottom.value.clone();
      r.toneMappingExposure = lerp(1.0, 1.25, t);
      r.render(scene, cam);
    },
  };
}

/**
 * Midi, de face, en deux plans pour la parallaxe : « back » = tout, « front » = premier plan seul
 * (piscine, margelle, pool house, terrasse), détouré, les autres objets ne servant qu'à masquer.
 */
export function noonLayers(r) {
  const d = dusk(r);
  const scene = d.scene;
  const cam = d.camera;
  cam.fov = 29;
  cam.position.set(-1, 3.6, 38);
  cam.lookAt(3, 3.4, 0);
  cam.updateProjectionMatrix();
  return {
    camera: cam,
    frame(_i, _n, pass) {
      d.frame(2, 24);                                    // début d'après-midi, ombre nette
      if (pass === 'back') {
        // arrière-plan sans le premier plan (sinon il apparaîtrait deux fois quand les plans glissent)
        const fg = [];
        d.house().traverse((o) => {
          if (!o.isMesh) return;
          let c;
          if (o.isInstancedMesh) { o.computeBoundingBox(); c = o.boundingBox.getCenter(new THREE.Vector3()).applyMatrix4(o.matrixWorld); }
          else c = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3());
          if (c.z > 1) fg.push(o);
        });
        for (const o of fg) { o.material = o.material.clone(); o.material.colorWrite = false; o.material.depthWrite = false; o.castShadow = false; }
        r.render(scene, cam);
      }
      if (pass === 'front') {
        const fg = new Set();
        // premier plan : tout ce dont le centre est à plus de 3 m devant la façade (terrasse, bassin, pool house…)
        d.house().traverse((o) => {
          if (!o.isMesh) return;
          let c;
          if (o.isInstancedMesh) { o.computeBoundingBox(); c = o.boundingBox.getCenter(new THREE.Vector3()).applyMatrix4(o.matrixWorld); }
          else c = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3());
          if (c.z > 1) fg.add(o);
        });
        // matériaux partagés : on clone pour le premier plan
        scene.traverse((o) => {
          if (!o.material || o === d.sky) return;
          if (fg.has(o)) { o.material = o.material.clone(); o.material.colorWrite = true; }
          else { o.material = o.material.clone(); o.material.colorWrite = false; }
        });
        d.sky.visible = false;
        r.setClearColor(0x000000, 0);
        r.clear();
        r.render(scene, cam);
      }
    },
  };
}
