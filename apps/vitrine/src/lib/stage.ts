// Visite en direct (WebGL) : la caméra suit un trajet piloté par le défilement, du ciel jusqu'au séjour.
// Repli : si WebGL manque, si le mouvement est réduit ou si l'appareil est trop lent, l'appelant affiche les images fixes.
import * as THREE from 'three';
import { renderer } from '../three/villa.js';
import { buildNight, type Quality } from '../three/night.js';

type Key = { pos: [number, number, number]; at: [number, number, number]; fov: number; night: number };

/** Le trajet (coordonnées du monde ; la maison est posée à z = -2, la baie ouverte est en x 0,6 → 2,0, z -1,6). */
export const PATH: Key[] = [
  { pos: [-36, 13, 46], at: [3, 0.5, -2], fov: 30, night: 0 },     // le domaine de loin, en plein jour
  { pos: [-23, 4.4, 31], at: [2.5, 2.6, -1], fov: 32, night: 0.12 },  // le jardin, les cyprès
  { pos: [2.2, 1.9, 24], at: [1.4, 2.5, -2], fov: 34, night: 0.3 },  // face à la maison et à son reflet
  { pos: [2.1, 1.55, 3.8], at: [2.0, 1.5, -4], fov: 46, night: 0.55 },  // au bord du bassin, devant la baie ouverte
  { pos: [1.6, 1.6, -3.0], at: [1.6, 1.25, -8], fov: 54, night: 0.72 },  // dans le séjour
  { pos: [1.0, 1.7, -3.7], at: [-5.2, 1.1, -6.4], fov: 54, night: 0.86 }, // la salle à manger
  { pos: [-1.2, 1.45, -6.6], at: [3.2, 0.9, 6.8], fov: 54, night: 1 }, // depuis le canapé, la nuit sur le bassin
];

export function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch { return false; }
}

function pickQuality(): Quality {
  const coarse = matchMedia('(pointer: coarse)').matches;
  const cores = navigator.hardwareConcurrency || 4;
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  if (coarse || cores <= 4 || mem <= 4) return coarse && (cores <= 4 || mem <= 3) ? 'low' : 'mid';
  return 'high';
}

export type Stage = { setProgress(p: number): void; dispose(): void; quality: Quality };

export function stage(canvas: HTMLCanvasElement, onSlow?: () => void): Stage {
  const quality = pickQuality();
  const w0 = canvas.clientWidth || innerWidth, h0 = canvas.clientHeight || innerHeight;
  const r = renderer(canvas, w0, h0, true);
  if (quality !== 'high') r.setPixelRatio(Math.min(devicePixelRatio || 1, quality === 'low' ? 1 : 1.4));
  const s = buildNight(r, quality);
  // Rien ne bouge dans la scène : les ombres sont calculées une fois, pas à chaque image.
  r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = true;
  const cam = s.camera;

  const v = (a: number[]) => new THREE.Vector3(a[0], a[1], a[2]);
  const posCurve = new THREE.CatmullRomCurve3(PATH.map((k) => v(k.pos)), false, 'centripetal');
  const atCurve = new THREE.CatmullRomCurve3(PATH.map((k) => v(k.at)), false, 'centripetal');
  const n = PATH.length - 1;

  let target = 0, cur = 0, mx = 0, my = 0, sx = 0, sy = 0;
  const pos = new THREE.Vector3(), at = new THREE.Vector3();
  let dirty = true;
  const resize = () => {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    s.setSize(w, h); dirty = true;
  };
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  const onMove = (e: PointerEvent) => { mx = (e.clientX / innerWidth) * 2 - 1; my = (e.clientY / innerHeight) * 2 - 1; dirty = true; };
  addEventListener('pointermove', onMove, { passive: true });

  let visible = true, raf = 0, frames = 0, slow = false, last = performance.now(), drew = false, spent = 0;
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !raf) raf = requestAnimationFrame(loop); });
  io.observe(canvas);

  function place(p: number, damp = 0.08) {
    const u = Math.min(1, Math.max(0, p));
    posCurve.getPoint(u, pos); atCurve.getPoint(u, at);
    const f = u * n, i = Math.min(n - 1, Math.floor(f)), k = f - i;
    const e = k * k * (3 - 2 * k);
    const wide = cam.aspect < 1 ? 1.35 : 1;
    cam.fov = (PATH[i].fov + (PATH[i + 1].fov - PATH[i].fov) * e) * wide;
    s.setNight(PATH[i].night + (PATH[i + 1].night - PATH[i].night) * e);
    // Léger regard qui suit la souris : la scène respire sans jamais quitter le trajet.
    sx += (mx - sx) * damp * 0.6; sy += (my - sy) * damp * 0.6;
    at.x += sx * 0.9; at.y -= sy * 0.45;
    cam.position.copy(pos); cam.lookAt(at); cam.updateProjectionMatrix();
  }

  function loop() {
    raf = 0;
    if (!visible || document.hidden) return;
    // Amorti réglé sur l'horloge, pas sur le nombre d'images : le mouvement reste égal même si l'appareil ralentit.
    const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
    const k = 1 - Math.exp(-dt * 5);
    const moving = Math.abs(target - cur) > 1e-5 || Math.abs(mx - sx) > 1e-3 || Math.abs(my - sy) > 1e-3;
    cur += (target - cur) * k;
    if (!moving && !dirty) { drew = false; raf = requestAnimationFrame(loop); return; }   // image inchangée : on ne redessine pas
    // Garde-fou : on ne compte que l'écart entre deux images dessinées à la suite (pas les pauses à l'arrêt).
    if (drew) { spent += dt * 1000; frames++; }
    drew = true;
    dirty = false;
    place(cur, k);
    s.render();
    // Garde-fou : si les 90 premières images sont trop lentes, on baisse la définition, puis on rend la main.
    if (frames >= 90) {
      const ms = spent / frames;
      frames = 0; spent = 0;
      if (ms > 45 && r.getPixelRatio() > 1) { r.setPixelRatio(1); resize(); }
      else if (ms > 70 && !slow) { slow = true; onSlow?.(); }
    }
    raf = requestAnimationFrame(loop);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !raf) raf = requestAnimationFrame(loop); });
  raf = requestAnimationFrame(loop);

  return {
    quality,
    setProgress(p) { target = p; if (!raf && visible) raf = requestAnimationFrame(loop); },
    dispose() { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); removeEventListener('pointermove', onMove); s.dispose(); },
  };
}
