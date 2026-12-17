(function () {
  'use strict';
  var I = window.INESA, e = I.echapper, DOCS = window.INESA_DOCS;
  var racine = document.getElementById('espace');
  var db = I.charger();
  var page = 'accueil';
  var connecte = sessionStorage.getItem('inesa-espace') === '1';

  function moi() { return db.stagiaires.filter(function (s) { return s.id === db.compte.stagiaireId; })[0] || db.stagiaires[1]; }
  function maSession(st) { return db.sessions.filter(function (s) { return s.id === (st.sessionId || st.sessionSouhaitee); })[0]; }
  function maFormation(st) { var s = maSession(st); return I.formation(s ? s.formationId : st.formationId); }
  function sauver() { I.enregistrer(db); }
  function toast(t) { document.querySelectorAll('.toast').forEach(function (x) { x.remove(); }); var d = document.createElement('div'); d.className = 'toast'; d.setAttribute('role', 'status'); d.textContent = t; document.body.appendChild(d); setTimeout(function () { d.remove(); }, 2600); }
  function maintenant() { return new Date().toISOString().slice(0, 16); }

  function aFaire(st) {
    var l = [];
    I.DOCUMENTS.forEach(function (d) { if (st.documents[d.id] === 'a_signer') l.push({ txt: 'Signer : ' + d.nom, page: 'documents' }); });
    if (st.avancement.entretien && !st.avancement.positionnement && !(st.evaluations && st.evaluations.positionnement)) l.push({ txt: 'Passer le test de positionnement (5 minutes)', page: 'evaluations' });
    if (st.avancement.formation && !(st.evaluations && st.evaluations.satisfaction)) l.push({ txt: 'Donner votre avis sur la formation', page: 'evaluations' });
    if (!st.avancement.entretien) l.push({ txt: 'Attendre l\'appel de Sihem pour l\'entretien (sous deux jours ouvrés)', page: 'parcours', info: true });
    return l;
  }

  function connexion() {
    racine.className = 'espace-app connexion';
    var st = moi();
    racine.innerHTML = '<div class="carte"><h1 style="font-size:1.8rem">Mon espace stagiaire</h1><p>Connectez-vous avec l\'e-mail donné à l\'inscription.</p>' +
      '<form id="f-cnx" novalidate><div class="champ"><label for="cx-mail">E-mail</label><input type="email" id="cx-mail" autocomplete="email" value="' + e(st.email) + '"></div>' +
      '<div class="champ"><label for="cx-mdp">Mot de passe</label><input type="password" id="cx-mdp" autocomplete="current-password" value="demo-inesa"></div>' +
      '<div class="actions" style="margin-top:.5rem"><button class="btn" type="submit">Se connecter</button></div></form>' +
      '<p class="discret" style="margin-top:1rem">Démo : le compte de ' + e(st.prenom + ' ' + st.nom) + ' est prérempli. Pas encore inscrit ? <a href="../inscription.html">Faire une demande</a>.</p>' +
      '<div class="champ" style="margin-top:1rem"><label for="cx-autre">Ou ouvrir un autre compte de démonstration</label><select id="cx-autre">' +
      db.stagiaires.map(function (s) { return '<option value="' + s.id + '"' + (s.id === st.id ? ' selected' : '') + '>' + e(s.prenom + ' ' + s.nom) + ' (' + e(maFormation(s).titre) + ')</option>'; }).join('') + '</select></div></div>';
    document.getElementById('cx-autre').addEventListener('change', function (ev) { db.compte.stagiaireId = ev.target.value; sauver(); connexion(); });
    document.getElementById('f-cnx').addEventListener('submit', function (ev) { ev.preventDefault(); sessionStorage.setItem('inesa-espace', '1'); connecte = true; rendre(); });
  }

  var MENU = [['accueil', 'Accueil'], ['parcours', 'Mon parcours'], ['documents', 'Documents'], ['presences', 'Planning et présences'], ['evaluations', 'Évaluations'], ['messages', 'Messages'], ['profil', 'Mon profil']];

  function rendre() {
    if (!connecte) return connexion();
    db = I.charger();
    var st = moi(), f = maFormation(st), s = maSession(st), dom = I.DOMAINES[f.domaine];
    racine.className = 'espace-app';
    racine.style.setProperty('--c', dom.couleur);
    var nbSign = I.DOCUMENTS.filter(function (d) { return st.documents[d.id] === 'a_signer'; }).length;
    var nav = '<aside class="espace-nav"><p class="qui">' + e(st.prenom + ' ' + st.nom) + '</p><p class="discret" style="margin:0">' + e(f.titre) + '</p><ul>' +
      MENU.map(function (m) { var c = m[0] === 'documents' && nbSign ? '<span class="compteur" aria-label="' + nbSign + ' à signer">' + nbSign + '</span>' : ''; return '<li><a href="#' + m[0] + '"' + (page === m[0] ? ' aria-current="page"' : '') + '>' + m[1] + c + '</a></li>'; }).join('') +
      '</ul><button class="btn lien" type="button" data-deco>Se déconnecter</button></aside>';
    var h = '';
    var etapeIci = I.ETAPES.findIndex(function (x) { return !st.avancement[x.id]; });
    var ligne = '<ol class="ligne-prog" aria-label="Avancement du dossier">' + I.ETAPES.map(function (x, i) { return '<li class="' + (st.avancement[x.id] ? 'fait' : '') + (i === etapeIci ? ' ici' : '') + '"' + (i === etapeIci ? ' aria-current="step"' : '') + '>' + x.nom + '</li>'; }).join('') + '</ol>';

    if (page === 'accueil') {
      var af = aFaire(st);
      h = '<h1>Bonjour ' + e(st.prenom) + '</h1>' +
        '<div class="carte"><h2 style="font-size:1.2rem">Où en est votre dossier</h2>' + ligne + '<p class="discret" style="margin:0">' + (etapeIci === -1 ? 'Dossier terminé.' : 'Étape en cours : ' + I.ETAPES[etapeIci].nom.toLowerCase() + '.') + '</p></div>' +
        '<div class="grille-2" style="margin-top:1rem"><div class="carte"><h2 style="font-size:1.2rem">' + (s ? 'Votre session' : 'Date à fixer') + '</h2>' +
        (s ? '<div class="prochaine"><div class="jour"><b>' + new Date(s.debut + 'T12:00').getDate() + '</b><span>' + I.MOIS[new Date(s.debut + 'T12:00').getMonth()] + '</span></div><div><strong>' + e(f.titre) + '</strong><br>' + I.periode(s) + '<br>' + e(s.horaires) + '<br>' + e(s.salle) + ', 13 rue Paradis</div></div>' + (st.sessionId ? '' : '<p class="discret" style="margin:.8rem 0 0">Date demandée, confirmée après l\'entretien.</p>')
           : '<p>On vous propose une date lors de l\'entretien.</p>') + '</div>' +
        '<div class="carte"><h2 style="font-size:1.2rem">À faire</h2>' + (af.length ? '<ul class="a-faire">' + af.map(function (a) { return '<li><span>' + e(a.txt) + '</span>' + (a.info ? '' : '<a class="btn petit" href="#' + a.page + '">Y aller</a>') + '</li>'; }).join('') + '</ul>' : '<p>Rien à faire pour l\'instant.</p>') + '</div></div>';
    }
    if (page === 'parcours') {
      h = '<h1>Mon parcours</h1><div class="carte">' + ligne + '</div><div class="carte"><ol class="parcours" style="color:' + dom.couleur + '">' + I.ETAPES.map(function (x) {
        return '<li><h3 style="color:var(--encre)">' + x.nom + ' ' + (st.avancement[x.id] ? '<span class="etiquette ok">Fait</span>' : '<span class="etiquette neutre">À venir</span>') + '</h3><p>' + ({
          demande: 'Votre demande en ligne.', entretien: 'Échange avec Sihem sur vos besoins et le financement.', positionnement: 'Questionnaire pour adapter la formation à votre niveau.',
          convention: 'Le contrat entre INESA et le financeur. Vous ou votre employeur le signez en ligne.', convocation: 'Les infos pratiques : date, lieu, horaires.',
          formation: 'Vous signez votre présence chaque demi-journée.', evaluation: 'Évaluation des acquis et questionnaire de satisfaction.', attestation: 'Votre attestation, téléchargeable ici.' })[x.id] + '</p></li>';
      }).join('') + '</ol></div>';
    }
    if (page === 'documents') {
      h = '<h1>Mes documents</h1><div class="carte defile-x"><table class="tableau"><thead><tr><th>Document</th><th>État</th><th></th></tr></thead><tbody>' +
        I.DOCUMENTS.map(function (d) {
          var et = st.documents[d.id];
          var lab = { pret: '<span class="etiquette ok">Disponible</span>', a_signer: '<span class="etiquette attente">À signer</span>', signe: '<span class="etiquette ok">Signé</span>', a_faire: '<span class="etiquette neutre">Pas encore prêt</span>' }[et];
          var act = et === 'a_faire' ? '' : '<button class="btn petit second" data-voir="' + d.id + '">Lire</button> ' + (et === 'a_signer' ? '<button class="btn petit" data-signer="' + d.id + '">Signer</button>' : '');
          return '<tr><td>' + d.nom + '</td><td>' + lab + '</td><td style="text-align:right;white-space:nowrap">' + act + '</td></tr>';
        }).join('') + '</tbody></table></div><p class="discret">Les documents apparaissent ici dès qu\'INESA les a préparés. Vous recevez un e-mail à chaque nouveau document.</p>';
    }
    if (page === 'presences') {
      h = '<h1>Planning et présences</h1>';
      if (!s || !st.sessionId) h += '<div class="carte"><p>Le planning apparaît quand votre inscription à une session est confirmée.</p></div>';
      else {
        h += '<div class="carte defile-x"><p>Signez votre présence au début de chaque demi-journée. Le bouton s\'active le jour même. <span class="discret">(Démo : tous les boutons sont actifs.)</span></p><table class="presences"><thead><tr><th>Jour</th><th>Matin, 9h00-12h30</th><th>Après-midi, 13h30-17h00</th></tr></thead><tbody>' +
          s.jours.map(function (j) {
            function cell(dp) { var k = j + '-' + dp; return st.emargements[k] ? '<span class="etiquette ok">Signé à ' + st.emargements[k].slice(11, 16) + '</span>' : '<button class="btn petit second" data-emarger="' + k + '">Signer ma présence</button>'; }
            return '<tr><td>' + I.dateLongue(j) + '</td><td>' + cell('am') + '</td><td>' + cell('pm') + '</td></tr>';
          }).join('') + '</tbody></table></div>';
      }
    }
    if (page === 'evaluations') {
      var ev = st.evaluations || {};
      h = '<h1>Évaluations</h1><div class="carte"><h2 style="font-size:1.2rem">Test de positionnement</h2>' +
        (ev.positionnement || st.avancement.positionnement ? '<p><span class="etiquette ok">Rendu</span> Merci. Le formateur l\'a reçu et adaptera les exercices à votre niveau.</p>'
          : '<p>Pour chaque objectif de la formation, dites où vous en êtes. Il n\'y a pas de mauvaise réponse.</p><form id="f-pos">' + f.objectifs.map(function (o, i) {
            return '<fieldset class="quiz-q"><legend style="font-weight:700;margin-bottom:.4rem">' + e(o) + '</legend><div class="options" style="grid-template-columns:repeat(3,1fr)">' +
              ['Je ne sais pas faire', 'Un peu', 'Je sais faire'].map(function (r, k) { return '<label class="option"><input type="radio" name="q' + i + '" value="' + k + '" required><div><strong>' + r + '</strong></div></label>'; }).join('') + '</div></fieldset>';
          }).join('') + '<button class="btn" type="submit">Envoyer mes réponses</button><p class="erreur" id="err-pos" hidden>Répondez à chaque ligne.</p></form>') + '</div>' +
        '<div class="carte"><h2 style="font-size:1.2rem">Votre avis sur la formation</h2>' +
        (ev.satisfaction ? '<p><span class="etiquette ok">Rendu</span> Note moyenne donnée : ' + ev.satisfaction.moyenne + ' / 5. Merci.</p>'
          : '<p>À remplir le dernier jour. Vos réponses servent à améliorer la formation.' + (st.avancement.formation ? '' : ' <span class="discret">(Démo : disponible dès maintenant.)</span>') + '</p><form id="f-sat">' +
            ['Le contenu correspondait à vos attentes', 'Le formateur était clair', 'Les exercices étaient utiles pour votre travail', 'L\'organisation (salle, horaires, documents)'].map(function (q, i) {
              return '<fieldset class="quiz-q"><legend style="font-weight:700;margin-bottom:.3rem">' + q + '</legend><div class="etoiles" data-et>' + [1, 2, 3, 4, 5].map(function (n) { return '<input type="radio" id="s' + i + '-' + n + '" name="s' + i + '" value="' + n + '"><label for="s' + i + '-' + n + '" title="' + n + ' sur 5">★<span class="sr">' + n + ' sur 5</span></label>'; }).join('') + '</div></fieldset>';
            }).join('') + '<div class="champ"><label for="sat-com">Un commentaire ? <span class="aide">Facultatif</span></label><textarea id="sat-com"></textarea></div><button class="btn" type="submit">Envoyer mon avis</button><p class="erreur" id="err-sat" hidden>Donnez une note à chaque question.</p></form>') + '</div>';
    }
    if (page === 'messages') {
      h = '<h1>Messages</h1><div class="carte"><div class="fil-msg" id="fil">' + (st.messages.length ? st.messages.map(function (m) { return '<div class="msg' + (m.de === 'moi' ? ' moi' : '') + '">' + e(m.txt) + '<small>' + (m.de === 'moi' ? 'Vous' : 'INESA') + ', ' + m.t.replace('T', ' à ') + '</small></div>'; }).join('') : '<p class="discret">Pas encore de message. Posez votre question ici, Sihem vous répond.</p>') + '</div>' +
        '<form id="f-msg" class="formulaire-ligne" style="margin-top:1rem"><label for="m-txt" class="sr">Votre message</label><input id="m-txt" placeholder="Écrire à INESA" autocomplete="off"><button class="btn" type="submit">Envoyer</button></form></div>';
    }
    if (page === 'profil') {
      h = '<h1>Mon profil</h1><div class="carte"><form id="f-profil"><div class="deux-champs"><div class="champ"><label for="p-mail">E-mail</label><input type="email" id="p-mail" value="' + e(st.email) + '"></div><div class="champ"><label for="p-tel">Téléphone</label><input type="tel" id="p-tel" value="' + e(st.tel) + '"></div></div>' +
        '<p><strong>Situation :</strong> ' + e((I.PROFILS[st.profil] || {}).nom || '') + (st.entreprise ? ', ' + e(st.entreprise) : '') + '<br><strong>Financement :</strong> ' + e(st.financeur || 'à étudier') + '</p>' +
        '<div class="champ"><label for="p-amen">Aménagement <span class="aide">Handicap, santé, contrainte : décrivez ce qui vous aiderait. Seule la référente handicap le lit.</span></label><textarea id="p-amen">' + e(st.handicap) + '</textarea></div>' +
        '<button class="btn" type="submit">Enregistrer</button></form></div>';
    }
    racine.innerHTML = nav + '<div class="espace-main">' + h + '</div>';
    var fil = document.getElementById('fil'); if (fil) fil.scrollTop = fil.scrollHeight;
  }

  function modale(titre, contenu, actions) {
    var m = document.createElement('div'); m.className = 'modale'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-label', titre);
    m.innerHTML = '<div class="modale-boite"><div class="modale-barre"><h2>' + e(titre) + '</h2><div style="display:flex;gap:.5rem">' + (actions || '') + '<button class="btn petit second" data-fermer>Fermer</button></div></div>' + contenu + '</div>';
    document.body.appendChild(m);
    var ferm = function () { m.remove(); document.removeEventListener('keydown', esc); };
    var esc = function (ev) { if (ev.key === 'Escape') ferm(); };
    document.addEventListener('keydown', esc);
    m.addEventListener('click', function (ev) { if (ev.target === m || ev.target.closest('[data-fermer]')) ferm(); });
    m.querySelector('[data-fermer]').focus();
    return { el: m, fermer: ferm };
  }

  function padSignature(canvas) {
    var ctx = canvas.getContext('2d'), dessine = false, trace = false;
    function taille() { var r = canvas.getBoundingClientRect(); canvas.width = r.width * 2; canvas.height = r.height * 2; ctx.scale(2, 2); ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.strokeStyle = '#14213D'; }
    taille();
    function pos(ev) { var r = canvas.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; }
    canvas.addEventListener('pointerdown', function (ev) { dessine = true; var p = pos(ev); ctx.beginPath(); ctx.moveTo(p[0], p[1]); canvas.setPointerCapture(ev.pointerId); });
    canvas.addEventListener('pointermove', function (ev) { if (!dessine) return; var p = pos(ev); ctx.lineTo(p[0], p[1]); ctx.stroke(); trace = true; });
    canvas.addEventListener('pointerup', function () { dessine = false; });
    return { vide: function () { return !trace; }, effacer: function () { ctx.clearRect(0, 0, canvas.width, canvas.height); trace = false; } };
  }

  racine.addEventListener('click', function (ev) {
    var t = ev.target, st = moi();
    if (t.closest('[data-deco]')) { sessionStorage.removeItem('inesa-espace'); connecte = false; location.hash = ''; rendre(); return; }
    var v = t.closest('[data-voir]');
    if (v) { var id = v.getAttribute('data-voir'); var d = I.DOCUMENTS.filter(function (x) { return x.id === id; })[0]; modale(d.nom, DOCS.rendre(id, st, db), '<button class="btn petit second" onclick="window.print()">Imprimer ou PDF</button>'); return; }
    var sg = t.closest('[data-signer]');
    if (sg) {
      var did = sg.getAttribute('data-signer'), dn = I.DOCUMENTS.filter(function (x) { return x.id === did; })[0];
      var m = modale('Signer : ' + dn.nom, DOCS.rendre(did, st, db) + '<div class="carte" style="margin-top:1rem"><p><strong>Signez dans le cadre</strong> avec le doigt ou la souris.</p><canvas class="signature-zone" aria-label="Zone de signature"></canvas><p class="case" style="margin-top:.8rem"><input type="checkbox" id="sg-ok"><label for="sg-ok">J\'ai lu le document et je le signe.</label></p><div class="actions"><button class="btn second petit" data-effacer>Effacer</button><button class="btn" data-valider>Signer le document</button></div><p class="erreur" id="sg-err" hidden></p></div>');
      var pad = padSignature(m.el.querySelector('canvas'));
      m.el.querySelector('[data-effacer]').onclick = function () { pad.effacer(); };
      m.el.querySelector('[data-valider]').onclick = function () {
        var err = m.el.querySelector('#sg-err');
        if (pad.vide()) { err.textContent = 'Le cadre de signature est vide.'; err.hidden = false; return; }
        if (!m.el.querySelector('#sg-ok').checked) { err.textContent = 'Cochez la case pour confirmer.'; err.hidden = false; return; }
        st.documents[did] = 'signe';
        if (did === 'convention') st.avancement.convention = true;
        db.journal.unshift({ t: maintenant(), qui: st.prenom + ' ' + st.nom, quoi: dn.nom + ' signé(e) depuis l\'espace stagiaire' });
        sauver(); m.fermer(); rendre(); toast(dn.nom + ' signé(e)');
      };
      return;
    }
    var em = t.closest('[data-emarger]');
    if (em) {
      var k = em.getAttribute('data-emarger');
      var m2 = modale('Signer ma présence', '<div class="carte"><p>' + I.dateLongue(k.slice(0, 10)) + ', ' + (k.slice(11) === 'am' ? 'matin' : 'après-midi') + '</p><canvas class="signature-zone" aria-label="Zone de signature"></canvas><div class="actions"><button class="btn" data-valider>Signer ma présence</button></div><p class="erreur" id="em-err" hidden>Le cadre de signature est vide.</p></div>');
      var pad2 = padSignature(m2.el.querySelector('canvas'));
      m2.el.querySelector('[data-valider]').onclick = function () {
        if (pad2.vide()) { m2.el.querySelector('#em-err').hidden = false; return; }
        st.emargements[k] = maintenant(); sauver(); m2.fermer(); rendre(); toast('Présence signée');
      };
    }
  });

  racine.addEventListener('change', function (ev) {
    var g = ev.target.closest('[data-et]');
    if (g) { var val = +ev.target.value; g.querySelectorAll('label').forEach(function (l, i) { l.classList.toggle('on', i < val); }); }
  });

  racine.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var st = moi(), f = maFormation(st), fm = ev.target;
    st.evaluations = st.evaluations || {};
    if (fm.id === 'f-pos') {
      var rep = f.objectifs.map(function (o, i) { var c = fm.querySelector('input[name=q' + i + ']:checked'); return c ? +c.value : null; });
      if (rep.indexOf(null) > -1) { document.getElementById('err-pos').hidden = false; return; }
      st.evaluations.positionnement = { score: rep.reduce(function (a, b) { return a + b; }, 0), total: rep.length * 2, t: maintenant() };
      st.avancement.positionnement = true; st.documents.positionnement = 'pret';
      db.journal.unshift({ t: maintenant(), qui: st.prenom + ' ' + st.nom, quoi: 'Test de positionnement rendu' });
      sauver(); rendre(); toast('Réponses envoyées');
    }
    if (fm.id === 'f-sat') {
      var notes = [0, 1, 2, 3].map(function (i) { var c = fm.querySelector('input[name=s' + i + ']:checked'); return c ? +c.value : null; });
      if (notes.indexOf(null) > -1) { document.getElementById('err-sat').hidden = false; return; }
      var moy = Math.round(notes.reduce(function (a, b) { return a + b; }, 0) / notes.length * 10) / 10;
      st.evaluations.satisfaction = { notes: notes, moyenne: moy, commentaire: document.getElementById('sat-com').value, t: maintenant() };
      db.journal.unshift({ t: maintenant(), qui: st.prenom + ' ' + st.nom, quoi: 'Questionnaire de satisfaction rendu (' + moy + ' / 5)' });
      sauver(); rendre(); toast('Avis envoyé, merci');
    }
    if (fm.id === 'f-msg') {
      var txt = document.getElementById('m-txt').value.trim(); if (!txt) return;
      st.messages.push({ de: 'moi', t: maintenant(), txt: txt });
      db.journal.unshift({ t: maintenant(), qui: st.prenom + ' ' + st.nom, quoi: 'Message reçu : « ' + txt.slice(0, 60) + ' »' });
      sauver(); rendre(); document.getElementById('m-txt').focus();
    }
    if (fm.id === 'f-profil') {
      st.email = document.getElementById('p-mail').value.trim(); st.tel = document.getElementById('p-tel').value.trim();
      var amen = document.getElementById('p-amen').value.trim();
      if (amen && amen !== st.handicap) db.journal.unshift({ t: maintenant(), qui: st.prenom + ' ' + st.nom, quoi: 'Demande d\'aménagement mise à jour' });
      st.handicap = amen; sauver(); rendre(); toast('Profil enregistré');
    }
  });

  function lireHash() { var h = location.hash.slice(1); page = MENU.some(function (m) { return m[0] === h; }) ? h : 'accueil'; rendre(); window.scrollTo(0, 0); }
  window.addEventListener('hashchange', lireHash);
  lireHash();
})();
