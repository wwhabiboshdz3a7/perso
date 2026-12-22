import { APPLIS, onde } from './ecrans.js';
const $ = (s, r = document) => r.querySelector(s);
const scene = $('.scene'), texte = $('.texte'), legende = $('.legende'), onglets = $('.onglets'), ensemble = $('.ensemble');
const etat = { a: 0, e: APPLIS.map(() => 0), tous: false };

const statut = '<div class="statut" aria-hidden="true"><span>9:41</span><svg viewBox="0 0 66 14"><path d="M0 9h3v4H0zM5 7h3v6H5zM10 4h3v9h-3zM15 1h3v12h-3z"/><path d="M31 3a9 9 0 0 1 6.5 2.8l1.4-1.5a11 11 0 0 0-15.8 0l1.4 1.5A9 9 0 0 1 31 3zm0 4c1.5 0 2.800.6 3.7 1.6l1.4-1.5a7 7 0 0 0-10.2 0l1.4 1.5A5 5 0 0 1 31 7zm0 3.5-2 2 2 1.5 2-1.500z"/><rect x="43.5" y="1.5" width="19" height="11" rx="3.2" fill="none" stroke="currentColor"/><rect x="45" y="3" width="14" height="8" rx="1.8"/><path d="M64 5v4c1-.3 1.5-1 1.5-2S65 5.3 64 5z"/></svg></div>';

const tels = APPLIS.map((app, a) => {
  const el = document.createElement('article');
  el.className = `tel ${app.id}`;
  el.setAttribute('aria-label', `iPhone, appli ${app.nom}`);
  el.innerHTML = `<div class="coque"><div class="dalle">${app.etapes.map(x => `<div class="ecran">${x.h}</div>`).join('')}<div class="voix" inert></div>${statut}<i class="ilot"></i><i class="trait"></i></div></div><p class="nom-tel">${app.nom}</p>`;
  scene.append(el);
  const b = document.createElement('button');
  b.textContent = app.nom; b.onclick = () => aller(a); onglets.append(b);
  return el;
});

function aller(a, e) {
  etat.a = Math.max(0, Math.min(APPLIS.length - 1, a));
  if (e != null) etat.e[etat.a] = e;
  etat.tous = false; fermerVoix(); rendre();
}

/* Le micro : un volet noir avec une phrase d'exemple propre à l'appli */
function ouvrirVoix(i) {
  const v = $('.voix', tels[i]), x = APPLIS[i].voix;
  v.innerHTML = `${onde}<p class="dit">${x.dit}</p><p class="fait">${x.fait}</p><div><button class="btn creux" data-ferme>Annuler</button><button class="btn clair" data-va="${x.va}">${x.ok || 'C’est ça'}</button></div>`;
  v.inert = false; v.classList.add('la');
}
function fermerVoix() { tels.forEach(t => { const v = $('.voix', t); v.classList.remove('la'); v.inert = true; }); }
let textePour = -1;
function rendre(dx = 0) {
  const app = APPLIS[etat.a], e = etat.e[etat.a];
  document.body.dataset.appli = app.id;
  document.body.classList.toggle('tous', etat.tous);
  $('meta[name=theme-color]').content = !etat.tous && app.id === 'vocal' ? '#111111' : '#ffffff';
  tels.forEach((t, i) => {
    t.style.setProperty('--d', i - etat.a);
    t.style.setProperty('--i', i);
    t.style.setProperty('--dx', dx + 'px');
    t.classList.toggle('actif', i === etat.a);
    t.classList.toggle('passe', i < etat.a);
    $('.dalle', t).inert = etat.tous || i !== etat.a;
    t.querySelectorAll('.ecran').forEach((s, k) => {
      s.classList.toggle('la', k === etat.e[i]); s.classList.toggle('avant', k < etat.e[i]);
      s.inert = k !== etat.e[i];
    });
  });
  [...onglets.children].forEach((b, i) => b.setAttribute('aria-current', !etat.tous && i === etat.a));
  ensemble.setAttribute('aria-pressed', etat.tous);
  ensemble.textContent = etat.tous ? 'Revenir à un seul' : 'Voir tous les iPhone';
  if (textePour !== etat.a) {
    textePour = etat.a;
    $('h1').textContent = app.nom; $('.phrase').textContent = app.phrase;
    $('.etapes').innerHTML = app.etapes.map((x, k) => `<li><button data-e="${k}"><b>${x.t}</b><span><span>${x.d}</span></span></button></li>`).join('');
  }
  $('.etapes').querySelectorAll('li').forEach((li, k) => { li.classList.toggle('la', k === e); li.firstChild.setAttribute('aria-current', k === e ? 'step' : 'false'); });
  legende.innerHTML = `<div class="points">${app.etapes.map((x, k) => `<button data-e="${k}" class="${k === e ? 'la' : ''}" aria-label="Écran ${k + 1}, ${x.t}"></button>`).join('')}</div><h2>${app.etapes[e].t}</h2><p>${app.etapes[e].d}</p>`;
  history.replaceState(null, '', etat.tous ? '#tous' : `#${app.id}-${e + 1}`);
}

