import { charger, appliquerDA, surChangement, echapper as e } from './commun/magasin.js';
import { barreDemo, postsDuSite, carteActu, titreOr, mailto, SUJETS, mentionsLegales, logoDe, photoTransfert } from './commun/contenu.js';

const $ = (id) => document.getElementById(id);
let d = charger();

const LIENS = [['engagements', 'Engagements'], ['services', 'Services'], ['parcours', 'Parcours'], ['reseau', 'Réseau'], ['actus', 'Actualités'], ['contact', 'Contact']];

function rendre() {
  appliquerDA(d);
  const i = d.identite, s = d.site;
  const actus = postsDuSite(d).slice(0, 6);
  const visible = (k) => s.pages[k] && (k !== 'actus' || actus.length > 0);
  $('barre').innerHTML = barreDemo('base', './');
  if (i.logo) { $('hero-logo').src = i.logo; }
  $('nav').innerHTML = LIENS.filter(([k]) => visible(k)).map(([k, t]) => `<a href="#${k}">${t}</a>`).join('');
  document.querySelectorAll('[data-page]').forEach((el) => { el.hidden = !visible(el.dataset.page); });

  $('hero-kicker').textContent = s.heroKicker;
  $('hero-titre').innerHTML = titreOr(s.heroTitre);
  $('hero-texte').textContent = s.heroTexte;
  $('hero-licence').textContent = `n° ${i.licence}`;
  const debut = s.parcours[0]?.annee;
  $('chiffres').innerHTML = [[debut, 'premiers joueurs accompagnés'], [s.marches.length, 'championnats suivis'], [s.langues.length, 'langues parlées']]
    .filter(([v]) => v).map(([v, l]) => `<div><dt>${e(v)}</dt><dd>${e(l)}</dd></div>`).join('');

  $('eng-titre').textContent = s.engagementsTitre;
  $('liste-engagements').innerHTML = s.engagements.map(([t, x], n) => `<li class="rev" style="--n:${n}"><span class="num">0${n + 1}</span><h3>${e(t)}</h3><p>${e(x)}</p></li>`).join('');

  $('serv-titre').textContent = s.servicesTitre;
  $('liste-services').innerHTML = s.services.map(([t, x], n) => `<article class="service rev" style="--n:${n}"><span class="num">0${n + 1}</span><h3>${e(t)}</h3><p>${e(x)}</p></article>`).join('');

  $('parc-titre').textContent = s.parcoursTitre;
  $('frise').innerHTML = s.parcours.map((p, n) => `<li class="rev" style="--n:${n}"><span class="annee">${e(p.annee)}</span><span class="point"></span><h3>${e(p.titre)}</h3><p>${e(p.texte)}</p></li>`).join('');

  const tr = s.transfert;
  $('tr-photo').src = photoTransfert(s);
  $('tr-photo').alt = tr.titre;
  $('tr-legende').textContent = tr.legende;
  $('tr-kicker').textContent = tr.kicker;
  $('tr-titre').textContent = tr.titre;
  $('tr-texte').textContent = tr.texte;
  $('tr-clubs').innerHTML = tr.etapes.map(([c, x], n, a) => `<li class="${n === a.length - 1 ? 'fin' : ''}"><b>${e(c)}</b>${x ? `<span>${e(x)}</span>` : ''}</li>`).join('');

  $('res-titre').textContent = s.reseauTitre;
  $('res-texte').textContent = s.reseauTexte;
  $('marches').innerHTML = s.marches.map((m, n) => `<li class="rev" style="--n:${n}">${e(m)}</li>`).join('');
  $('res-note').textContent = s.reseauNote;
  $('langues').innerHTML = s.langues.map(([l, niv]) => `<li><b>${e(l)}</b><span>${e(niv)}</span></li>`).join('');

  $('liste-actus').innerHTML = actus.map(carteActu).join('');

  $('ct-titre').textContent = s.contactTitre;
  $('ct-texte').textContent = s.contactTexte;
  $('profils').innerHTML = Object.values(SUJETS).map(([l, sujet]) => `<a class="profil" href="${e(mailto(i, sujet))}">${e(l)}<span aria-hidden="true">→</span></a>`).join('');
  $('ct-mail').href = `mailto:${i.email}`;
  $('ct-mail').textContent = i.email;
  $('ct-reseaux').innerHTML = [
    i.linkedin && `<a class="btn btn-ligne" href="${e(i.linkedin)}" target="_blank" rel="noopener">LinkedIn</a>`,
    i.instagram && `<a class="btn btn-ligne" href="https://www.instagram.com/${e(i.instagram.replace('@', ''))}" target="_blank" rel="noopener">Instagram ${e(i.instagram)}</a>`,
    i.telephone && `<a class="btn btn-ligne" href="tel:${e(i.telephone.replace(/\s/g, ''))}">${e(i.telephone)}</a>`,
  ].filter(Boolean).join('');

  $('pied-ligne').textContent = `${i.nomComplet} · ${i.titre.charAt(0).toLowerCase() + i.titre.slice(1)} · licence n° ${i.licence}`;
  $('mentions').innerHTML = mentionsLegales(i);
  $('pied-copy').textContent = `© ${new Date().getFullYear()} ${i.agence}`;
  observer();
}

// Apparition douce au défilement
let io;
function observer() {
  io?.disconnect();
  io = new IntersectionObserver((es) => es.forEach((x) => { if (x.isIntersecting) { x.target.classList.add('vu'); io.unobserve(x.target); } }), { threshold: 0.15 });
  document.querySelectorAll('.rev:not(.vu), .entete, .photo, .tr-txt').forEach((el) => io.observe(el));
}

rendre();
surChangement((n) => { d = n; rendre(); });

const tete = $('tete');
addEventListener('scroll', () => tete.classList.toggle('pleine', scrollY > 40), { passive: true });
$('burger').addEventListener('click', () => {
  const o = tete.classList.toggle('ouvert');
  $('burger').setAttribute('aria-expanded', o);
});
$('nav').addEventListener('click', (ev) => { if (ev.target.closest('a')) { tete.classList.remove('ouvert'); $('burger').setAttribute('aria-expanded', false); } });
