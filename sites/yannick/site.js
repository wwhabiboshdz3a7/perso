import { semer } from './commun/semis.js';
import { charger, appliquerDA, surChangement, echapper as e } from './commun/magasin.js';
import { barreDemo, initiales, postsDuSite, carteActu, repondre } from './commun/contenu.js';

const $ = (id) => document.getElementById(id);
let d = charger();

function rendre() {
  appliquerDA(d);
  const i = d.identite, s = d.site;
  document.querySelector('meta[name=theme-color]').content = i.couleurs.fond;
  $('barre').innerHTML = barreDemo('base', './');
  $('mono').innerHTML = i.logo ? `<img src="${i.logo}" alt="">` : e(initiales(i));
  $('nom-agence').textContent = i.agence;
  const liens = [['licence', 'Licence'], ['methode', 'Méthode'], ['parcours', 'Parcours'], ['actus', 'Actualités'], ['contact', 'Contact']].filter(([k]) => s.pages[k]);
  $('nav').innerHTML = liens.map(([k, t]) => `<a href="#${k}">${t}</a>`).join('');
  document.querySelectorAll('[data-page]').forEach((el) => { el.hidden = !s.pages[el.dataset.page]; });
  $('hero-kicker').textContent = s.heroKicker;
  $('hero-titre').textContent = s.heroTitre;
  $('hero-texte').textContent = s.heroTexte;
  $('titre-officiel').innerHTML = `<b>${e(i.nomComplet)}</b> · ${e(i.titre)}`;
  $('portrait').innerHTML = i.portrait ? `<img src="${i.portrait}" alt="Portrait de ${e(i.nomComplet)}">` : `<span>${e(initiales(i))}</span><small>Votre portrait ici</small>`;
  $('badge-ville').textContent = i.zone;
  $('licence-texte').textContent = s.licenceTexte;
  $('etapes-licence').innerHTML = s.etapesLicence.map(([t, x], n) => `<article class="carte"><span class="num">${n + 1}</span><h3>${e(t)}</h3><p>${e(x)}</p></article>`).join('');
  $('etapes-methode').innerHTML = s.methode.map(([t, x]) => `<li><h3>${e(t)}</h3><p>${e(x)}</p></li>`).join('');
  $('regles').innerHTML = s.regles.map(([t, x]) => `<article class="carte carte-sombre"><h3>${e(t)}</h3><p>${e(x)}</p></article>`).join('');
  $('liste-parcours').innerHTML = s.parcours.filter((p) => p.accord).map((p) => `<article class="parcours"><h3>${e(p.titre)}</h3><dl><dt>Départ</dt><dd>${e(p.depart)}</dd><dt>Démarches</dt><dd>${e(p.demarches)}</dd><dt>Résultat</dt><dd>${e(p.resultat)}</dd></dl><small>Publié avec l'accord écrit du joueur.</small></article>`).join('');
  const actus = postsDuSite(d).slice(0, 6);
  $('liste-actus').innerHTML = actus.length ? actus.map(carteActu).join('') : `<p class="vide">Aucune actualité pour l'instant. Créez une publication dans le tableau de bord et cochez « Ajouter au site ».</p>`;
  $('liste-faq').innerHTML = s.faq.map(([q, r]) => `<details><summary>${e(q)}</summary><p>${e(r)}</p></details>`).join('');
  $('pied-agence').textContent = i.agence;
  $('pied-titre').textContent = `${i.nomComplet} · ${i.titre}`;
  $('pied-contact').innerHTML = `${e(i.ville)} · ${e(i.email)} · ${e(i.telephone)} · Instagram ${e(i.instagram)}`;
}

rendre();
semer(d).then((ok) => { if (ok) rendre(); });
surChangement((n) => { d = n; rendre(); });

$('q-envoi').addEventListener('click', () => { const q = $('q').value.trim(); if (q) $('q-rep').textContent = repondre(q, d); });
$('q').addEventListener('keydown', (ev) => { if (ev.key === 'Enter') $('q-envoi').click(); });

const textes = { joueur: 'Votre poste, votre club actuel, ce que vous cherchez', parent: 'Votre question, en quelques mots', club: 'Le profil que vous recherchez, le niveau, le calendrier' };
document.querySelectorAll('.onglets button').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('.onglets button').forEach((x) => x.setAttribute('aria-selected', x === b));
  $('lbl-msg').firstChild.textContent = textes[b.dataset.p];
  $('mention-parent').hidden = b.dataset.p !== 'parent';
}));
$('form').addEventListener('submit', () => { $('envoye').hidden = false; });
