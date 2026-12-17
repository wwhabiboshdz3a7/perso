/* Appli téléphone INESA (PWA) : envoie des demandes au poste du bureau. */
(function () {
  'use strict';
  var I = window.INESA, e = I.echapper;
  var racine = document.getElementById('appli');
  var q = new URLSearchParams(location.search);
  if (q.get('poste')) { localStorage.setItem('inesa-appli-poste', q.get('poste').toUpperCase()); history.replaceState(null, '', location.pathname); }
  var code = localStorage.getItem('inesa-appli-poste');
  var relais = null, posteVu = false, attente = {};
  var db = I.charger();

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () { /* aperçu sans installation */ });
  var invite = null;
  window.addEventListener('beforeinstallprompt', function (ev) { ev.preventDefault(); invite = ev; var b = document.getElementById('installer'); if (b) b.hidden = false; });

  function relier() {
    racine.innerHTML = '<div class="mobile-tete"><b>INESA</b></div><div class="carte"><h1 style="font-size:1.6rem">Relier au poste du bureau</h1>' +
      '<p>Sur le PC, ouvrez la page « Poste du bureau » et scannez son QR code. Ou tapez le code affiché.</p>' +
      '<form id="f-code"><div class="champ"><label for="code">Code du poste</label><input type="text" id="code" autocapitalize="characters" autocomplete="off" placeholder="ABCD-1234" style="font-size:1.4rem;letter-spacing:.08em"></div><button class="btn" style="width:100%">Relier</button><p class="erreur" id="err" hidden>Le code a 8 caractères, par exemple ABCD-1234.</p></form></div>';
    document.getElementById('f-code').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var v = document.getElementById('code').value.toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (v.length !== 8) { document.getElementById('err').hidden = false; return; }
      code = v.slice(0, 4) + '-' + v.slice(4); localStorage.setItem('inesa-appli-poste', code); demarrer();
    });
  }

  function actions() {
    var st = db.stagiaires.filter(function (s) { return s.sessionId; });
    var ses = db.sessions.filter(function (s) { return s.statut !== 'annulee' && s.debut >= I.AUJOURDHUI; }).sort(function (a, b) { return a.debut < b.debut ? -1 : 1; }).slice(0, 4);
    var A = [];
    st.slice(0, 4).forEach(function (s) { var f = I.formation(db.sessions.filter(function (x) { return x.id === s.sessionId; })[0].formationId); A.push({ grp: 'Convocations', doc: 'convocation', stagiaireId: s.id, titre: 'Convocation de ' + s.prenom + ' ' + s.nom, sous: f.titre, c: I.DOMAINES[f.domaine].couleur }); });
    ses.forEach(function (s) { var f = I.formation(s.formationId); A.push({ grp: 'Feuilles d\'émargement', doc: 'emargement', sessionId: s.id, titre: f.titre.replace(/ : .*/, ''), sous: I.periode(s), c: I.DOMAINES[f.domaine].couleur }); });
    db.factures.slice(-2).forEach(function (f) { A.push({ grp: 'Factures', doc: 'facture', factureId: f.id, titre: 'Facture ' + f.id, sous: f.client + ', ' + I.euros(f.ht + f.tva), c: '#B23A48' }); });
    st.slice(0, 2).forEach(function (s) { A.push({ grp: 'Attestations', doc: 'attestation', stagiaireId: s.id, titre: 'Attestation de ' + s.prenom + ' ' + s.nom, sous: 'Fin de formation', c: '#1F8A4C' }); });
    return A;
  }

  var LISTE = [];
  function accueil() {
    LISTE = actions();
    var groupes = []; LISTE.forEach(function (a) { if (groupes.indexOf(a.grp) === -1) groupes.push(a.grp); });
    racine.innerHTML = '<div class="mobile-tete"><b>INESA</b><span class="etat-relais" id="etat"><i></i><span>Connexion…</span></span></div>' +
      '<button class="btn" id="installer" hidden style="width:100%;margin-bottom:1rem">Installer l\'appli sur ce téléphone</button>' +
      '<button class="btn gros-bouton" data-i="-1">Envoyer une demande de démo au PC</button>' +
      '<p class="discret" style="margin:-.6rem 0 0;font-size:.92rem">Le PC fabrique un PDF et l\'enregistre. Le résultat s\'affiche ici.</p>' +
      groupes.map(function (g) {
        return '<h2>' + g + '</h2>' + LISTE.map(function (a, i) { return a.grp !== g ? '' : '<button class="action" style="--a:' + a.c + '" data-i="' + i + '"><span><strong>' + e(a.titre) + '</strong><span>' + e(a.sous) + '</span></span><span class="etat" id="et-' + i + '">Générer</span></button>'; }).join('');
      }).join('') +
      '<p class="discret" style="margin-top:1.6rem;font-size:.9rem">Relié au poste ' + e(code) + '. <button class="btn lien" id="delier" style="font-size:.9rem">Changer de poste</button></p>';
    document.getElementById('installer').hidden = !invite;
  }

  function majEtat(s) {
    var el = document.getElementById('etat'); if (!el) return;
    var ok = posteVu;
    el.className = 'etat-relais ' + (ok ? 'ok' : s === 'ko' ? 'ko' : '');
    el.querySelector('span').textContent = ok ? 'PC relié' : s === 'ok' ? 'En attente du PC' : s === 'local' ? 'Même appareil seulement' : 'Hors ligne';
  }
  var dernierEtat = '';

  function demarrer() {
    db = I.charger();
    accueil();
    if (relais) relais.fermer();
    relais = INESA_RELAIS.ouvrir(code, 'appli-' + Math.random().toString(36).slice(2, 7), function (m) {
      if (m.type === 'present') { posteVu = true; majEtat(dernierEtat || 'ok'); }
      if (m.type === 'fait' || m.type === 'erreur') {
        posteVu = true; majEtat(dernierEtat || 'ok');
        var a = attente[m.ref]; if (!a) return; clearTimeout(a.minuteur); delete attente[m.ref];
        var el = document.getElementById('et-' + a.i);
        if (el) { el.textContent = m.type === 'fait' ? 'PDF créé sur le PC' : 'Erreur'; el.style.color = m.type === 'fait' ? '#1F8A4C' : '#B4261C'; }
        if (a.i === -1) { var b = document.querySelector('[data-i="-1"]'); b.textContent = m.type === 'fait' ? 'Reçu : ' + m.fichier + ' créé sur le PC' : m.txt; b.disabled = false; setTimeout(function () { b.textContent = 'Envoyer une demande de démo au PC'; }, 6000); }
        if (navigator.vibrate) navigator.vibrate(60);
      }
    }, function (s) { dernierEtat = s; majEtat(s); });
    setTimeout(function () { relais.envoyer({ type: 'bonjour' }); }, 800);
  }

  racine.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-i]');
    if (b) {
      var i = +b.getAttribute('data-i');
      var a = i === -1 ? { doc: 'demo', titre: 'Demande de démo' } : LISTE[i];
      var m = { type: 'demande', doc: a.doc, stagiaireId: a.stagiaireId, sessionId: a.sessionId, factureId: a.factureId, libelle: a.titre, t: Date.now() };
      relais.envoyer(m);
      var el = i === -1 ? null : document.getElementById('et-' + i);
      if (el) { el.textContent = 'Envoyé…'; el.style.color = ''; }
      if (i === -1) { b.textContent = 'Envoyé, le PC prépare le PDF…'; b.disabled = true; }
      attente[m.id] = { i: i, minuteur: setTimeout(function () {
        delete attente[m.id];
        if (el) { el.textContent = 'Pas de réponse'; el.style.color = '#B4261C'; }
        if (i === -1) { b.textContent = 'Pas de réponse du PC : la page Poste est-elle ouverte ?'; b.disabled = false; }
      }, 20000) };
      return;
    }
    if (ev.target.closest('#delier')) { localStorage.removeItem('inesa-appli-poste'); code = null; if (relais) relais.fermer(); relier(); return; }
    if (ev.target.closest('#installer') && invite) { invite.prompt(); invite = null; ev.target.hidden = true; }
  });

  if (code) demarrer(); else relier();
})();
