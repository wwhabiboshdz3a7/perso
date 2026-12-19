import { semer } from '../commun/semis.js';
import { charger, appliquerDA, surChangement, echapper as e } from '../commun/magasin.js';
import { barreDemo, initiales, postsDuSite, carteActu, repondre } from '../commun/contenu.js';

const $ = (id) => document.getElementById(id);
let d = charger();

function rendre() {
  appliquerDA(d);
  const i = d.identite, s = d.site;
  $('barre').innerHTML = barreDemo('immersif', '../');
  $('mono').innerHTML = i.logo ? `<img src="${i.logo}" alt="">` : e(initiales(i));
  $('nom-agence').textContent = i.agence;
  $('hero-kicker').textContent = s.heroKicker;
  $('hero-texte').textContent = s.heroTexte;
  $('titre-officiel').textContent = `${i.nomComplet} · ${i.titre}`;
  const mots = ['Licencié FFF', 'Joueurs', 'Familles', 'Clubs', i.ville, '10 % maximum', 'Contrat écrit', 'Vérifiable'];
  $('defile').innerHTML = [...mots, ...mots].map((m) => `<span>${e(m)}</span><b>✦</b>`).join('');
  $('licence-texte').textContent = s.licenceTexte;
  $('etapes-licence').innerHTML = s.etapesLicence.map(([t, x], n) => `<article class="apparait"><span class="gros">0${n + 1}</span><h3>${e(t)}</h3><p>${e(x)}</p></article>`).join('');
  $('etapes-methode').innerHTML = s.methode.map(([t, x], n) => `<li class="apparait"><span class="mono-l">0${n + 1}</span><h3>${e(t)}</h3><p>${e(x)}</p></li>`).join('');
  $('regles').innerHTML = s.regles.map(([t, x]) => `<article class="apparait"><b>${e(t)}</b><p>${e(x)}</p></article>`).join('');
  $('liste-parcours').innerHTML = s.parcours.filter((p) => p.accord).map((p) => `<article class="carte-p"><span class="mono-l">Parcours</span><h3>${e(p.titre)}</h3><dl><dt>Départ</dt><dd>${e(p.depart)}</dd><dt>Démarches</dt><dd>${e(p.demarches)}</dd><dt>Résultat</dt><dd>${e(p.resultat)}</dd></dl></article>`).join('');
  const actus = postsDuSite(d).slice(0, 6);
  $('liste-actus').innerHTML = actus.length ? actus.map(carteActu).join('') : `<p class="vide">Les publications créées dans le tableau de bord apparaissent ici.</p>`;
  $('liste-faq').innerHTML = s.faq.map(([q, r]) => `<details><summary>${e(q)}</summary><p>${e(r)}</p></details>`).join('');
  $('c-mail').href = `mailto:${i.email}`;
  $('c-infos').textContent = `${i.email} · ${i.telephone} · ${i.instagram}`;
  $('pied-agence').textContent = `${i.agence} · ${i.titre}`;
  observer();
  if (scene) scene.couleurs(i.couleurs);
}

function observer() {
  const io = new IntersectionObserver((ent) => ent.forEach((x) => { if (x.isIntersecting) { x.target.classList.add('vu'); io.unobserve(x.target); } }), { threshold: 0.15 });
  document.querySelectorAll('.apparait:not(.vu)').forEach((el) => io.observe(el));
}

$('q-envoi').addEventListener('click', () => { const q = $('q').value.trim(); if (q) $('q-rep').textContent = repondre(q, d); });
$('q').addEventListener('keydown', (ev) => { if (ev.key === 'Enter') $('q-envoi').click(); });

let scene = null;
const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
rendre();
semer(d).then((ok) => { if (ok) rendre(); });
surChangement((n) => { d = n; rendre(); });
import('./scene.js').then((m) => { scene = m.lancer($('scene'), d.identite.couleurs, reduit); document.body.classList.add('scene-prete'); }).catch((err) => console.warn('3D indisponible', err));
