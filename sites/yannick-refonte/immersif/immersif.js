import { charger, appliquerDA, surChangement, echapper as e } from '../commun/magasin.js';
import { barreDemo, postsDuSite, carteActu, titreOr, mailto, SUJETS, mentionsLegales, photoTransfert } from '../commun/contenu.js';

const $ = (id) => document.getElementById(id);
let d = charger();
const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
const LIENS = [['engagements', 'Engagements'], ['services', 'Services'], ['parcours', 'Parcours'], ['reseau', 'Réseau'], ['contact', 'Contact']];

function rendre() {
  appliquerDA(d);
  const i = d.identite, s = d.site;
  const actus = postsDuSite(d).slice(0, 6);
  const visible = (k) => s.pages[k] && (k !== 'actus' || actus.length > 0);
  $('barre').innerHTML = barreDemo('immersif', '../');
  $('nav').innerHTML = LIENS.filter(([k]) => visible(k)).map(([k, t]) => `<a href="#${k}">${t}</a>`).join('');
  document.querySelectorAll('[data-page]').forEach((el) => { el.hidden = !visible(el.dataset.page); });

  $('hero-kicker').textContent = s.heroKicker;
  $('hero-titre').innerHTML = titreOr(s.heroTitre);
  $('hero-texte').textContent = s.heroTexte;
  $('hero-licence').textContent = `n° ${i.licence}`;

  $('eng-titre').textContent = s.engagementsTitre;
  $('liste-engagements').innerHTML = s.engagements.map(([t, x], n) => `<li><span class="num">0${n + 1}</span><h3>${e(t)}</h3><p>${e(x)}</p></li>`).join('');
  $('serv-titre').textContent = s.servicesTitre;
  $('liste-services').innerHTML = s.services.map(([t, x], n) => `<article class="service"><span class="num">0${n + 1}</span><h3>${e(t)}</h3><p>${e(x)}</p></article>`).join('');

  $('parc-titre').textContent = s.parcoursTitre;
  $('piste').innerHTML = s.parcours.map((p) => `<li><span class="annee">${e(p.annee)}</span><h3>${e(p.titre)}</h3><p>${e(p.texte)}</p></li>`).join('');

  const tr = s.transfert;
  $('tr-photo').src = photoTransfert(s); $('tr-photo').alt = tr.titre;
  $('tr-legende').textContent = tr.legende;
  $('tr-kicker').textContent = tr.kicker;
  $('tr-titre').textContent = tr.titre;
  $('tr-texte').textContent = tr.texte;
  $('tr-clubs').innerHTML = tr.etapes.map(([c, x], n, a) => `<li class="${n === a.length - 1 ? 'fin' : ''}"><b>${e(c)}</b>${x ? `<span>${e(x)}</span>` : ''}</li>`).join('');

  $('res-titre').textContent = s.reseauTitre;
  $('res-texte').textContent = s.reseauTexte;
  const suite = s.marches.map((m) => `<span>${e(m)}</span><i>/</i>`).join('');
  $('defile').innerHTML = suite + suite;
  $('marches').innerHTML = s.marches.map((m) => `<li>${e(m)}</li>`).join('');
  $('res-note').textContent = s.reseauNote;
  $('langues').innerHTML = s.langues.map(([l, niv]) => `<li><b>${e(l)}</b><span>${e(niv)}</span></li>`).join('');

  $('liste-actus').innerHTML = actus.map(carteActu).join('');

  $('ct-titre').textContent = s.contactTitre;
  $('ct-texte').textContent = s.contactTexte;
  $('profils').innerHTML = Object.values(SUJETS).map(([l, sujet]) => `<a class="profil" href="${e(mailto(i, sujet))}">${e(l)}<span aria-hidden="true">↗</span></a>`).join('');
  $('ct-mail').href = `mailto:${i.email}`; $('ct-mail').textContent = i.email;
  $('ct-reseaux').innerHTML = [
    i.linkedin && `<a href="${e(i.linkedin)}" target="_blank" rel="noopener">LinkedIn</a>`,
    i.instagram && `<a href="https://www.instagram.com/${e(i.instagram.replace('@', ''))}" target="_blank" rel="noopener">Instagram</a>`,
    i.telephone && `<a href="tel:${e(i.telephone.replace(/\s/g, ''))}">${e(i.telephone)}</a>`,
  ].filter(Boolean).join('');

  $('pied-ligne').textContent = `${i.nomComplet} · ${i.titre.charAt(0).toLowerCase() + i.titre.slice(1)} · licence n° ${i.licence}`;
  $('mentions').innerHTML = mentionsLegales(i);
  $('pied-copy').textContent = `© ${new Date().getFullYear()} ${i.agence}`;
  observer();
}

// Mots qui s'allument au centre de l'écran, photo qui se dévoile, cartes qui montent
let io;
function observer() {
  io?.disconnect();
  io = new IntersectionObserver((es) => es.forEach((x) => x.target.classList.toggle('actif', x.isIntersecting)), { rootMargin: '-38% 0px -38% 0px' });
  document.querySelectorAll('.engagements li').forEach((el) => io.observe(el));
  const io2 = new IntersectionObserver((es) => es.forEach((x) => { if (x.isIntersecting) { x.target.classList.add('vu'); io2.unobserve(x.target); } }), { threshold: 0.2 });
  document.querySelectorAll('.transfert, .service, .bloc h2, .contact h2, .marches li, .actu').forEach((el) => io2.observe(el));
}

rendre();
surChangement((n) => { d = n; rendre(); scene?.couleur(d.identite.couleurs.accent); });

// ---------- Défilement ----------
const lim = (v) => Math.max(0, Math.min(1, v));
const intro = $('intro'), logo = $('logo3d'), place = $('emplacement'), accroche = $('accroche');
const parcours = $('parcours'), piste = $('piste');
const tete = $('tete');
let pIntro = 0;

// Position de la barre 3D selon la section au centre de l'écran (x, y : -1 à 1 ; h : part de la hauteur d'écran)
const POSES = {
  intro: { x: 0.52, y: 0, h: 0.7, ry: -0.55, rz: 0.12 },
  engagements: { x: 0.66, y: 0, h: 0.78, ry: 0.5, rz: -0.08 },
  services: { x: -0.6, y: 0.42, h: 0.42, ry: 1.1, rz: 0.25 },
  parcours: { x: 0.82, y: 0.3, h: 0.36, ry: 0.8, rz: 0.15 },
  transfert: { x: 0.86, y: -0.55, h: 0.34, ry: -0.4, rz: 0.2 },
  reseau: { x: 0.72, y: 0.3, h: 0.5, ry: 0.6, rz: -0.1 },
  actus: { x: 0.82, y: 0.45, h: 0.3, ry: 1.6, rz: 0 },
  contact: { x: -0.93, y: 0.05, h: 0.5, ry: 0.45, rz: -0.12 },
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
  for (const s of document.querySelectorAll('main > section:not([hidden])')) {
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
  scene = lancer($('scene'), d.identite.couleurs, lireCible, reduit);
  document.body.classList.add('avec-3d');
} catch (err) {
  console.warn('3D indisponible, version sans relief', err);
}
