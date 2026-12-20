import { semer } from '../commun/semis.js';
import { charger, enregistrer, reinitialiser, appliquerDA, surChangement, echapper as e, dateFr } from '../commun/magasin.js';
import { PALETTES, POLICES } from '../commun/donnees.js';
import { MODELES, FORMATS, dessiner, chargerPolices, valeursParDefaut, photoExemple } from '../commun/modeles.js';
import { proposerLegende, versionLinkedIn } from '../commun/legendes.js';
import { verifier } from '../commun/regles.js';
import { barreDemo, logoDe, MARQUE } from '../commun/contenu.js';

const $ = (id) => document.getElementById(id);
let d = charger();
const etat = { photo: null, modele: null, format: 'post', champs: {}, variante: 0, logo: null, anim: null, enregistrement: false };

function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('vu'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('vu'), 2600); }
function sauver(msg) { if (!enregistrer(d)) toast('Stockage plein : supprimez des publications.'); else if (msg) toast(msg); rafraichirApercus(); }
function chargerImage(src) { return new Promise((ok) => { if (!src) return ok(null); const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; }); }
function reduire(img, max, qualite = 0.85, type = 'image/jpeg') {
  const s = Math.min(1, max / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height));
  const c = document.createElement('canvas'); c.width = Math.round((img.naturalWidth || img.width) * s); c.height = Math.round((img.naturalHeight || img.height) * s);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c.toDataURL(type, qualite);
}
const fichierVersImage = (f) => new Promise((ok) => { const r = new FileReader(); r.onload = async () => ok(await chargerImage(r.result)); r.readAsDataURL(f); });
const opts = (t = 1) => ({ photo: etat.photo, ident: d.identite, champs: etat.champs, logo: etat.logo, t });

/* ---------- Navigation ---------- */
function vue() {
  const v = (location.hash || '#accueil').slice(1);
  document.querySelectorAll('.vue').forEach((s) => { s.hidden = s.id !== 'v-' + v; });
  document.querySelectorAll('#nav a').forEach((a) => a.toggleAttribute('aria-current', a.dataset.v === v));
  if (!$('v-' + v)) { location.hash = '#accueil'; return; }
  if (v === 'accueil') rendreAccueil();
  if (v === 'publications') rendrePubs();
  if (v === 'site') rendreSite();
  if (v === 'identite') rendreIdentite();
  if (v === 'creer' && !etat.photo) etape(1);
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', vue);

function general() {
  appliquerDA(d);
  document.querySelector('meta[name=theme-color]').content = d.identite.couleurs.fond;
  $('barre').innerHTML = barreDemo('studio', '../');
  $('mono').innerHTML = `<img src="${d.identite.logo || MARQUE.mono}" alt="">`;
  $('menu-agence').textContent = d.identite.agence;
}
function rafraichirApercus() {
  for (const id of ['apercu-accueil', 'apercu-site']) { const f = $(id); if (f && !f.closest('[hidden]')) f.src = versionUrl() + '?t=' + Date.now(); }
}
const versionUrl = () => (d.site.version === 'immersif' ? '../immersif/' : '../');

/* ---------- Accueil ---------- */
function prochainsCreneaux(n = 7) {
  const jours = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  const res = []; const now = new Date();
  for (let i = 0; i < 14 && res.length < n; i++) {
    const j = new Date(now); j.setDate(now.getDate() + i);
    for (const c of d.creneaux) {
      const [jour, h] = c.split(' '); if (jours[j.getDay()] !== jour) continue;
      const [hh, mm] = h.split(':'); const dt = new Date(j); dt.setHours(+hh, +mm, 0, 0);
      if (dt > now) res.push(dt);
    }
  }
  return res.sort((a, b) => a - b).slice(0, n);
}
function rendreAccueil() {
  const now = new Date();
  $('date-jour').textContent = now.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  $('bonjour').textContent = `Bonjour ${d.identite.prenom}`;
  const n = (s) => d.posts.filter((p) => p.statut === s).length;
  $('stats').innerHTML = [['Publiées', n('publie')], ['Programmées', n('programme')], ['Sur le site', d.posts.filter((p) => p.surSite && p.statut === 'publie').length], ['Modèles', MODELES.length]]
    .map(([k, v]) => `<div class="stat"><b>${v}</b><span>${k}</span></div>`).join('');
  $('semaine').innerHTML = prochainsCreneaux(5).map((dt) => {
    const p = d.posts.find((x) => x.statut === 'programme' && Math.abs(new Date(x.date) - dt) < 60000);
    const quand = dt.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'short' }) + ' · ' + dt.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    return `<li class="${p ? 'plein' : 'vide'}">${p ? `<img src="${p.image}" alt="">` : '<span class="plus">+</span>'}<div><b>${quand}</b><span>${p ? e(p.titre) : 'Rien de prévu'}</span></div>${p ? '' : '<a href="#creer" class="lien">Préparer</a>'}</li>`;
  }).join('');
  $('apercu-accueil').src = versionUrl();
}

