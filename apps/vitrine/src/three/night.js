// La villa du plein jour à la nuit : soleil de Provence, puis crépuscule, puis baies et appliques dorées.
// Sert en direct sur la vitrine (WebGL) et hors ligne pour les images de secours (scripts/renders.mjs).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { villa } from './villa.js';

const GOLD = 0xffb766;
const Z = -2;                       // la maison est posée 2 m en retrait de l'origine

/** Points de vue nommés (images fixes) ; `m` : cadrage vertical pour le téléphone. */
export const VIEWS = {
  large: { pos: [-22, 3.6, 30], at: [3, 2.6, -1], fov: 30, m: { pos: [-24, 3.4, 33], at: [0, 4.2, -2], fov: 48 } },
  facade: { pos: [1.5, 1.6, 30], at: [1.5, 2.6, -2], fov: 32, m: { pos: [-2, 1.6, 30], at: [-2, 4, -2], fov: 46 } },
  bassin: { pos: [-6.5, 0.9, 13.5], at: [9, 1.4, 4], fov: 38, m: { pos: [-6.5, 1.1, 13.5], at: [6, 2.6, 3], fov: 56 } },
  // À l'intérieur : le séjour, la salle à manger, la vue sur le bassin depuis le canapé.
  // (coordonnées du monde : la maison est posée à z = -2)
  salon: { pos: [1.3, 1.6, -3.0], at: [1.6, 1.2, -8], fov: 52 },
  repas: { pos: [1.0, 1.7, -3.6], at: [-5.2, 1.1, -6.4], fov: 52 },
  vue: { pos: [-1.2, 1.45, -6.6], at: [3.2, 0.9, 6.8], fov: 52 },
};

function skyDome() {
  return new THREE.Mesh(new THREE.SphereGeometry(600, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, low: { value: new THREE.Color() }, stars: { value: 1 } },
    vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 low; uniform float stars; varying vec3 p;
      float h(vec2 v){ return fract(sin(dot(v, vec2(12.9898,78.233))) * 43758.5453); }
      void main(){
        float y = p.y;
        vec3 c = mix(low, mid, smoothstep(-0.02, 0.12, y));
        c = mix(c, top, smoothstep(0.08, 0.55, y));
        vec2 g = floor(vec2(atan(p.z, p.x) * 420.0, y * 420.0));
        float s = step(0.9965, h(g)) * smoothstep(0.18, 0.5, y) * (0.35 + 0.65 * h(g + 3.1));
        c += vec3(s) * 0.55 * stars;
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
}

function silhouettes() {
  const g = new THREE.Group();
  const dark = new THREE.MeshStandardMaterial({ color: 0x0b1320, roughness: 1 });
  const darker = new THREE.MeshStandardMaterial({ color: 0x070c15, roughness: 1 });
  for (let i = 0; i < 11; i++) {
    const h = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 12), i % 2 ? dark : darker);
    const a = -1.1 + i * 0.26;
    h.scale.set(60 + (i % 3) * 30, 10 + (i % 4) * 5, 40);
    h.position.set(Math.sin(a) * 260 + 30, -3, -Math.cos(a) * 260 + 30);
    g.add(h);
  }
  for (let i = 0; i < 34; i++) {
    const c = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 14), darker);
    const hh = 5 + ((i * 37) % 6);
    const w = 2.2 + (i % 3) * 0.9;
    c.scale.set(w, hh * 0.55, w);
    c.position.set(-80 + i * 5.4 + ((i * 13) % 4), hh * 0.35, -48 - ((i * 7) % 12));
    g.add(c);
  }
  g.userData.mats = [dark, darker];
  return g;
}

/**
 * Construit la scène. Qualité : 'high' (miroir du bassin, halo, toutes les lumières),
 * 'mid' (halo, lumières réduites), 'low' (ni miroir ni halo, lumières principales seulement).
 */
