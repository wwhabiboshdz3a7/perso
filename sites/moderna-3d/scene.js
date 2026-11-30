// Scroll-driven 3D story: a procedural Gourd Chrome floor lamp.
// Everything is built in code (lathe profiles + a generated studio environment),
// so the page ships no 3D model file.
import * as THREE from './vendor/three.module.min.js';

const DAY = new THREE.Color('#ecebe7');
const NIGHT = new THREE.Color('#0c0b0a');
const INK_DAY = new THREE.Color('#14130f');
const INK_NIGHT = new THREE.Color('#f1ede4');

const FINISHES = {
  chrome: { color: new THREE.Color('#ffffff'), roughness: 0.05 },
  brass: { color: new THREE.Color('#e7bd6a'), roughness: 0.13 },
  black: { color: new THREE.Color('#3b3b3e'), roughness: 0.2 },
};

// Camera / layout keyframes. p = story progress (0..1).
// x = lamp offset (sign flips with the side the text is on), r = camera distance,
// h = camera height, t = look-at height, e = explode amount.
const KEYS = [
  { p: 0.0, x: 0.55, r: 3.4, h: 1.15, t: 0.78, e: 0, a: 0 },
  { p: 0.2, x: -0.55, r: 3.1, h: 1.35, t: 0.8, e: 0, a: 0.9 },
  { p: 0.4, x: 0.6, r: 5.0, h: 1.25, t: 1.12, e: 1, a: 2.2 },
  { p: 0.6, x: -0.36, r: 2.3, h: 1.05, t: 0.82, e: 0, a: 3.4 },
  { p: 0.8, x: 0.5, r: 3.5, h: 0.85, t: 0.8, e: 0, a: 4.6 },
  { p: 1.0, x: 0.5, r: 3.8, h: 0.8, t: 0.82, e: 0, a: 5.0 },
];

const smooth = (t) => t * t * (3 - 2 * t);
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const range = (v, a, b) => clamp01((v - a) / (b - a));

function sampleKeys(p) {
  let i = 0;
  while (i < KEYS.length - 2 && p > KEYS[i + 1].p) i++;
  const A = KEYS[i], B = KEYS[i + 1];
  const k = smooth(range(p, A.p, B.p));
  const out = {};
  for (const key of ['x', 'r', 'h', 't', 'e', 'a']) out[key] = A[key] + (B[key] - A[key]) * k;
  return out;
}

// --- geometry ---------------------------------------------------------------
function gourdProfile(h, neck, max) {
  const pts = [];
  const n = 48;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    // peak slightly below the middle, like a spun spinning-top
    const u = t < 0.46 ? t / 0.46 : 1 - (t - 0.46) / 0.54;
    const f = Math.pow(Math.sin((u * Math.PI) / 2), 0.75);
    pts.push(new THREE.Vector2(neck + (max - neck) * f, t * h));
  }
  return pts;
}

function plinthProfile() {
  const pts = [new THREE.Vector2(0, 0)];
  const R = 0.17, H = 0.034, rr = 0.012;
  for (let i = 0; i <= 8; i++) {
    const a = (-Math.PI / 2) + (i / 8) * (Math.PI / 2);
    pts.push(new THREE.Vector2(R - rr + Math.cos(a) * rr, rr + Math.sin(a) * rr));
  }
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * (Math.PI / 2);
    pts.push(new THREE.Vector2(R - rr + Math.cos(a) * rr, H - rr + Math.sin(a) * rr));
  }
  pts.push(new THREE.Vector2(0.03, H + 0.004), new THREE.Vector2(0, H + 0.004));
  return pts;
}

function cupProfile() {
  const pts = [];
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    pts.push(new THREE.Vector2(0.016 + 0.05 * Math.pow(t, 1.8), t * 0.06));
  }
  return pts;
}

function radialTexture(stops) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  stops.forEach(([o, col]) => grd.addColorStop(o, col));
  g.fillStyle = grd;
  g.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Studio environment: a soft box room with emissive panels, baked to PMREM.