/* ---------- Créer ---------- */
function etape(n) {
  $('c-photo').hidden = n !== 1; $('c-modeles').hidden = n !== 2; $('c-edition').hidden = n !== 3;
  $('etape-k').textContent = `Étape ${n} sur 3`;
  $('etape-t').textContent = ['Votre photo', 'Le modèle', 'Vérifier et publier'][n - 1];
  if (n !== 3) arreterAnim();
  window.scrollTo(0, 0);
}
async function prendrePhoto(img) {
  const c = document.createElement('canvas'); const s = Math.min(1, 1600 / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height));
  c.width = Math.round((img.naturalWidth || img.width) * s); c.height = Math.round((img.naturalHeight || img.height) * s); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  etat.photo = c; await chargerPolices(); etat.logo = await chargerImage(logoDe(d.identite));
  const grille = $('modeles'); grille.innerHTML = '';
  for (const m of MODELES) {
    const b = document.createElement('button'); b.className = 'modele';
    const cv = document.createElement('canvas'); b.append(cv);
    b.insertAdjacentHTML('beforeend', `<b>${m.nom}</b><span>${m.aide}</span>`);
    dessiner(cv, m, 'post', { photo: c, ident: d.identite, champs: valeursParDefaut(m, d.identite), logo: etat.logo });
    b.onclick = () => choisirModele(m); grille.append(b);
  }
  etape(2);
}
$('fichier').addEventListener('change', async (ev) => { const f = ev.target.files[0]; if (f) prendrePhoto(await fichierVersImage(f)); ev.target.value = ''; });
$('exemple').addEventListener('click', () => prendrePhoto(photoExemple(Math.floor(Math.random() * 3))));
$('autre-photo').addEventListener('click', () => { etat.photo = null; etape(1); });
$('changer-modele').addEventListener('click', () => etape(2));