document.addEventListener('click', ev => {
  const pas = ev.target.closest('[data-e]'); if (pas) return aller(etat.a, +pas.dataset.e);
});
ensemble.onclick = () => { etat.tous = !etat.tous; rendre(); };

/* Glisser : on suit le doigt, puis on se cale sur l'appli la plus proche */
let g = null, bouge = false;
scene.addEventListener('pointerdown', ev => { if (ev.button) return; bouge = false; if (!etat.tous) g = { x: ev.clientX, y: ev.clientY, t: ev.timeStamp }; });
addEventListener('pointermove', ev => {
  if (!g) return;
  let dx = ev.clientX - g.x;
  if (!bouge && Math.abs(dx) < 8) return;
  if (!bouge) { bouge = true; scene.classList.add('glisse'); }
  if ((etat.a === 0 && dx > 0) || (etat.a === APPLIS.length - 1 && dx < 0)) dx *= .3;
  tels.forEach(t => t.style.setProperty('--dx', dx + 'px'));
});
function lacher(ev) {
  if (!g) return;
  const dx = ev.clientX - g.x, vite = Math.abs(dx) / Math.max(1, ev.timeStamp - g.t) > .5;
  g = null; scene.classList.remove('glisse');
  if (bouge) aller(etat.a + (ev.type !== 'pointercancel' && (Math.abs(dx) > 70 || (vite && Math.abs(dx) > 25)) ? -Math.sign(dx) : 0));
}
addEventListener('pointerup', lacher); addEventListener('pointercancel', lacher);

scene.addEventListener('click', ev => {
  if (bouge) { bouge = false; return; }
  const i = tels.indexOf(ev.target.closest('.tel')); if (i < 0) return;
  if (etat.tous || i !== etat.a) return aller(i);
  const choix = ev.target.closest('.choix button, .options button');
  if (choix) { [...choix.parentNode.children].forEach(b => b.classList.toggle('choisi', b === choix)); return; }
  if (ev.target.closest('.micro')) return APPLIS[i].voix ? ouvrirVoix(i) : aller(i, 1);
  if (ev.target.closest('[data-ferme]')) return fermerVoix();
  const va = ev.target.closest('[data-va]'); if (va) aller(i, +va.dataset.va);
});
addEventListener('keydown', ev => {
  if (ev.key === 'Escape') fermerVoix();
  else if (ev.key === 'ArrowRight') aller(etat.a + 1);
  else if (ev.key === 'ArrowLeft') aller(etat.a - 1);
  else if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches?.('li[data-va]')) { ev.preventDefault(); ev.target.click(); }
});

/* Adresse directe : #cinema-3 ouvre le 3e écran du cinéma, #tous les montre tous */
const [, id, n] = location.hash.match(/^#([a-z]+)(?:-(\d))?$/) || [];
if (id === 'tous') etat.tous = true;
else { const a = APPLIS.findIndex(x => x.id === id); if (a >= 0) { etat.a = a; etat.e[a] = Math.min(4, Math.max(0, (n || 1) - 1)); } }
rendre();
requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add('pret')));