function buildEnv(renderer, night) {
  const env = new THREE.Scene();
  const room = new THREE.Mesh(
    new THREE.BoxGeometry(12, 8, 12),
    new THREE.MeshBasicMaterial({ color: night ? 0x1c1612 : 0x9c9a95, side: THREE.BackSide })
  );
  room.position.y = 3;
  env.add(room);
  const panel = (w, h, color, pos, rot) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
    m.position.set(...pos);
    m.rotation.set(...rot);
    env.add(m);
  };
  if (night) {
    panel(1.6, 1.6, new THREE.Color(6, 3.6, 1.6), [0, 2.6, 0], [Math.PI / 2, 0, 0]);
    panel(0.5, 5, new THREE.Color(1.4, 0.85, 0.45), [-5.9, 2, -1], [0, Math.PI / 2, 0]);
    panel(0.5, 5, new THREE.Color(0.9, 0.55, 0.3), [5.9, 2, 1], [0, -Math.PI / 2, 0]);
    panel(5, 3, new THREE.Color(0.35, 0.25, 0.18), [0, 2, 5.9], [0, Math.PI, 0]);
    panel(12, 3, new THREE.Color(0.5, 0.3, 0.16), [0, -0.9, 0], [-Math.PI / 2, 0, 0]);
  } else {
    panel(5, 2, new THREE.Color(4, 4, 4), [0, 6.9, 0], [Math.PI / 2, 0, 0]);
    panel(0.6, 6, new THREE.Color(3, 3, 3), [-5.9, 2.5, -1.5], [0, Math.PI / 2, 0]);
    panel(0.6, 6, new THREE.Color(2.2, 2.2, 2.2), [5.9, 2.5, 1.5], [0, -Math.PI / 2, 0]);
    panel(3, 4, new THREE.Color(1.6, 1.6, 1.6), [2, 2.5, 5.9], [0, Math.PI, 0]);
    panel(12, 3, new THREE.Color(0.06, 0.06, 0.06), [0, -0.9, 0], [-Math.PI / 2, 0, 0]);
  }
  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromScene(env, 0.035);
  pmrem.dispose();
  return rt.texture;
}