function choisirModele(m) {
  etat.modele = m; etat.champs = valeursParDefaut(m, d.identite); etat.variante = 0;
  $('nom-modele').textContent = m.nom;
  $('champs').innerHTML = m.champs.map(([k, l]) => `<label class="champ">${l}${k === 'texte' && m.id === 'avant' ? `<textarea data-k="${k}" rows="3"></textarea>` : `<input data-k="${k}">`}</label>`).join('');
  $('champs').querySelectorAll('[data-k]').forEach((el) => { el.value = etat.champs[el.dataset.k]; el.addEventListener('input', () => { etat.champs[el.dataset.k] = el.value; majApercu(); majLegende(); }); });
  $('case-accord').hidden = !m.accord; $('accord').checked = false;
  majQuand(); etape(3); choisirFormat('post'); majLegende();
}
function majLegende() { $('legende').value = proposerLegende(etat.modele.id, etat.champs, d.identite, etat.variante); majVerif(); }
function majVerif() {
  const tout = Object.values(etat.champs).join(' ') + '\n' + $('legende').value;
  const pb = verifier(tout, { ident: d.identite, modele: etat.modele, accord: $('accord').checked });
  $('verif').innerHTML = pb.length ? pb.map(([n, t]) => `<p class="v-${n}">${n === 'bloquant' ? '⛔' : '⚠️'} ${e(t)}</p>`).join('') : '<p class="v-ok">✓ Conforme : titre exact, aucun montant, aucune promesse.</p>';
  $('valider').disabled = pb.some(([n]) => n === 'bloquant');
  return pb;
}
$('legende').addEventListener('input', majVerif);
$('accord').addEventListener('change', majVerif);
$('autre-legende').addEventListener('click', () => { etat.variante++; majLegende(); });
$('copier').addEventListener('click', async () => { try { await navigator.clipboard.writeText($('legende').value); toast('Légende copiée'); } catch { toast('Copie impossible'); } });
$('linkedin').addEventListener('click', () => { $('legende').value = versionLinkedIn($('legende').value); majVerif(); toast('Version LinkedIn : sans hashtags'); });

function majQuand() {
  const s = $('quand'); s.innerHTML = `<option value="maintenant">Maintenant</option>` + prochainsCreneaux(6).map((dt) => `<option value="${dt.toISOString()}">${dt.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'short' })} · ${dt.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</option>`).join('');
}

function choisirFormat(f) {
  etat.format = f;
  document.querySelectorAll('#formats button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.f === f));
  $('reel-info').hidden = f !== 'reel';
  $('telecharger').textContent = f === 'reel' ? 'Enregistrer la vidéo' : "Télécharger l'image";
  $('toile').classList.toggle('vertical', f !== 'post');
  arreterAnim(); if (f === 'reel') lancerAnim(); else majApercu();
}
document.querySelectorAll('#formats button').forEach((b) => b.addEventListener('click', () => choisirFormat(b.dataset.f)));
function majApercu() { if (etat.format !== 'reel') dessiner($('toile'), etat.modele, etat.format, opts()); }

const DUREE = 6000;
function lancerAnim() {
  const t0 = performance.now();
  const boucle = (now) => {
    const ms = (now - t0) % (DUREE + 800);
    dessiner($('toile'), etat.modele, 'story', opts(Math.min(1, ms / 3000)));
    etat.anim = requestAnimationFrame(boucle);
  };
  etat.anim = requestAnimationFrame(boucle);
}
function arreterAnim() { if (etat.anim) cancelAnimationFrame(etat.anim); etat.anim = null; }

function nomFichier(ext) { return `yb-${etat.modele.id}-${new Date().toISOString().slice(0, 10)}.${ext}`; }
function blobToile(f = etat.format) {
  const c = document.createElement('canvas'); dessiner(c, etat.modele, f === 'reel' ? 'story' : f, opts());
  return new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.92));
}
function telechargerBlob(b, nom) { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = nom; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }

async function enregistrerReel() {
  if (etat.enregistrement) return;
  if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) { toast('Vidéo impossible sur ce navigateur : image téléchargée à la place.'); return telechargerBlob(await blobToile('story'), nomFichier('jpg')); }
  const types = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
  const type = types.find((t) => MediaRecorder.isTypeSupported(t)) || '';
  arreterAnim(); etat.enregistrement = true; $('telecharger').disabled = true; $('telecharger').textContent = 'Enregistrement… 6 s';
  const cv = $('toile'); const flux = cv.captureStream(30); const rec = new MediaRecorder(flux, type ? { mimeType: type, videoBitsPerSecond: 6_000_000 } : undefined);
  const morceaux = []; rec.ondataavailable = (ev) => ev.data.size && morceaux.push(ev.data);
  const fin = new Promise((ok) => { rec.onstop = ok; });
  rec.start(); const t0 = performance.now();
  await new Promise((ok) => { const b = (now) => { const ms = now - t0; dessiner(cv, etat.modele, 'story', opts(Math.min(1, ms / 3000))); if (ms < DUREE) requestAnimationFrame(b); else ok(); }; requestAnimationFrame(b); });
  rec.stop(); await fin;
  const blob = new Blob(morceaux, { type: rec.mimeType || 'video/webm' });
  telechargerBlob(blob, nomFichier(blob.type.includes('mp4') ? 'mp4' : 'webm'));
  etat.enregistrement = false; $('telecharger').disabled = false; $('telecharger').textContent = 'Enregistrer la vidéo';
  toast(blob.type.includes('mp4') ? 'Vidéo MP4 prête pour Instagram' : 'Vidéo WebM enregistrée (en production : convertie en MP4)');
  lancerAnim();
}
$('telecharger').addEventListener('click', async () => {
  if (etat.format === 'reel') return enregistrerReel();
  telechargerBlob(await blobToile(), nomFichier('jpg')); toast('Image prête à publier');
});
$('partager').addEventListener('click', async () => {
  const b = await blobToile(); const f = new File([b], nomFichier('jpg'), { type: 'image/jpeg' });
  try { await navigator.clipboard?.writeText($('legende').value); } catch {}
  if (navigator.canShare && navigator.canShare({ files: [f] })) {
    try { await navigator.share({ files: [f], text: $('legende').value }); } catch {}
  } else { telechargerBlob(b, f.name); toast("Partage direct disponible sur téléphone. Image téléchargée, légende copiée."); }
});

$('valider').addEventListener('click', async () => {
  if (majVerif().some(([n]) => n === 'bloquant')) return;
  const c = document.createElement('canvas'); dessiner(c, etat.modele, 'post', opts());
  const quand = $('quand').value;
  const post = { id: Date.now().toString(36), modele: etat.modele.id, titre: etat.champs.titre, champs: { ...etat.champs }, legende: $('legende').value, format: etat.format,
    image: reduire(c, 540, 0.8), date: quand === 'maintenant' ? new Date().toISOString() : quand, statut: quand === 'maintenant' ? 'publie' : 'programme', surSite: $('sur-site').checked };
  d.posts.unshift(post); d.posts = d.posts.slice(0, 40);
  sauver(post.statut === 'publie' ? (post.surSite ? 'Publié, et ajouté au site' : 'Publié') : 'Programmé');
  etat.photo = null; location.hash = '#publications';
});

/* ---------- Publications ---------- */
let filtre = 'tous';
document.querySelectorAll('#filtres button').forEach((b) => b.addEventListener('click', () => { filtre = b.dataset.s; document.querySelectorAll('#filtres button').forEach((x) => x.setAttribute('aria-pressed', x === b)); rendrePubs(); }));
function rendrePubs() {
  const liste = d.posts.filter((p) => filtre === 'tous' || p.statut === filtre);
  $('pubs').innerHTML = liste.length ? liste.map((p) => `<article class="pub" data-id="${p.id}"><img src="${p.image}" alt=""><div class="pub-txt">
    <span class="statut s-${p.statut}">${p.statut === 'publie' ? 'Publiée' : 'Programmée'}</span><h3>${e(p.titre)}</h3><p>${e(MODELES.find((m) => m.id === p.modele)?.nom || '')} · ${e(dateFr(p.date, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))}</p>
    <label class="case petit"><input type="checkbox" data-a="site" ${p.surSite ? 'checked' : ''}> Sur le site</label>
    <div class="liens">${p.statut === 'programme' ? '<button class="lien" data-a="publier">Publier maintenant</button>' : ''}<button class="lien" data-a="copier">Copier la légende</button><button class="lien danger" data-a="suppr">Supprimer</button></div></div></article>`).join('')
    : `<div class="vide-grand"><p>Aucune publication pour l'instant.</p><a class="btn btn-accent" href="#creer">Créer la première</a></div>`;
}
$('pubs').addEventListener('click', async (ev) => {
  const a = ev.target.dataset.a; if (!a) return; const id = ev.target.closest('.pub').dataset.id; const p = d.posts.find((x) => x.id === id);
  if (a === 'suppr') { d.posts = d.posts.filter((x) => x.id !== id); sauver('Supprimée'); rendrePubs(); }
  if (a === 'publier') { p.statut = 'publie'; p.date = new Date().toISOString(); sauver('Publiée'); rendrePubs(); }
  if (a === 'copier') { try { await navigator.clipboard.writeText(p.legende); toast('Légende copiée'); } catch {} }
});
$('pubs').addEventListener('change', (ev) => { if (ev.target.dataset.a === 'site') { const p = d.posts.find((x) => x.id === ev.target.closest('.pub').dataset.id); p.surSite = ev.target.checked; sauver(p.surSite ? 'Ajoutée au site' : 'Retirée du site'); } });

