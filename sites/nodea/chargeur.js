/* Charge l'interface (dossier ui/ du dépôt privé) dans cette page.
   L'interface se met donc à jour toute seule, comme sur l'app de bureau. */
'use strict';

(function () {
  const api = window.nodea;
  const accueil = document.getElementById('accueil');

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

  // Installation : un seul lien pour tous les appareils.
  let invite = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); invite = e; majInstall(); });
  const installee = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  function appareil() {
    const ua = navigator.userAgent;
    const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (ios) return 'ios';
    if (/Android/.test(ua)) return 'android';
    if (/Macintosh/.test(ua)) return /Chrome|Edg\//.test(ua) ? 'chrome' : 'safari-mac';
    return 'chrome';
  }
  function htmlInstall() {
    if (installee()) return '';
    const a = appareil();
    const consigne = {
      ios: 'Touchez <b>Partager</b> <span class="ico">⬆︎</span> puis <b>Sur l\'écran d\'accueil</b>.',
      'safari-mac': 'Dans Safari : menu <b>Fichier</b> › <b>Ajouter au Dock</b>.',
      android: 'Menu <b>⋮</b> › <b>Installer l\'application</b>.',
      chrome: 'Cliquez sur l\'icône d\'installation à droite de la barre d\'adresse, ou menu › <b>Installer NODEA Manager</b>.'
    }[a];
    return `<div class="installer" id="installer">
      <strong>Installer NODEA sur cet appareil</strong>
      ${invite ? '<button type="button" id="b-installer">Installer l\'application</button>' : `<p>${consigne}</p>`}
      <p class="aide">Le même lien marche sur iPad, Mac et Windows. L'app se met à jour toute seule.</p>
    </div>`;
  }
  function majInstall() {
    const z = document.getElementById('installer');
    if (!z) return;
    z.outerHTML = htmlInstall();
    const b = document.getElementById('b-installer');
    if (b) b.onclick = async () => { invite.prompt(); await invite.userChoice; invite = null; majInstall(); };
  }

  function connexion(message) {
    const c = JSON.parse(localStorage.getItem('nodeaConfig') || '{}');
    accueil.innerHTML = `<form class="boite" id="f">
      <div class="marque"><img src="logo.svg" width="36" height="36" alt=""><span>NODEA</span></div>
      <h1>Manager <em>NODEA</em></h1>
      <p>Espace privé d'Ibra et d'Elias. Les documents restent dans le dépôt privé : il faut votre jeton GitHub pour les lire.</p>
      <label for="u">Qui êtes-vous ?</label>
      <select id="u"><option ${c.utilisateur === 'Ibra' ? 'selected' : ''}>Ibra</option><option ${c.utilisateur === 'Elias' ? 'selected' : ''}>Elias</option></select>
      <label for="t">Jeton GitHub</label>
      <input id="t" type="password" autocomplete="off" placeholder="github_pat_…" required>
      <p class="aide">Le jeton NODEA, le même sur tous les appareils. Il reste dans ce navigateur et ne sert qu'à parler à GitHub.</p>
      ${message ? `<p class="erreur">${message}</p>` : ''}
      <button type="submit">Ouvrir</button>
      ${htmlInstall()}
    </form>`;
    majInstall();
    document.getElementById('f').onsubmit = async (ev) => {
      ev.preventDefault();
      await api.enregistrerReglages({ token: document.getElementById('t').value, utilisateur: document.getElementById('u').value });
      demarrer();
    };
  }

  async function texte(chemin) { return api._lireDepot(chemin); }

  async function monterInterface() {
    const html = await texte('ui/index.html');
    const doc = new DOMParser().parseFromString(html, 'text/html');
    // Feuille de style avec ses polices.
    let css = await texte('ui/style.css');
    const polices = [...css.matchAll(/url\((fonts\/[^)]+)\)/g)].map(m => m[1]);
    for (const p of new Set(polices)) { try { css = css.split(`url(${p})`).join(`url(${await api._urlDepot('ui/' + p)})`); } catch { /* police manquante */ } }
    css += `
@media (max-width: 1100px) { body { grid-template-columns: 230px 1fr; } main { padding: 32px 28px 60px; } .g4 { grid-template-columns: repeat(2, 1fr); } .heros, .g2 { grid-template-columns: 1fr; } }
@media (max-width: 760px) { body { grid-template-columns: 1fr; grid-template-rows: auto 1fr; } .barre { max-height: 38vh; } .g3 { grid-template-columns: 1fr; } }
body { padding-top: env(safe-area-inset-top); }`;
    const style = document.createElement('style'); style.textContent = css; document.head.appendChild(style);
    try { window.NODEA_UI_VERSION = JSON.parse(await texte('ui/ui.json')).version; } catch { /* rien */ }
    // Corps de page, sans les scripts.
    doc.body.querySelectorAll('script').forEach(s => s.remove());
    document.body.className = doc.body.className;
    document.body.innerHTML = doc.body.innerHTML;
    for (const img of document.querySelectorAll('img[src]')) {
      const src = img.getAttribute('src');
      if (!/^(https?:|data:|blob:)/.test(src)) { try { img.src = await api._urlDepot('ui/' + src); } catch { /* rien */ } }
    }
    // Scripts, dans l'ordre.
    for (const s of ['ui/vendor/marked.umd.js', 'ui/app.js']) {
      const url = URL.createObjectURL(new Blob([await texte(s)], { type: 'text/javascript' }));
      await new Promise((ok, ko) => { const el = document.createElement('script'); el.src = url; el.onload = ok; el.onerror = ko; document.body.appendChild(el); });
    }
  }

  async function demarrer() {
    const c = JSON.parse(localStorage.getItem('nodeaConfig') || '{}');
    if (!c.token) return connexion();
    accueil.innerHTML = '<div class="boite chargement"><div class="roue"></div><p>Synchronisation avec GitHub…</p></div>';
    const e = await api._synchroniser();
    if (!api._aUnArbre()) return connexion(e.erreur ? e.erreur.message : 'Connexion impossible.');
    if (e.erreur && e.erreur.code === 'jeton') return connexion(e.erreur.message);
    try { await monterInterface(); }
    catch (err) { accueil.innerHTML = `<div class="boite"><h1>Oups.</h1><p>L'interface n'a pas pu se charger (${String(err.message || err)}).</p><button onclick="location.reload()">Réessayer</button></div>`; }
  }

  demarrer();
})();
