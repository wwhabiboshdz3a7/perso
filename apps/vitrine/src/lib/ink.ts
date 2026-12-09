// Tache d'encre qui suit le curseur ou le doigt : métaballes dessinées en basse définition, floutées
// puis seuillées (contraste), ce qui donne un bord liquide. Couleur réglée par l'univers en cours.
// Canvas 2D, ~24 gouttes, 60 i/s ; coupée en mouvement réduit et quand l'onglet est caché.
import { reducedMotion } from './dom.ts';

type Drop = { x: number; y: number; vx: number; vy: number; r: number; life: number };

export function ink(host: HTMLElement = document.body) {
  // Pas d'encre sans vraie souris : au doigt, la tache resterait là où l'on a touché, sur le texte.
  if (reducedMotion() || !matchMedia('(hover: hover) and (pointer: fine)').matches) return { color(_: string, __?: 'multiply' | 'screen') { /* rien */ } };
  const view = document.createElement('canvas');
  view.className = 'ink';
  view.setAttribute('aria-hidden', 'true');
  host.appendChild(view);
  const ctx = view.getContext('2d')!;
  const SCALE = 0.25, PAD = 12;                        // calcul en quart de résolution
  const buf = document.createElement('canvas');
  const b = buf.getContext('2d')!;
  let w = 0, h = 0;
  const resize = () => {
    w = innerWidth; h = innerHeight;
    view.width = Math.ceil(w * SCALE); view.height = Math.ceil(h * SCALE);
    buf.width = view.width + 2 * PAD; buf.height = view.height + 2 * PAD;   // marge : le flou ne noircit pas les bords
  };
  resize();
  addEventListener('resize', resize);

  const touch = matchMedia('(pointer: coarse)').matches;
  const drops: Drop[] = [];
  const p = { x: w / 2, y: h * 0.6, tx: w / 2, ty: h * 0.6, active: !touch, speed: 0 };
  let color = '#14181B', dark = false;

  // L'encre s'efface au-dessus de ce qu'on remplit ou qu'on choisit : elle accompagne la lecture, jamais la saisie.
  const QUIET = 'form, input, textarea, select, label, .cal, .demo-flag';
  addEventListener('pointermove', (e) => {
    p.tx = e.clientX; p.ty = e.clientY;
    p.active = !(e.target instanceof Element && e.target.closest(QUIET));
  }, { passive: true });
  addEventListener('pointerdown', (e) => {
    if (e.target instanceof Element && e.target.closest(QUIET)) return;
    p.tx = p.x = e.clientX; p.ty = p.y = e.clientY;
    // au toucher : la goutte naît, s'étale, puis se résorbe
    for (let i = 0; i < 8; i++) drops.push({ x: e.clientX, y: e.clientY, vx: (Math.random() - 0.5) * 3, vy: (Math.random() - 0.5) * 3, r: 26 + Math.random() * 24, life: 1 });
  }, { passive: true });
  addEventListener('pointerleave', () => { if (!touch) p.active = false; });

  let raf = 0;
  const tick = () => {
    raf = requestAnimationFrame(tick);
    p.x += (p.tx - p.x) * 0.16; p.y += (p.ty - p.y) * 0.16;
    const dx = p.tx - p.x, dy = p.ty - p.y;
    p.speed = Math.min(1, Math.hypot(dx, dy) / 60);
    if (p.active && !touch && drops.length < 26) drops.push({ x: p.x, y: p.y, vx: dx * 0.04, vy: dy * 0.04, r: 16 + p.speed * 22, life: 1 });

    b.fillStyle = '#fff';
    b.fillRect(0, 0, buf.width, buf.height);
    b.fillStyle = '#000';
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      d.x += d.vx; d.y += d.vy; d.vx *= 0.92; d.vy *= 0.92;
      d.life -= touch ? 0.012 : 0.022;
      if (d.life <= 0) { drops.splice(i, 1); continue; }
      b.beginPath();
      b.arc(d.x * SCALE + PAD, d.y * SCALE + PAD, d.r * SCALE * Math.sqrt(d.life), 0, Math.PI * 2);
      b.fill();
    }
    if (p.active && !touch) { b.beginPath(); b.arc(p.x * SCALE + PAD, p.y * SCALE + PAD, (14 + p.speed * 10) * SCALE, 0, Math.PI * 2); b.fill(); }

    // Flou puis contraste : les gouttes proches fusionnent en une tache au bord net (blanc autour).
    ctx.globalCompositeOperation = 'source-over';
    ctx.filter = 'blur(4px) contrast(20)';
    ctx.drawImage(buf, -PAD, -PAD);
    ctx.filter = 'none';
    if (dark) {
      // fond noir, tache colorée → fusion « screen » sur fond sombre
      ctx.globalCompositeOperation = 'difference'; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, view.width, view.height);
      ctx.globalCompositeOperation = 'multiply';
    } else {
      // fond blanc, tache colorée → fusion « multiply » sur fond clair
      ctx.globalCompositeOperation = 'screen';
    }
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, view.width, view.height);
    ctx.globalCompositeOperation = 'source-over';
  };
  tick();
  document.addEventListener('visibilitychange', () => { cancelAnimationFrame(raf); if (!document.hidden) tick(); });

  return {
    color(c: string, blend: 'multiply' | 'screen' = 'multiply') { color = c; dark = blend === 'screen'; view.style.mixBlendMode = blend; },
  };
}