export function buildNight(r, quality = 'high') {
  const hi = quality === 'high', lo = quality === 'low';
  const scene = new THREE.Scene();
  const sky = skyDome();
  scene.add(sky);
  scene.fog = new THREE.Fog(0x16233a, 70, 340);

  const land = new THREE.Mesh(new THREE.CircleGeometry(320, 64), new THREE.MeshStandardMaterial({ color: 0x2a3a30, roughness: 1 }));
  land.rotation.x = -Math.PI / 2; land.receiveShadow = true;
  const hills = silhouettes();
  const hillMats = hills.userData.mats;
  scene.add(land, hills);

  const hemi = new THREE.HemisphereLight(0x6a84b8, 0x141a22, 1.35);
  scene.add(hemi);
  const moon = new THREE.DirectionalLight(0x9db4e0, 0.9);
  moon.position.set(40, 60, -30);
  moon.castShadow = true;
  const sm = hi ? 4096 : 2048;
  moon.shadow.mapSize.set(sm, sm);
  Object.assign(moon.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 200 });
  moon.shadow.radius = 6; moon.shadow.bias = -0.002; moon.shadow.normalBias = 0.08;
  scene.add(moon, moon.target);

  // Lumières dorées : leur intensité suit la tombée de la nuit (setNight).
  const golden = [];
  const add = (l, base) => { l.userData.base = base; golden.push(l); scene.add(l); if (l.target) scene.add(l.target); return l; };

  const house = villa(1);
  house.position.set(0, 0, Z);
  const glows = [];
  house.traverse((o) => {
    if (!o.isMesh) return;
    const m = o.material;
    if (m.emissive && m.emissiveIntensity > 1) { m.emissive = new THREE.Color(GOLD); m.emissiveIntensity = 0.95; glows.push(m); }
  });
  scene.add(house);

  // Étage : la lumière des baies se pose sur le toit et la terrasse.
  for (const [x, y, z, w] of [[-2.6, 4.7, -0.5, 4.4], [-6.6, 4.7, -0.5, 1.2]]) {
    const p = new THREE.PointLight(GOLD, 0, 9, 2);
    p.position.set(x, y, z + Z + 0.9);
    add(p, 1.1 * w);
  }
  // Rez-de-chaussée : vraies lampes dans le séjour, sur la table et dans la cuisine ; elles éclairent aussi la terrasse.
  const LAMP = 0xffc58a;
  for (const [x, y, z, p, d] of [[2.4, 1.95, -3.5, 3.2, 7], [-4.6, 2.05, -3.0, 3.4, 7], [0.6, 2.9, -1.8, 2.4, 9], [-5.0, 2.6, -5.3, 1.6, 5]]) {
    if (lo && p < 3) continue;
    const l = new THREE.PointLight(LAMP, 0, d, 1.6);
    l.position.set(x, y, z + Z);
    add(l, p);
  }
  // Un peu de lumière de la baie sur la terrasse (lumière d'appoint, sans ombre).
  const spill = new THREE.PointLight(LAMP, 0, 8, 2); spill.position.set(0.6, 1.6, 1.6 + Z); add(spill, 2.5);
  // Guirlande de la terrasse : une lumière douce qui retombe sur les lames.
  for (const x of [-4.3, 1.6]) { const gl = new THREE.PointLight(0xffc477, 0, 7, 2); gl.position.set(x, 2.3, 3.4 + Z); add(gl, lo ? 0 : 2.4); }

  const sconceMat = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: GOLD, emissiveIntensity: 0.6 });
  glows.push(sconceMat);
  const sconce = (x, y, z, nx, nz) => {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, 0.16), sconceMat);
    body.position.set(x + nx * 0.1, y, z + nz * 0.1);
    scene.add(body);
    for (const dir of lo ? [1] : [1, -1]) {
      const s = new THREE.SpotLight(GOLD, 0, 4.2, 0.42, 0.65, 1.6);
      s.position.set(x + nx * 0.18, y + dir * 0.1, z + nz * 0.18);
      s.target.position.set(x + nx * 0.18, y + dir * 3, z + nz * 0.18);
      add(s, 2.2);
    }
  };
  for (const x of [-8, -3.6, 3.8]) sconce(x, 1.85, 0.53 + Z, 0, 1);
  for (const x of [7.0, 10.2]) sconce(x, 1.7, -3.4 + 2.24 + Z, 0, 1);
  if (!lo) sconce(8.6 + 2.42, 1.7, -3.4 + Z, 1, 0);
  const ph = new THREE.PointLight(GOLD, 0, 7, 2); ph.position.set(10.4 - 2.4, 1.6, 9.4 + Z); add(ph, 4);

  const trees = [[-12.2, -6.5, 7.5], [-12.4, -3.6, 8.2], [-12.3, -0.8, 7.2], [-12.5, 2.0, 7.9], [14.2, 4.0, 6.8], [14.0, 6.5, 7.4], [-9.5, -11.2, 6]];
  for (const [i, [x, z, h]] of trees.entries()) {
    if (lo && i % 2) continue;
    const s = new THREE.SpotLight(0xffc98a, 0, h * 1.6, 0.36, 0.8, 1.4);
    s.position.set(x + 0.9, 0.15, z + Z + 1.1);
    s.target.position.set(x, h * 0.7, z + Z);
    add(s, i === trees.length - 1 ? 18 : 11);
  }

  // Bassin
  const px = 1.5, pz = 9.2 + Z, pw = 11, pd = 4;
  let mirror = null;
  if (hi) {
    house.traverse((o) => { if (o.isMesh && o.geometry.type === 'PlaneGeometry' && o.material.color?.getHex() === 0x0d2a2e) o.visible = false; });
    mirror = new Reflector(new THREE.PlaneGeometry(pw, pd), { textureWidth: 512, textureHeight: 256, color: 0x6f9fae, clipBias: 0.003 });
    mirror.rotation.x = -Math.PI / 2; mirror.position.set(px, 0.04, pz);
    scene.add(mirror);
  }
  const glowMat = new THREE.MeshBasicMaterial({ color: 0x22b3c4, transparent: true, opacity: 0, depthWrite: false });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(pw, pd), glowMat);
  glow.rotation.x = -Math.PI / 2; glow.position.set(px, 0.05, pz);
  scene.add(glow);
  for (const dx of lo ? [0] : [-3.5, 0, 3.5]) { const l = new THREE.PointLight(0x46d2e0, 0, 5, 2); l.position.set(px + dx, 0.3, pz); add(l, lo ? 4 : 2.2); }

  const bollard = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.5, metalness: 0.4 });
  const lens = new THREE.MeshBasicMaterial({ color: 0xffd9a0 });
  for (const [x, z] of [[-9.4, -0.5], [-9.4, 3.5], [-9.4, 7.5], [-4.8, 9.8], [8.2, 12.6], [-3.5, 12.6]]) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.55, 12), bollard);
    b.position.set(x, 0.28, z + Z); scene.add(b);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.04, 12), lens); top.position.set(x, 0.5, z + Z); scene.add(top);
    if (!lo) { const l = new THREE.PointLight(0xffc27a, 0, 4.5, 2); l.position.set(x, 0.5, z + Z); add(l, 2.2); }
  }

  // Plan proche à 5 cm : à l'intérieur, les murs et les meubles tout près de la caméra ne sont plus coupés.
  const camera = new THREE.PerspectiveCamera(30, 16 / 9, 0.05, 1400);

  // Lumière d'intérieur : un éclairage diffus de pièce (comme la lumière qui rebondit sur les murs),
  // qui ne monte qu'une fois la caméra entrée. Dehors, la nuit reste bleue et contrastée.
  const pmrem = new THREE.PMREMGenerator(r);
  const roomEnv = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  scene.environment = roomEnv;
  const INSIDE = { x0: -7.75, x1: 4.75, z0: -6.25 + Z, z1: -1.5 + Z };
  let inside = 0;
  function updateInside() {
    const p = camera.position;
    const k = Math.min(p.x - INSIDE.x0, INSIDE.x1 - p.x, p.z - INSIDE.z0, INSIDE.z1 - p.z, 3.2 - p.y);
    inside = Math.min(1, Math.max(0, (k + 0.3) / 1.2));
    scene.environmentIntensity = 0.04 + 0.42 * inside;
    hemi.intensity = hemiBase * (1 - 0.75 * inside);
    r.toneMappingExposure = 0.95 + 0.25 * inside;
  }
  let hemiBase = hemi.intensity;
  let composer = null, bloom = null;
  if (!lo) {
    composer = new EffectComposer(r);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(r.domElement.width, r.domElement.height), 0.32, 0.45, 0.86);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
  }
  r.toneMappingExposure = 0.95;

  const C = (h) => new THREE.Color(h);
  const DAY = { top: C(0x2f6fbf), mid: C(0x8db7df), low: C(0xe4ecf0), fog: C(0xc9dcec), hemi: 1.9, sun: C(0xfff0d8), sunI: 3.2, sky: C(0xcfe2ff), ground: C(0x5b5038), land: C(0x56703f), hill: C(0x6f8a68), far: 900 };
  const DUSK = { top: C(0x1d3358), mid: C(0x5d6f95), low: C(0xe0a56a), fog: C(0x4d5a78), hemi: 2.1, sun: C(0xffb27a), sunI: 1.6, sky: C(0x8a95c0), ground: C(0x2a2420), land: C(0x3a4a34), hill: C(0x1d2738), far: 420 };
  const NIGHT = { top: C(0x060d1a), mid: C(0x1b2c4a), low: C(0x6d5a58), fog: C(0x16233a), hemi: 1.35, sun: C(0x9db4e0), sunI: 0.9, sky: C(0x6a84b8), ground: C(0x141a22), land: C(0x2a3a30), hill: C(0x0b1320), far: 340 };
  const u = sky.material.uniforms;
  const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  const tmp = { top: C(0), mid: C(0), low: C(0), fog: C(0), sun: C(0), sky: C(0), ground: C(0), land: C(0), hill: C(0) };
  const mixP = (k, t) => (t < 0.5 ? DAY[k].clone().lerp(DUSK[k], t * 2) : DUSK[k].clone().lerp(NIGHT[k], t * 2 - 1));
  const mixN = (k, t) => (t < 0.5 ? DAY[k] + (DUSK[k] - DAY[k]) * t * 2 : DUSK[k] + (NIGHT[k] - DUSK[k]) * (t * 2 - 1));

  /** 0 = plein jour (soleil, maison éteinte), 0.5 = crépuscule, 1 = nuit (lumières allumées). */
  function setNight(t) {
    for (const k of Object.keys(tmp)) tmp[k] = mixP(k, t);
    u.top.value.copy(tmp.top); u.mid.value.copy(tmp.mid); u.low.value.copy(tmp.low);
    u.stars.value = ss(0.75, 1, t);
    scene.fog.color.copy(tmp.fog); scene.fog.far = mixN('far', t);
    moon.color.copy(tmp.sun); moon.intensity = mixN('sunI', t);
    hemi.color.copy(tmp.sky); hemi.groundColor.copy(tmp.ground);
    land.material.color.copy(tmp.land);
    hillMats[0].color.copy(tmp.hill); hillMats[1].color.copy(tmp.hill).multiplyScalar(0.7);
    hemiBase = mixN('hemi', t);
    hemi.intensity = hemiBase * (1 - 0.75 * inside);
    const on = ss(0.55, 0.9, t);
    for (const l of golden) l.intensity = l.userData.base * on;
    for (const m of glows) m.emissiveIntensity = (m === sconceMat ? 0.6 : 0.95) * (0.05 + 0.95 * on);
    glowMat.opacity = 0.5 * on;
  }
  setNight(1);

  return {
    scene, camera,
    setNight,
    setSize(w, h) {
      r.setSize(w, h, false);
      camera.aspect = w / h; camera.updateProjectionMatrix();
      const pr = r.getPixelRatio();
      if (composer) { composer.setPixelRatio(pr); composer.setSize(w, h); }
      if (bloom) bloom.setSize(w * pr * 0.5, h * pr * 0.5);
    },
    render() { updateInside(); composer ? composer.render() : r.render(scene, camera); },
    view(name) {
      const v0 = VIEWS[name], v = camera.aspect < 1 && v0.m ? v0.m : v0;
      camera.fov = v.fov; camera.position.set(...v.pos); camera.lookAt(...v.at); camera.updateProjectionMatrix();
    },
    dispose() { roomEnv.dispose(); r.dispose(); mirror?.dispose(); composer?.dispose(); },
  };
}