/* ---------- Mon site ---------- */
const PAGES = [['engagements', 'Engagements'], ['services', 'Services'], ['parcours', 'Parcours'], ['transfert', 'Transfert réalisé'], ['reseau', 'Réseau et langues'], ['actus', 'Actualités (vos publications)'], ['contact', 'Contact']];
const ligneEd = (liste, [t, x], i) => `<div class="faq-l" data-i="${i}"><input data-l="${liste}" data-c="0" value="${e(t)}"><textarea data-l="${liste}" data-c="1" rows="2">${e(x)}</textarea></div>`;
function rendreSite() {
  const f = $('form-site'), s = d.site;
  for (const k of ['heroKicker', 'heroTitre', 'heroTexte', 'contactTitre', 'contactTexte']) f.elements[k].value = s[k];
  f.querySelectorAll('[name=version]').forEach((r) => { r.checked = r.value === s.version; });
  $('cases-pages').innerHTML = PAGES.map(([k, l]) => `<label class="case"><input type="checkbox" data-page="${k}" ${s.pages[k] ? 'checked' : ''}> ${l}</label>`).join('');
  $('eng-ed').innerHTML = s.engagements.map((x, i) => ligneEd('engagements', x, i)).join('');
  $('serv-ed').innerHTML = s.services.map((x, i) => ligneEd('services', [x.titre, x.texte], i)).join('');
  $('parcours-ed').innerHTML = s.parcours.map((p, i) => `<div class="faq-l parcours-l" data-i="${i}"><input data-p="annee" value="${e(p.annee)}" aria-label="Année"><input data-p="titre" value="${e(p.titre)}" aria-label="Titre"><textarea data-p="texte" rows="2" aria-label="Détail">${e(p.texte)}</textarea><button type="button" class="lien danger" data-p="x">Retirer</button></div>`).join('');
  f.querySelectorAll('[data-tr]').forEach((el) => { el.value = s.transfert[el.dataset.tr]; });
  $('ouvrir-site').href = versionUrl();
  $('apercu-site').src = versionUrl();
}
let minuteur;
$('form-site').addEventListener('input', (ev) => {
  const t = ev.target, s = d.site;
  if (t.name && t.name in s && t.name !== 'version') s[t.name] = t.value;
  if (t.name === 'version') s.version = t.value;
  if (t.dataset.page) s.pages[t.dataset.page] = t.checked;
  if (t.dataset.l === 'services') s.services[+t.closest('.faq-l').dataset.i][t.dataset.c === '0' ? 'titre' : 'texte'] = t.value;
  else if (t.dataset.l) s[t.dataset.l][+t.closest('.faq-l').dataset.i][+t.dataset.c] = t.value;
  if (t.dataset.p && t.dataset.p !== 'x') s.parcours[+t.closest('.faq-l').dataset.i][t.dataset.p] = t.value;
  if (t.dataset.tr) s.transfert[t.dataset.tr] = t.value;
  clearTimeout(minuteur); minuteur = setTimeout(() => { sauver(); $('site-ok').hidden = false; $('ouvrir-site').href = versionUrl(); }, 400);
});
$('parcours-ed').addEventListener('click', (ev) => { if (ev.target.dataset.p === 'x') { d.site.parcours.splice(+ev.target.closest('.faq-l').dataset.i, 1); sauver('Étape retirée'); rendreSite(); } });
$('parcours-plus').addEventListener('click', () => { d.site.parcours.push({ annee: String(new Date().getFullYear()), titre: 'Nouvelle étape', texte: '' }); sauver(); rendreSite(); });

