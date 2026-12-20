import { CLE } from '../commun/donnees.js';
import { charger, surChangement } from '../commun/magasin.js';
import { barreDemo } from '../commun/contenu.js';
import { mainImmersif } from '../commun/gabarits-immersif.js';

const $ = (id) => document.getElementById(id);
const r = document.body.dataset.racine || '../';
const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
$('barre').innerHTML = barreDemo('immersif', r);

// Le contenu est déjà dans le HTML ; on ne le réécrit que si Yannick l'a modifié dans le studio.
function reafficher(d) { $('contenu').innerHTML = mainImmersif(d, r); brancher(); tailleParcours(); surDefil(); }

// Mots qui s'allument au centre de l'écran, photo qui se dévoile
let io, io2;
function observer() {
  io?.disconnect(); io2?.disconnect();
  io = new IntersectionObserver((es) => es.forEach((x) => x.target.classList.toggle('actif', x.isIntersecting)), { rootMargin: '-38% 0px -38% 0px' });
  document.querySelectorAll('.engagements dl>div').forEach((el) => io.observe(el));
  io2 = new IntersectionObserver((es) => es.forEach((x) => { if (x.isIntersecting) { x.target.classList.add('vu'); io2.unobserve(x.target); } }), { threshold: 0.2 });
  document.querySelectorAll('.transfert').forEach((el) => io2.observe(el));
}

// ---------- Défilement ----------
const lim = (v) => Math.max(0, Math.min(1, v));
let intro, logo, place, accroche, parcours, piste;
function brancher() { intro = $('intro'); logo = $('logo3d'); place = $('emplacement'); accroche = $('accroche'); parcours = $('parcours') || { hidden: true, style: {} }; piste = $('piste'); observer(); }
brancher();
const tete = $('tete');
let pIntro = 0;
if (localStorage.getItem(CLE)) setTimeout(() => reafficher(charger()));
surChangement((d) => reafficher(d));

// Position de la barre 3D selon la section au centre de l'écran (x, y : -1 à 1 ; h : part de la hauteur d'écran)
const POSES = {
  intro: { x: 0.52, y: 0, h: 0.7, ry: -0.55, rz: 0.12 },
  engagements: { x: 0.66, y: 0, h: 0.78, ry: 0.5, rz: -0.08 },
  services: { x: 0.8, y: 0.42, h: 0.26, ry: 0.5, rz: 0.35 },
  parcours: { x: 0.82, y: 0.3, h: 0.36, ry: 0.8, rz: 0.15 },
  transfert: { x: 0.86, y: -0.55, h: 0.34, ry: -0.4, rz: 0.2 },
  reseau: { x: 0.72, y: 0.3, h: 0.5, ry: 0.6, rz: -0.1 },
  actus: { x: 0.82, y: 0.45, h: 0.3, ry: 1.6, rz: 0 },
  contact: { x: 0.72, y: 0.05, h: 0.62, ry: 0.45, rz: -0.12 },
};
let pose = POSES.intro;

function surDefil() {
  const H = innerHeight;
  const r = intro.getBoundingClientRect();
  pIntro = lim(-r.top / Math.max(1, r.height - H));
  const o = lim((pIntro - 0.04) / 0.5);
  const ecart = o * o * (3 - 2 * o);
  logo.style.setProperty('--o', ecart.toFixed(4));
  accroche.style.setProperty('--a', lim((pIntro - 0.35) / 0.4).toFixed(4));
  $('defiler').style.opacity = 1 - lim(pIntro * 6);
  tete.classList.toggle('pleine', pIntro > 0.9 || r.bottom < H);

  if (!parcours.hidden) {
    const rp = parcours.getBoundingClientRect();
    const p = lim(-rp.top / Math.max(1, rp.height - H));
    const course = Math.max(0, piste.scrollWidth - innerWidth + 80);
    piste.style.transform = `translate3d(${-p * course}px,0,0)`;
    $('progression').style.transform = `scaleX(${p})`;
  }

  // section au centre
  let nom = 'intro';
  for (const s of document.querySelectorAll('main > section')) {
    const b = s.getBoundingClientRect();
    if (b.top < H * 0.55 && b.bottom > H * 0.45) { nom = s.id; break; }
  }
  if (pIntro < 1 && nom === 'intro') nom = 'intro';
  pose = POSES[nom] || POSES.intro;
  // téléphone : la barre reste au bord droit pour ne jamais passer sous le texte
  if (innerWidth < 760) pose = nom === 'intro' ? { x: 0.5, y: 0.5, h: 0.3, ry: -0.5, rz: 0.12 } : { ...pose, x: 1.0, y: Math.max(-0.5, Math.min(0.5, pose.y)), h: Math.min(pose.h, 0.36) };
}
function tailleParcours() {
  if (parcours.hidden || innerWidth < 760) { parcours.style.height = ''; return; }
  parcours.style.height = `${piste.scrollWidth - innerWidth + innerHeight * 1.4}px`;
}
addEventListener('scroll', surDefil, { passive: true });
addEventListener('resize', () => { tailleParcours(); surDefil(); });
document.fonts.ready.then(() => { tailleParcours(); surDefil(); });
tailleParcours(); surDefil();

// ---------- Scène 3D ----------
let scene = null;
function lireCible() {
  const b = place.getBoundingClientRect();
  const visibleLogo = pIntro < 1 && b.bottom > 0;
  return {
    logo: visibleLogo ? { cx: b.left + b.width / 2, cy: b.top + b.height / 2, h: b.height } : null,
    ouverture: lim((pIntro - 0.04) / 0.55),
    libre: pose,
    defil: Math.sin(scrollY * 0.0009) * 0.35,
  };
}
try {
  const { lancer } = await import('./scene.js');
  scene = lancer($('scene'), lireCible, reduit);
  document.body.classList.add('avec-3d');
} catch (err) {
  console.warn('3D indisponible, version sans relief', err);
}