export function createStory({ canvas, onReady }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = DAY.clone();
  scene.fog = new THREE.Fog(DAY.clone(), 4, 11);
  const envDay = buildEnv(renderer, false);
  const envNight = buildEnv(renderer, true);
  scene.environment = envDay;

  const camera = new THREE.PerspectiveCamera(34, 1, 0.05, 50);

  // seamless studio: the background is the floor; only a contact shadow and a light pool sit on y=0
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.1, 1.1),
    new THREE.MeshBasicMaterial({
      map: radialTexture([[0, 'rgba(0,0,0,.55)'], [0.35, 'rgba(0,0,0,.22)'], [1, 'rgba(0,0,0,0)']]),
      transparent: true, depthWrite: false,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.002;

  const pool = new THREE.Mesh(
    new THREE.PlaneGeometry(4, 4),
    new THREE.MeshBasicMaterial({
      map: radialTexture([[0, 'rgba(255,190,120,.55)'], [0.4, 'rgba(255,150,80,.14)'], [1, 'rgba(255,140,60,0)']]),
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0,
    })
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.003;

  // lamp
  const lamp = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.05, envMapIntensity: 1 });
  const parts = []; // { mesh, baseY, i }

  const plinth = new THREE.Mesh(new THREE.LatheGeometry(plinthProfile(), 96), metal);
  lamp.add(plinth);
  parts.push({ mesh: plinth, baseY: 0, i: 0 });

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.06, 24), metal);
  stem.position.y = 0.065;
  lamp.add(stem);
  parts.push({ mesh: stem, baseY: 0.065, i: 0.5 });

  const H = 0.17;
  const gourdGeo = new THREE.LatheGeometry(gourdProfile(H, 0.017, 0.083), 96);
  gourdGeo.computeVertexNormals();
  for (let k = 0; k < 6; k++) {
    const g = new THREE.Mesh(gourdGeo, metal);
    const y = 0.09 + k * H;
    g.position.y = y;
    lamp.add(g);
    parts.push({ mesh: g, baseY: y, i: k + 1, spin: k % 2 ? 1 : -1 });
  }
  const topY = 0.09 + 6 * H;
  const cup = new THREE.Mesh(new THREE.LatheGeometry(cupProfile(), 64), metal);
  cup.position.y = topY;
  lamp.add(cup);
  parts.push({ mesh: cup, baseY: topY, i: 7 });

  const globeMat = new THREE.MeshStandardMaterial({
    color: 0xf7f5f0, roughness: 0.55, metalness: 0,
    emissive: new THREE.Color('#ffc58a'), emissiveIntensity: 0,
  });
  const globe = new THREE.Mesh(new THREE.SphereGeometry(0.135, 64, 48), globeMat);
  const globeY = topY + 0.05 + 0.12;
  globe.position.y = globeY;
  lamp.add(globe);
  parts.push({ mesh: globe, baseY: globeY, i: 8.5 });

  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: radialTexture([[0, 'rgba(255,214,160,1)'], [0.18, 'rgba(255,180,110,.55)'], [0.5, 'rgba(255,140,60,.12)'], [1, 'rgba(255,120,40,0)']]),
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0,
  }));
  glow.scale.setScalar(1.6);
  glow.position.y = globeY;
  lamp.add(glow);

  const bulbLight = new THREE.PointLight(0xffb070, 0, 6, 1.6);
  bulbLight.position.y = globeY;
  lamp.add(bulbLight);

  // cord on the floor
  const cordCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, 0.01, -0.05), new THREE.Vector3(0.2, 0.008, -0.35),
    new THREE.Vector3(0.15, 0.008, -0.9), new THREE.Vector3(0.6, 0.008, -1.6), new THREE.Vector3(0.5, 0.008, -3.2),
  ]);
  const cord = new THREE.Mesh(
    new THREE.TubeGeometry(cordCurve, 80, 0.006, 8),
    new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.6 })
  );

  const stage = new THREE.Group(); // moves sideways; lamp rotates inside it
  stage.add(lamp, shadow, pool, cord);
  scene.add(stage);

  const hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 0.4);
  scene.add(hemi);

  // state
  let width = 1, height = 1, mobile = false;
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  const finishNow = { color: FINISHES.chrome.color.clone(), roughness: FINISHES.chrome.roughness };
  let finishTarget = FINISHES.chrome;
  let running = true;
  const tmpBg = new THREE.Color();
  const tmpInk = new THREE.Color();

  function resize() {
    const r = canvas.getBoundingClientRect();
    width = Math.max(1, r.width);
    height = Math.max(1, r.height);
    mobile = width < 820;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.fov = mobile ? 40 : 34;
    // phones: text sits at the bottom, so shift the picture up into the free space
    if (mobile) camera.setViewOffset(width, height, 0, height * 0.17, width, height);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener('resize', resize);
  window.addEventListener('pointermove', (e) => {
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
  }, { passive: true });

  // returns css colors so the DOM can follow the day→night shift
  function update(p, dt, time) {
    const k = sampleKeys(p);
    const night = smooth(range(p, 0.7, 0.9));
    const lit = smooth(range(p, 0.74, 0.92));

    // pointer easing
    const ease = 1 - Math.exp(-dt * 4);
    pointer.sx += (pointer.x - pointer.sx) * ease;
    pointer.sy += (pointer.y - pointer.sy) * ease;

    // layout: on phones the lamp sits centred above the text
    stage.position.x = mobile ? 0 : k.x;
    const r = mobile ? k.r * 1.5 : k.r;
    const ang = Math.sin(k.a) * 0.3 + pointer.sx * 0.12;
    camera.position.set(Math.sin(ang) * r, k.h + 0.08 + pointer.sy * -0.06, Math.cos(ang) * r);
    camera.lookAt(0, k.t, 0);
    lamp.rotation.y = p * Math.PI * 2.4 + time * 0.08;

    // explode: parts float apart along the axis, alternate gourds counter-rotate
    const e = smooth(k.e);
    for (const part of parts) {
      part.mesh.position.y = part.baseY + e * part.i * 0.075;
      part.mesh.rotation.y = part.spin ? part.spin * e * 0.9 : 0;
      part.mesh.position.x = part.spin ? Math.sin(part.i * 1.7) * e * 0.05 : 0;
    }
    glow.position.y = bulbLight.position.y = globe.position.y;
    shadow.material.opacity = 1 - e * 0.5;

    // finish
    const fe = 1 - Math.exp(-dt * 5);
    finishNow.color.lerp(finishTarget.color, fe);
    finishNow.roughness += (finishTarget.roughness - finishNow.roughness) * fe;
    metal.color.copy(finishNow.color);
    metal.roughness = finishNow.roughness;

    // day → night
    tmpBg.copy(DAY).lerp(NIGHT, night);
    scene.background.copy(tmpBg);
    scene.fog.color.copy(tmpBg);
    if (night > 0.5 && scene.environment !== envNight) scene.environment = envNight;
    if (night <= 0.5 && scene.environment !== envDay) scene.environment = envDay;
    metal.envMapIntensity = 0.25 + Math.abs(night - 0.5) * 1.5;
    hemi.intensity = 0.4 * (1 - night);
    renderer.toneMappingExposure = 1.05 - night * 0.15;

    const flicker = 1 + Math.sin(time * 13) * 0.006 * lit;
    globeMat.emissiveIntensity = lit * 2.6 * flicker;
    glow.material.opacity = lit * 0.95;
    bulbLight.intensity = lit * 6;
    pool.material.opacity = lit;

    renderer.render(scene, camera);

    tmpInk.copy(INK_DAY).lerp(INK_NIGHT, night);
    return { bg: '#' + tmpBg.getHexString(), ink: '#' + tmpInk.getHexString(), night };
  }

  // compile shaders up front so the first scroll frame does not hitch
  resize();
  renderer.compile(scene, camera);
  update(0, 0.016, 0);
  onReady && onReady();

  return {
    update,
    setFinish(name) { finishTarget = FINISHES[name] || FINISHES.chrome; },
    setRunning(v) { running = v; },
    get running() { return running; },
    resize,
  };
}