/* ---------- Identité ---------- */
function rendreIdentite() {
  const f = $('form-id'), i = d.identite;
  for (const k of ['nomComplet', 'prenom', 'agence', 'titre', 'licence', 'ville', 'zone', 'site', 'instagram', 'linkedin', 'email', 'telephone']) f.elements[k].value = i[k] || '';
  for (const k of ['fond', 'accent', 'clair']) f.elements['c-' + k].value = i.couleurs[k];
  $('sel-police').innerHTML = Object.entries(POLICES).map(([k, p]) => `<option value="${k}" ${k === i.police ? 'selected' : ''}>${p.nom}</option>`).join('');
  $('palettes').innerHTML = PALETTES.map((p, n) => `<button type="button" data-pal="${n}" title="${p.nom}"><i style="background:${p.fond}"></i><i style="background:${p.accent}"></i><i style="background:${p.clair}"></i><span>${p.nom}</span></button>`).join('');
  $('logo-ap').innerHTML = `<img src="${logoDe(i)}" alt="">`;
  $('portrait-ap').innerHTML = i.portrait ? `<img src="${i.portrait}" alt="">` : 'Portrait';
  apercuIdentite();
}
async function apercuIdentite() {
  await chargerPolices(); const logo = await chargerImage(logoDe(d.identite));
  const m = MODELES[0]; dessiner($('toile-id'), m, 'post', { photo: photoExemple(0), ident: d.identite, champs: valeursParDefaut(m, d.identite), logo });
}
$('form-id').addEventListener('input', (ev) => {
  const t = ev.target, i = d.identite; if (t.type === 'file') return;
  if (t.name?.startsWith('c-')) i.couleurs[t.name.slice(2)] = t.value;
  else if (t.name === 'police') i.police = t.value;
  else if (t.name && t.name in i) i[t.name] = t.value;
  general(); apercuIdentite(); clearTimeout(minuteur); minuteur = setTimeout(() => sauver('Identité mise à jour sur le site et les modèles'), 500);
});
$('form-id').addEventListener('change', async (ev) => {
  const t = ev.target; if (t.type !== 'file' || !t.files[0]) return;
  const img = await fichierVersImage(t.files[0]);
  d.identite[t.name] = t.name === 'logo' ? reduire(img, 900, 0.9, 'image/png') : reduire(img, 800, 0.85);
  sauver(t.name === 'logo' ? 'Logo ajouté' : 'Portrait ajouté'); general(); rendreIdentite();
});
$('palettes').addEventListener('click', (ev) => { const b = ev.target.closest('[data-pal]'); if (!b) return; const p = PALETTES[+b.dataset.pal]; d.identite.couleurs = { fond: p.fond, accent: p.accent, clair: p.clair }; sauver('Palette appliquée'); general(); rendreIdentite(); });
$('reset').addEventListener('click', () => { if (confirm('Remettre toute la démo à zéro ?')) { d = reinitialiser(); general(); vue(); toast('Démo remise à zéro'); } });

/* ---------- PWA ---------- */
let invite = null;
window.addEventListener('beforeinstallprompt', (ev) => { ev.preventDefault(); invite = ev; $('installer').hidden = false; });
$('installer').addEventListener('click', async () => { if (!invite) return; invite.prompt(); await invite.userChoice; invite = null; $('installer').hidden = true; });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

surChangement((n) => { d = n; general(); });
general(); vue();
semer(d).then((ok) => { if (ok) vue(); });
