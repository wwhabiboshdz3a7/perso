/* INESA Gestion : les outils de Sihem (démo). Tout est calculé dans le navigateur à partir de la base de démonstration. */
(function () {
  'use strict';
  var I = window.INESA, e = I.echapper, DOCS = window.INESA_DOCS;
  var racine = document.getElementById('gestion');
  var db = I.charger();
  var vueCourante = 'aujourdhui';
  var moisAffiche = (function () { var d = new Date(I.AUJOURDHUI + 'T12:00'); if (d < new Date('2027-01-01T00:00')) return '2027-01'; return I.AUJOURDHUI.slice(0, 7); })();
  var brouillon = null;   // session en cours de programmation
  var selection = null;   // session ouverte dans le panneau
  var ficheOuverte = null;

  function sauver() { I.enregistrer(db); }
  function maintenant() { return new Date().toISOString().slice(0, 16); }
  function noter(quoi, qui) { db.journal.unshift({ t: maintenant(), qui: qui || 'Sihem', quoi: quoi }); }
  function toast(t) { document.querySelectorAll('.toast').forEach(function (x) { x.remove(); }); var d = document.createElement('div'); d.className = 'toast'; d.setAttribute('role', 'status'); d.textContent = t; document.body.appendChild(d); setTimeout(function () { d.remove(); }, 2800); }
  function session(id) { return db.sessions.filter(function (s) { return s.id === id; })[0]; }
  function stagiaire(id) { return db.stagiaires.filter(function (s) { return s.id === id; })[0]; }
  function nomCourt(f) { var t = f.titre.replace(/ : .*/, '').replace(/ \(RNCP.*\)/, ''); if (t.length <= 42) return t; return t.slice(0, 40).replace(/\s+\S*$/, '') + '…'; }

  /* ---------- Jours fériés (France métropolitaine) ---------- */
  function paques(a) {
    var c = Math.floor(a / 100), n = a - 19 * Math.floor(a / 19), k = Math.floor((c - 17) / 25), i = c - Math.floor(c / 4) - Math.floor((c - k) / 3) + 19 * n + 15;
    i = i - 30 * Math.floor(i / 30); i = i - Math.floor(i / 28) * (1 - Math.floor(i / 28) * Math.floor(29 / (i + 1)) * Math.floor((21 - n) / 11));
    var j = a + Math.floor(a / 4) + i + 2 - c + Math.floor(c / 4); j = j - 7 * Math.floor(j / 7);
    var l = i - j, m = 3 + Math.floor((l + 40) / 44), d = l + 28 - 31 * Math.floor(m / 4);
    return a + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0');
  }
  var feriesCache = {};
  function feries(a) {
    if (feriesCache[a]) return feriesCache[a];
    var p = paques(a), f = {};
    f[a + '-01-01'] = 'Jour de l\'an'; f[I.ajouterJours(p, 1)] = 'Lundi de Pâques'; f[a + '-05-01'] = 'Fête du travail'; f[a + '-05-08'] = 'Victoire 1945';
    f[I.ajouterJours(p, 39)] = 'Ascension'; f[I.ajouterJours(p, 50)] = 'Lundi de Pentecôte'; f[a + '-07-14'] = 'Fête nationale'; f[a + '-08-15'] = 'Assomption';
    f[a + '-11-01'] = 'Toussaint'; f[a + '-11-11'] = 'Armistice'; f[a + '-12-25'] = 'Noël';
    return (feriesCache[a] = f);
  }
  function ferie(iso) { return feries(+iso.slice(0, 4))[iso]; }
  function joursFormation(debut, nb) {
    var out = [], d = debut, garde = 0;
    while (out.length < nb && garde++ < 120) { var j = new Date(d + 'T12:00').getDay(); if (j !== 0 && j !== 6 && !ferie(d)) out.push(d); d = I.ajouterJours(d, 1); }
    return out;
  }

  /* ---------- Contrôles de programmation ---------- */
  function controlesSession(s, ignorerId) {
    var r = [];
    var autres = db.sessions.filter(function (x) { return x.id !== ignorerId && x.statut !== 'annulee'; });
    s.jours.forEach(function (j) {
      autres.forEach(function (o) {
        if (o.jours.indexOf(j) === -1) return;
        var fo = I.formation(o.formationId);
        if (o.formateurId === s.formateurId) r.push({ ko: true, txt: I.formateur(s.formateurId).nom + ' anime déjà « ' + nomCourt(fo) + ' » le ' + I.dateCourte(j) + '.' });
        if (o.salle === s.salle && s.salle !== 'À distance') r.push({ ko: true, txt: s.salle + ' est déjà prise le ' + I.dateCourte(j) + ' (« ' + nomCourt(fo) + ' »).' });
      });
    });
    var f = I.formation(s.formationId), fm = I.formateur(s.formateurId);
    if (fm.domaines && fm.domaines.indexOf(f.domaine) === -1) r.push({ ko: true, txt: fm.nom + ' n\'est pas référencé(e) pour ce domaine. Qualiopi demande de justifier sa compétence (indicateur 21).' });
    var sautes = [];
    for (var d = s.debut; d <= s.fin; d = I.ajouterJours(d, 1)) if (ferie(d)) sautes.push(ferie(d) + ' (' + I.dateCourte(d) + ')');
    if (sautes.length) r.push({ info: true, txt: 'Jour férié sauté : ' + sautes.join(', ') + '.' });
    if (s.debut < I.ajouterJours(I.AUJOURDHUI, 15)) r.push({ info: true, txt: 'Moins de 15 jours avant le début : un OPCO peut refuser une demande déposée si tard.' });
    if (!r.some(function (x) { return x.ko; })) r.unshift({ ok: true, txt: 'Formateur et salle disponibles sur les ' + s.jours.length + ' jour' + (s.jours.length > 1 ? 's' : '') + '.' });
    return r;
  }
  function conflitsGlobaux() {
    var ids = {};
    db.sessions.forEach(function (s) { if (s.statut !== 'annulee' && controlesSession(s, s.id).some(function (c) { return c.ko; })) ids[s.id] = true; });
    return ids;
  }

  /* ---------- Compteurs ---------- */
  function compteurs() {
    var dem = db.demandes.filter(function (d) { return d.statut === 'a_traiter'; }).length;
    var aSigner = 0; db.stagiaires.forEach(function (s) { I.DOCUMENTS.forEach(function (d) { if (s.documents[d.id] === 'a_signer') aSigner++; }); });
    var retard = db.factures.filter(function (f) { return f.statut === 'en_retard' || (f.statut === 'envoyee' && f.echeance < I.AUJOURDHUI); }).length;
    var anomalies = anomaliesPaie().filter(function (a) { return !a.reglee; }).length;
    var prochaines = db.sessions.filter(function (s) { return s.statut !== 'annulee' && s.debut >= I.AUJOURDHUI && s.debut <= I.ajouterJours(I.AUJOURDHUI, 45); }).length;
    var msgs = db.stagiaires.reduce(function (n, s) { return n + (s.messages.length && s.messages[s.messages.length - 1].de === 'moi' ? 1 : 0); }, 0);
    return { dem: dem, aSigner: aSigner, retard: retard, anomalies: anomalies, prochaines: prochaines, msgs: msgs };
  }

  /* ---------- Paie ---------- */
  function anomaliesPaie() {
    var p = db.paie, vus = {}, out = [];
    p.lignes.forEach(function (l, i) {
      if (l.ignoree) return;
      var cle = l.matricule + l.heures + l.hsup + l.prime;
      if (p.connus.indexOf(l.matricule) === -1) out.push({ i: i, type: 'inconnu', txt: l.matricule + ' ' + l.salarie + ' : salarié inconnu chez cet employeur (entrée non déclarée ?)', reglee: !!l.ok_inconnu });
      if (vus[cle]) out.push({ i: i, type: 'doublon', txt: l.matricule + ' ' + l.salarie + ' : ligne en double', reglee: false });
      vus[cle] = true;
      if (l.hsup > 15) out.push({ i: i, type: 'hsup', txt: l.matricule + ' ' + l.salarie + ' : ' + l.hsup + ' h supplémentaires, inhabituel (moyenne 3 h)', reglee: !!l.ok_hsup });
      if (l.absence > 0 && p.justificatifs[l.matricule] === false) out.push({ i: i, type: 'justif', txt: l.matricule + ' ' + l.salarie + ' : ' + l.absence + ' jour(s) d\'absence sans justificatif reçu', reglee: !!l.ok_justif });
    });
    return out;
  }

  /* ---------- Rendu général ---------- */
  var MENU = [
    ['aujourdhui', 'Aujourd\'hui'], ['planning', 'Programmation'], ['inscriptions', 'Inscriptions'], ['stagiaires', 'Stagiaires et dossiers'],
    ['qualiopi', 'Qualiopi'], ['facturation', 'Facturation'], ['paie', 'Paie'], ['assistant', 'Assistant'], ['whatsapp', 'Assistant WhatsApp'], ['journal', 'Journal']
  ];

  /* Un outil seul (outils/<nom>/) ou le tout-en-un (gestion/) */
  var R = racine.getAttribute('data-racine') || '../';
  var OUTILS = {
    programmation: { nom: 'Planning', detail: 'Programmation des formations', couleur: '#0E7C86', vues: ['planning'] },
    dossiers: { nom: 'Dossiers', detail: 'Inscriptions et dossiers stagiaires', couleur: '#3D4DB7', vues: ['inscriptions', 'stagiaires'] },
    qualiopi: { nom: 'Qualiopi', detail: 'Preuves et classeur d\'audit', couleur: '#2E7D32', vues: ['qualiopi'] },
    facturation: { nom: 'Factures', detail: 'Devis, factures et relances', couleur: '#B23A48', vues: ['facturation'] },
    paie: { nom: 'Paie', detail: 'Variables de paie vers Sage', couleur: '#9A5B00', vues: ['paie'] },
    assistant: { nom: 'Assistant', detail: 'Questions sur vos dossiers', couleur: '#14213D', vues: ['assistant'] }
  };
  var OUTIL = OUTILS[racine.getAttribute('data-outil')] || null;
  var OUTIL_DE = {}; Object.keys(OUTILS).forEach(function (k) { OUTILS[k].vues.forEach(function (v) { OUTIL_DE[v] = k; }); });
  function permis(v) { return !OUTIL || OUTIL.vues.indexOf(v) > -1; }
  function versAutreOutil(v, extra) { location.href = R + 'outils/' + (OUTIL_DE[v] || '') + '/' + (extra || '') + '#' + v; }

  function rendreOutil() {
    var c = compteurs();
    var badges = { inscriptions: c.dem, facturation: c.retard, paie: c.anomalies, stagiaires: c.msgs };
    var noms = {}; MENU.forEach(function (m) { noms[m[0]] = m[1]; });
    racine.className = 'gestion-app outil-seul';
    racine.style.setProperty('--outil', OUTIL.couleur);
    var barre = '<header class="o-barre"><div class="o-nom"><span class="o-pastille" aria-hidden="true"></span><div><b>INESA ' + OUTIL.nom + '</b><span>' + OUTIL.detail + '</span></div></div>' +
      (OUTIL.vues.length > 1 ? '<nav class="o-onglets" aria-label="Sections">' + OUTIL.vues.map(function (v) { var b = badges[v] ? ' <span class="compteur">' + badges[v] + '</span>' : ''; return '<a href="#' + v + '"' + (vueCourante === v ? ' aria-current="page"' : '') + '>' + noms[v] + b + '</a>'; }).join('') + '</nav>' : '') +
      '<div class="o-liens"><span class="o-etat"><span class="connexion-ok"></span>Serveur INESA</span><a href="' + R + 'outils/">Tous les outils</a></div></header>';
    racine.innerHTML = barre + '<div class="g-main" id="g-main">' + VUES[vueCourante]() + '</div>';
    if (vueCourante === 'assistant') { var ch = document.getElementById('chat'); if (ch) ch.scrollTop = ch.scrollHeight; }
  }

  function rendre() {
    if (OUTIL) return rendreOutil();
    var c = compteurs();
    var badges = { inscriptions: c.dem, facturation: c.retard, paie: c.anomalies, stagiaires: c.msgs };
    var cote = '<aside class="g-cote"><div class="g-marque"><span class="logo-pastilles" aria-hidden="true">' + Object.keys(I.DOMAINES).map(function (k) { return '<i style="background:' + I.DOMAINES[k].couleur + '"></i>'; }).join('') + '</span><div><b>NODEA Formation</b><br><span>Espace INESA</span></div></div>' +
      '<nav aria-label="Outils"><ul>' + MENU.map(function (m) { var b = badges[m[0]] ? '<span class="compteur">' + badges[m[0]] + '</span>' : ''; return '<li><a href="#' + m[0] + '"' + (vueCourante === m[0] ? ' aria-current="page"' : '') + '>' + m[1] + b + '</a></li>'; }).join('') + '</ul></nav>' +
      '<div class="bas"><p style="margin:0 0 .6rem;line-height:1.5"><span class="connexion-ok"></span>Serveur INESA en ligne<br><span class="connexion-ok"></span>PC du bureau relié (extension)<br><span class="connexion-ok"></span>Sage relié par API</p><p style="margin:0 0 .4rem">Connectée : Sihem</p><p style="margin:0 0 .4rem"><a href="' + R + 'index.html">Voir le site</a> · <a href="' + R + 'poste/" target="_blank">Poste du bureau</a></p><button type="button" data-reinit-g>Remettre la démo à zéro</button></div></aside>';
    var h = VUES[vueCourante]();
    racine.innerHTML = cote + '<div class="g-main" id="g-main">' + h + '</div>';
    if (vueCourante === 'assistant') { var ch = document.getElementById('chat'); if (ch) ch.scrollTop = ch.scrollHeight; }
    if (vueCourante === 'whatsapp') { var wf = document.getElementById('wa-fil'); if (wf) wf.scrollTop = wf.scrollHeight; majWaEtat(); }
  }

  function tete(titre, sous, droite) { return '<div class="g-tete"><div><h1>' + titre + '</h1>' + (sous ? '<p>' + sous + '</p>' : '') + '</div>' + (droite || '') + '</div>'; }
  function pastille(f) { var d = I.DOMAINES[f.domaine]; return '<span class="ligne-pastille" style="background:' + d.couleur + ';width:1.25rem;height:1.25rem;font-size:.7rem">' + d.ligne + '</span>'; }
  function jauge(n, max) { var p = Math.min(100, Math.round(n / max * 100)); return '<div class="jauge' + (n >= max ? ' plein' : '') + '" role="img" aria-label="' + n + ' sur ' + max + '"><i style="width:' + p + '%"></i></div>'; }

  var VUES = {};

  /* ---------- Aujourd'hui ---------- */
  VUES.aujourdhui = function () {
    var c = compteurs();
    var proch = db.sessions.filter(function (s) { return s.statut !== 'annulee' && s.debut >= I.AUJOURDHUI; }).sort(function (a, b) { return a.debut < b.debut ? -1 : 1; }).slice(0, 6);
    var taches = [];
    db.demandes.filter(function (d) { return d.statut === 'a_traiter'; }).forEach(function (d) { taches.push(['Appeler ' + d.prenom + ' ' + d.nom + ' pour l\'entretien (' + nomCourt(I.formation(d.formationId)) + ')', 'inscriptions']); });
    db.stagiaires.forEach(function (s) { if (s.messages.length && s.messages[s.messages.length - 1].de === 'moi') taches.push(['Répondre au message de ' + s.prenom + ' ' + s.nom, 'stagiaires', s.id]); });
    db.sessions.forEach(function (s) {
      if (s.statut === 'annulee' || s.debut < I.AUJOURDHUI || s.debut > I.ajouterJours(I.AUJOURDHUI, 30)) return;
      var sansConv = I.inscrits(db, s.id).filter(function (st) { return st.documents.convocation === 'a_faire'; });
      if (sansConv.length) taches.push(['Envoyer ' + sansConv.length + ' convocation' + (sansConv.length > 1 ? 's' : '') + ' pour « ' + nomCourt(I.formation(s.formationId)) + ' » du ' + I.dateCourte(s.debut), 'planning', null, s.id]);
    });
    db.factures.filter(function (f) { return f.statut === 'en_retard'; }).forEach(function (f) { taches.push(['Relancer ' + f.client + ' (facture ' + f.id + ', ' + I.euros(f.ht + f.tva) + ')', 'facturation']); });
    if (c.anomalies) taches.push(['Vérifier ' + c.anomalies + ' anomalie' + (c.anomalies > 1 ? 's' : '') + ' dans les variables de paie de ' + db.paie.employeur, 'paie']);
    return tete('Bonjour Sihem', I.dateLongue(I.AUJOURDHUI).replace(/^./, function (x) { return x.toUpperCase(); })) +
      '<div class="chiffres">' +
        '<a class="chiffre' + (c.dem ? ' chaud' : '') + '" href="#inscriptions"><b>' + c.dem + '</b><span>demande' + (c.dem > 1 ? 's' : '') + ' d\'inscription à traiter</span></a>' +
        '<a class="chiffre" href="#planning"><b>' + c.prochaines + '</b><span>sessions dans les 45 jours</span></a>' +
        '<a class="chiffre" href="#stagiaires"><b>' + c.aSigner + '</b><span>documents en attente de signature</span></a>' +
        '<a class="chiffre' + (c.retard ? ' chaud' : '') + '" href="#facturation"><b>' + c.retard + '</b><span>facture' + (c.retard > 1 ? 's' : '') + ' en retard</span></a>' +
        '<a class="chiffre' + (c.anomalies ? ' chaud' : '') + '" href="#paie"><b>' + c.anomalies + '</b><span>anomalie' + (c.anomalies > 1 ? 's' : '') + ' de paie</span></a>' +
      '</div><div class="grille-2"><div class="carte"><h2 style="font-size:1.2rem">À faire</h2>' +
      (taches.length ? '<ul class="a-faire">' + taches.map(function (t) { return '<li><span>' + e(t[0]) + '</span><a class="btn petit second" href="#' + t[1] + '"' + (t[2] ? ' data-fiche="' + t[2] + '"' : '') + (t[3] ? ' data-ouvrir-session="' + t[3] + '"' : '') + '>Ouvrir</a></li>'; }).join('') + '</ul>' : '<p>Tout est à jour.</p>') +
      '</div><div class="carte"><h2 style="font-size:1.2rem">Prochaines sessions</h2><table class="tableau"><tbody>' +
      proch.map(function (s) { var f = I.formation(s.formationId), n = I.inscrits(db, s.id).length; return '<tr><td style="white-space:nowrap">' + I.dateCourte(s.debut) + '</td><td>' + pastille(f) + e(nomCourt(f)) + '</td><td style="width:7rem">' + jauge(n, s.places) + '</td><td class="nb">' + n + '/' + s.places + '</td></tr>'; }).join('') +
      '</tbody></table><p style="margin:.8rem 0 0"><a href="#planning">Ouvrir la programmation</a></p></div></div>';
  };

  /* ---------- Programmation ---------- */
  VUES.planning = function () {
    var conflits = conflitsGlobaux();
    var an = +moisAffiche.slice(0, 4), mo = +moisAffiche.slice(5, 7) - 1;
    var premier = new Date(an, mo, 1, 12), decal = (premier.getDay() + 6) % 7;
    var debutGrille = I.ajouterJours(moisAffiche + '-01', -decal);
    var cases = '';
    ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].forEach(function (j) { cases += '<div class="jn">' + j + '</div>'; });
    var toutes = db.sessions.filter(function (s) { return s.statut !== 'annulee'; });
    if (brouillon) toutes = toutes.concat([brouillon]);
    for (var k = 0; k < 42; k++) {
      var d = I.ajouterJours(debutGrille, k), jw = k % 7, we = jw >= 5, fe = ferie(d);
      if (k >= 35 && d.slice(0, 7) !== moisAffiche) break;
      var barres = toutes.filter(function (s) { return s.jours.indexOf(d) > -1; }).map(function (s) {
        var f = I.formation(s.formationId), n = s === brouillon ? 0 : I.inscrits(db, s.id).length;
        return '<button type="button" class="barre-s' + (conflits[s.id] ? ' conflit' : '') + (s === brouillon ? ' brouillon' : '') + '" style="background:' + I.DOMAINES[f.domaine].couleur + '" data-ouvrir-session="' + s.id + '" title="' + e(f.titre + ' · ' + I.formateur(s.formateurId).nom + ' · ' + s.salle) + '">' + e(nomCourt(f)) + (s === brouillon ? ' (brouillon)' : ' ' + n + '/' + s.places) + '</button>';
      }).join('');
      cases += '<div class="case-j' + (d.slice(0, 7) !== moisAffiche ? ' hors' : '') + (we ? ' we' : '') + (fe ? ' ferie' : '') + (d === I.AUJOURDHUI ? ' auj' : '') + '"' + (!we && !fe ? ' data-jour="' + d + '" role="button" tabindex="-1" aria-label="Programmer le ' + I.dateLongue(d) + '"' : '') + '><span class="num">' + +d.slice(8) + '</span>' + (fe ? '<span class="ferie-nom">' + fe + '</span>' : '') + barres + '</div>';
    }
    var nomMois = I.MOIS[mo] + ' ' + an;
    var liste = db.sessions.filter(function (s) { return s.statut !== 'annulee'; }).sort(function (a, b) { return a.debut < b.debut ? -1 : 1; });
    // charge formateurs du mois
    var charge = {}; db.sessions.forEach(function (s) { if (s.statut === 'annulee') return; s.jours.forEach(function (j) { if (j.slice(0, 7) === moisAffiche) charge[s.formateurId] = (charge[s.formateurId] || 0) + 1; }); });
    return tete('Programmation des formations', 'Cliquez sur un jour pour programmer une session. Les conflits de formateur et de salle sont vérifiés en direct.', '<button class="btn petit" data-nouvelle>Programmer une session</button>') +
      '<div class="planning-grille"><div><div class="cal-barre"><button class="btn petit second" data-mois="-1" aria-label="Mois précédent">‹</button><h2>' + nomMois.replace(/^./, function (x) { return x.toUpperCase(); }) + '</h2><button class="btn petit second" data-mois="1" aria-label="Mois suivant">›</button><span class="discret" style="margin-left:auto">' + Object.keys(I.DOMAINES).map(function (k) { return '<span class="ligne-pastille" style="background:' + I.DOMAINES[k].couleur + ';width:1rem;height:1rem;font-size:.6rem;margin-right:.15rem">' + I.DOMAINES[k].ligne + '</span>'; }).join('') + '</span></div>' +
      '<div class="cal">' + cases + '</div>' +
      '<div class="carte" style="margin-top:1rem"><h2 style="font-size:1.15rem">Charge des formateurs en ' + I.MOIS[mo] + '</h2><table class="tableau"><tbody>' + I.FORMATEURS.map(function (f) { var n = charge[f.id] || 0; return '<tr><td>' + e(f.nom) + '</td><td style="width:50%">' + jauge(n, 18) + '</td><td class="nb">' + n + ' j</td></tr>'; }).join('') + '</tbody></table></div>' +
      '<div class="carte defile-x" style="margin-top:1rem"><h2 style="font-size:1.15rem">Toutes les sessions</h2><table class="tableau"><thead><tr><th>Début</th><th>Formation</th><th>Formateur</th><th>Salle</th><th>Remplissage</th><th></th></tr></thead><tbody>' +
      liste.map(function (s) { var f = I.formation(s.formationId), n = I.inscrits(db, s.id).length; return '<tr' + (conflits[s.id] ? ' class="ko"' : '') + '><td style="white-space:nowrap">' + I.dateCourte(s.debut) + ' ' + s.debut.slice(0, 4) + '</td><td>' + pastille(f) + e(nomCourt(f)) + (conflits[s.id] ? ' <span class="etiquette alerte">Conflit</span>' : '') + '</td><td>' + e(I.formateur(s.formateurId).nom) + '</td><td>' + e(s.salle) + '</td><td style="min-width:8rem">' + jauge(n, s.places) + ' <span class="discret">' + n + '/' + s.places + '</span></td><td><button class="btn petit second" data-ouvrir-session="' + s.id + '">Ouvrir</button></td></tr>'; }).join('') +
      '</tbody></table></div></div>' +
      '<div id="panneau">' + panneau() + '</div></div>';
  };

  function panneau() {
    if (brouillon) {
      var b = brouillon, f = I.formation(b.formationId);
      var ctrl = controlesSession(b, b.id);
      return '<div class="carte" style="position:sticky;top:1rem"><h2 style="font-size:1.2rem">Programmer une session</h2><form id="f-prog">' +
        '<div class="champ"><label for="p-form">Formation</label><select id="p-form" name="formationId">' + Object.keys(I.DOMAINES).map(function (d) { return '<optgroup label="' + e(I.DOMAINES[d].nom) + '">' + I.FORMATIONS.filter(function (x) { return x.domaine === d; }).map(function (x) { return '<option value="' + x.id + '"' + (x.id === b.formationId ? ' selected' : '') + '>' + e(x.titre) + '</option>'; }).join('') + '</optgroup>'; }).join('') + '</select></div>' +
        '<div class="deux-champs"><div class="champ"><label for="p-debut">Premier jour</label><input type="date" id="p-debut" name="debut" value="' + b.debut + '"></div><div class="champ"><label for="p-nb">Nombre de jours</label><input type="text" inputmode="numeric" id="p-nb" name="nb" value="' + b.jours.length + '"></div></div>' +
        '<div class="champ"><label for="p-rythme">Rythme</label><select id="p-rythme" name="rythme"><option value="suite"' + (b.rythme !== 'hebdo' ? ' selected' : '') + '>Jours ouvrés à la suite</option><option value="hebdo"' + (b.rythme === 'hebdo' ? ' selected' : '') + '>Un jour par semaine</option></select></div>' +
        '<div class="champ"><label for="p-formateur">Formateur</label><select id="p-formateur" name="formateurId">' + I.FORMATEURS.map(function (x) { var comp = x.domaines.indexOf(f.domaine) > -1; return '<option value="' + x.id + '"' + (x.id === b.formateurId ? ' selected' : '') + '>' + e(x.nom) + (comp ? '' : ' (hors domaine)') + '</option>'; }).join('') + '</select></div>' +
        '<div class="deux-champs"><div class="champ"><label for="p-salle">Salle</label><select id="p-salle" name="salle">' + I.SALLES.map(function (x) { return '<option' + (x === b.salle ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></div><div class="champ"><label for="p-places">Places</label><input type="text" inputmode="numeric" id="p-places" name="places" value="' + b.places + '"></div></div>' +
        '<div class="champ"><label for="p-cadre">Financement visé</label><select id="p-cadre" name="cadre">' + ['Plan de compétences', 'POEI', 'Individualisé', 'Mixte', 'CPF (VAE)'].map(function (x) { return '<option' + (x === b.cadre ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></div>' +
        '<p style="margin:.2rem 0 .4rem;font-weight:700;font-size:.95rem">' + b.jours.length + ' jour' + (b.jours.length > 1 ? 's' : '') + ', ' + I.periode(b) + '</p>' +
        ctrl.map(function (c) { return '<p class="controle ' + (c.ko ? 'ko' : c.ok ? 'ok' : 'info') + '">' + e(c.txt) + '</p>'; }).join('') +
        '<div class="actions" style="margin-top:.8rem"><button class="btn" type="submit"' + (ctrl.some(function (c) { return c.ko; }) ? ' data-force="1"' : '') + '>' + (ctrl.some(function (c) { return c.ko; }) ? 'Programmer malgré le conflit' : 'Programmer et publier sur le site') + '</button><button class="btn second" type="button" data-annuler-brouillon>Annuler</button></div></form></div>';
    }
    if (selection) {
      var s = session(selection); if (!s) return '';
      var fo = I.formation(s.formationId), ins = I.inscrits(db, s.id);
      var ctrl2 = controlesSession(s, s.id).filter(function (c) { return !c.ok; });
      return '<div class="carte" style="position:sticky;top:1rem;border-top:6px solid ' + I.DOMAINES[fo.domaine].couleur + '"><h2 style="font-size:1.2rem">' + e(fo.titre) + '</h2>' +
        '<p style="font-size:.95rem">' + I.periode(s) + ' (' + s.jours.length + ' j)<br>' + e(s.horaires) + '<br>' + e(I.formateur(s.formateurId).nom) + ', ' + e(s.salle) + '<br>Financement : ' + e(s.cadre) + '</p>' +
        ctrl2.map(function (c) { return '<p class="controle ' + (c.ko ? 'ko' : 'info') + '">' + e(c.txt) + '</p>'; }).join('') +
        '<h3 style="font-size:1rem;margin-top:1rem">Inscrits : ' + ins.length + ' / ' + s.places + '</h3>' +
        (ins.length ? '<ul style="padding-left:1.1rem;font-size:.95rem">' + ins.map(function (st) { return '<li><a href="#stagiaires" data-fiche="' + st.id + '">' + e(st.prenom + ' ' + st.nom) + '</a> ' + (st.documents.convocation === 'a_faire' ? '<span class="etiquette attente">sans convocation</span>' : '') + '</li>'; }).join('') + '</ul>' : '<p class="discret">Personne pour l\'instant. La session est visible sur le site.</p>') +
        '<div class="actions" style="flex-direction:column;align-items:stretch;margin-top:.8rem">' +
          '<button class="btn petit" data-convoquer="' + s.id + '"' + (ins.some(function (x) { return x.documents.convocation === 'a_faire'; }) ? '' : ' disabled') + '>Envoyer les convocations</button>' +
          '<button class="btn petit second" data-emarg="' + s.id + '">Feuille d\'émargement</button>' +
          '<button class="btn petit second" data-dupliquer="' + s.id + '">Reprogrammer à une autre date</button>' +
          '<button class="btn petit second" data-annuler-session="' + s.id + '"' + (ins.length ? ' disabled title="Des stagiaires sont inscrits"' : '') + '>Annuler la session</button>' +
          '<button class="btn lien" data-fermer-panneau>Fermer</button></div></div>';
    }
    return '<div class="carte"><h2 style="font-size:1.15rem">Comment ça marche</h2><ol style="padding-left:1.1rem;font-size:.96rem"><li>Cliquez sur un jour du calendrier, ou sur « Programmer une session ».</li><li>Choisissez la formation : la durée, les formateurs du domaine et les jours ouvrés sont proposés tout seuls. Les jours fériés sont sautés.</li><li>Les conflits (formateur ou salle déjà pris) s\'affichent avant d\'enregistrer.</li><li>La session apparaît tout de suite sur le site, avec les places restantes.</li></ol></div>';
  }

  function nouveauBrouillon(jour, fid) {
    var f = I.formation(fid || 'conflits');
    var fm = I.FORMATEURS.filter(function (x) { return x.domaines.indexOf(f.domaine) > -1; })[0];
    var debut = jour || I.ajouterJours(I.AUJOURDHUI, 21);
    brouillon = { id: 'brouillon', formationId: f.id, debut: debut, jours: [], formateurId: fm.id, salle: 'Salle Paradis 2', places: 10, cadre: 'Plan de compétences', horaires: '9h00-12h30 / 13h30-17h00', statut: 'ouverte', rythme: 'suite' };
    recalcBrouillon(f.jours);
    selection = null;
  }
  function recalcBrouillon(nb) {
    var b = brouillon; nb = Math.max(1, Math.min(30, parseInt(nb, 10) || 1));
    if (b.rythme === 'hebdo') { b.jours = []; var d = b.debut, g = 0; while (b.jours.length < nb && g++ < 60) { if (!ferie(d)) b.jours.push(d); d = I.ajouterJours(d, 7); } }
    else b.jours = joursFormation(b.debut, nb);
    if (!b.jours.length) b.jours = [b.debut];
    b.debut = b.jours[0]; b.fin = b.jours[b.jours.length - 1];
  }

  /* ---------- Inscriptions ---------- */
  VUES.inscriptions = function () {
    var a = db.demandes.filter(function (d) { return d.statut === 'a_traiter'; });
    var faites = db.demandes.filter(function (d) { return d.statut !== 'a_traiter'; });
    return tete('Demandes d\'inscription', 'Elles arrivent du formulaire du site. Rien n\'est envoyé au stagiaire sans votre validation.') +
      (a.length ? a.map(function (d) {
        var f = I.formation(d.formationId), s = session(d.sessionId);
        var autres = db.sessions.filter(function (x) { return x.formationId === d.formationId && x.statut !== 'annulee' && x.debut >= I.AUJOURDHUI; });
        var ctrl = [];
        if (d.profil === 'salarie' && !d.siret) ctrl.push('SIRET de l\'employeur manquant (demandé pour la convention)');
        if (/identifier|étudier/i.test(d.financeur)) ctrl.push('Financeur à confirmer pendant l\'entretien');
        if (s && I.inscrits(db, s.id).length >= s.places) ctrl.push('Session complète : proposer une autre date');
        return '<div class="carte" style="border-left:6px solid ' + I.DOMAINES[f.domaine].couleur + '"><div style="display:flex;justify-content:space-between;gap:1rem;flex-wrap:wrap"><div><h2 style="font-size:1.2rem;margin-bottom:.2rem">' + e(d.prenom + ' ' + d.nom) + '</h2><p class="discret" style="margin:0">Reçue le ' + I.dateCourte(d.date) + ' · ' + e(d.email) + ' · ' + e(d.tel) + '</p></div><span class="etiquette attente">À traiter</span></div>' +
          '<div class="grille-2" style="margin-top:.8rem"><dl class="infos-cles" style="font-size:.95rem;margin:0"><dt>Formation</dt><dd>' + e(f.titre) + '</dd><dt>Date voulue</dt><dd>' + (s ? I.periode(s) : 'Aucune') + '</dd><dt>Situation</dt><dd>' + e(I.PROFILS[d.profil].nom) + (d.entreprise ? ', ' + e(d.entreprise) : '') + '</dd><dt>Financement</dt><dd>' + e(d.financeur) + '</dd></dl>' +
          '<div><p style="font-size:.95rem;margin:0 0 .4rem"><strong>Attentes :</strong> ' + e(d.besoins || 'non renseignées') + '</p>' + (d.handicap ? '<p class="controle info">Aménagement demandé : ' + e(d.handicap) + '</p>' : '') + ctrl.map(function (c) { return '<p class="controle ko">' + e(c) + '</p>'; }).join('') + '</div></div>' +
          '<div class="actions" style="margin-top:.6rem;align-items:end"><div class="champ" style="margin:0"><label for="ses-' + d.id + '">Inscrire sur la session</label><select id="ses-' + d.id + '">' + autres.map(function (x) { var n = I.inscrits(db, x.id).length; return '<option value="' + x.id + '"' + (x.id === d.sessionId ? ' selected' : '') + '>' + I.periode(x) + ' (' + n + '/' + x.places + ')</option>'; }).join('') + '<option value="">Parcours individuel, date à fixer</option></select></div>' +
          '<button class="btn petit" data-valider-dem="' + d.id + '">Entretien fait, inscrire</button><button class="btn petit second" data-refuser-dem="' + d.id + '">Classer sans suite</button></div></div>';
      }).join('') : '<div class="carte"><p class="vide">Aucune demande en attente. Les prochaines arriveront du site.</p><a class="btn petit second" href="' + R + 'inscription.html" target="_blank">Tester le formulaire du site</a></div>') +
      (faites.length ? '<div class="carte"><h2 style="font-size:1.1rem">Traitées</h2><table class="tableau"><tbody>' + faites.map(function (d) { return '<tr><td>' + e(d.prenom + ' ' + d.nom) + '</td><td>' + e(nomCourt(I.formation(d.formationId))) + '</td><td>' + (d.statut === 'inscrit' ? '<span class="etiquette ok">Inscrit</span>' : '<span class="etiquette neutre">Sans suite</span>') + '</td></tr>'; }).join('') + '</tbody></table></div>' : '');
  };

  /* ---------- Stagiaires ---------- */
  VUES.stagiaires = function () {
    if (ficheOuverte && stagiaire(ficheOuverte)) return fiche(stagiaire(ficheOuverte));
    var liste = db.stagiaires.slice().sort(function (a, b) { return (a.nom > b.nom) ? 1 : -1; });
    return tete('Stagiaires et dossiers', liste.length + ' stagiaires. Ouvrez une fiche pour générer le dossier complet.') +
      '<div class="carte defile-x"><table class="tableau"><thead><tr><th>Stagiaire</th><th>Formation</th><th>Financeur</th><th>Avancement</th><th>Documents</th><th></th></tr></thead><tbody>' +
      liste.map(function (st) {
        var s = session(st.sessionId), f = I.formation(s ? s.formationId : st.formationId);
        var fait = I.ETAPES.filter(function (x) { return st.avancement[x.id]; }).length;
        var docsPrets = I.DOCUMENTS.filter(function (d) { return st.documents[d.id] !== 'a_faire'; }).length;
        var attente = I.DOCUMENTS.filter(function (d) { return st.documents[d.id] === 'a_signer'; }).length;
        var msg = st.messages.length && st.messages[st.messages.length - 1].de === 'moi';
        return '<tr><td><strong>' + e(st.prenom + ' ' + st.nom) + '</strong>' + (msg ? ' <span class="etiquette attente">message</span>' : '') + (st.handicap ? ' <span class="etiquette neutre" title="' + e(st.handicap) + '">aménagement</span>' : '') + '</td><td>' + pastille(f) + e(nomCourt(f)) + (s ? '<br><span class="discret">' + I.dateCourte(s.debut) + '</span>' : '<br><span class="discret">date à fixer</span>') + '</td><td>' + e(st.financeur || '') + '</td><td style="min-width:7rem">' + jauge(fait, I.ETAPES.length) + '<span class="discret">' + I.ETAPES[Math.min(fait, I.ETAPES.length - 1)].nom + '</span></td><td>' + docsPrets + '/11' + (attente ? ' <span class="etiquette attente">' + attente + ' à signer</span>' : '') + '</td><td><button class="btn petit second" data-fiche="' + st.id + '">Ouvrir</button></td></tr>';
      }).join('') + '</tbody></table></div>';
  };

  function controlesDossier(st) {
    var r = [];
    if (!st.sessionId) r.push('Pas encore inscrit sur une session');
    if (st.profil === 'salarie' && !st.entreprise) r.push('Employeur manquant');
    if (/identifier|étudier/i.test(st.financeur || '')) r.push('Financeur à confirmer : ' + st.financeur);
    if (!st.niveau && !(st.evaluations && st.evaluations.positionnement)) r.push('Positionnement pas encore fait');
    if (!/@/.test(st.email)) r.push('E-mail invalide');
    return r;
  }

  function fiche(st) {
    var s = session(st.sessionId), f = I.formation(s ? s.formationId : st.formationId), dom = I.DOMAINES[f.domaine];
    var ctrl = controlesDossier(st);
    var ici = I.ETAPES.findIndex(function (x) { return !st.avancement[x.id]; });
    return '<p><button class="btn lien" data-liste>‹ Tous les stagiaires</button></p>' +
      tete(e(st.prenom + ' ' + st.nom), e(f.titre) + (s ? ', ' + I.periode(s) : ', date à fixer')) +
      '<div class="carte" style="--c:' + dom.couleur + '"><h2 style="font-size:1.1rem">Avancement</h2><ol class="ligne-prog">' + I.ETAPES.map(function (x, i) { return '<li class="' + (st.avancement[x.id] ? 'fait' : '') + (i === ici ? ' ici' : '') + '">' + x.nom + '</li>'; }).join('') + '</ol>' +
      (ici > -1 ? '<button class="btn petit second" data-etape="' + st.id + '">Marquer « ' + I.ETAPES[ici].nom.toLowerCase() + ' » comme fait</button>' : '') + '</div>' +
      '<div class="grille-2" style="margin-top:1rem"><div class="carte"><h2 style="font-size:1.1rem">Fiche</h2><dl class="infos-cles" style="font-size:.95rem"><dt>Situation</dt><dd>' + e((I.PROFILS[st.profil] || {}).nom || '') + '</dd><dt>Entreprise</dt><dd>' + e(st.entreprise || st.recruteur || '-') + '</dd><dt>Financeur</dt><dd>' + e(st.financeur || '') + '</dd><dt>Contact</dt><dd>' + e(st.email) + '<br>' + e(st.tel) + '</dd><dt>Aménagement</dt><dd>' + e(st.handicap || 'aucun') + '</dd><dt>Positionnement</dt><dd>' + (st.evaluations && st.evaluations.positionnement ? st.evaluations.positionnement.score + ' / ' + st.evaluations.positionnement.total : 'pas fait') + '</dd><dt>Satisfaction</dt><dd>' + (st.evaluations && st.evaluations.satisfaction ? st.evaluations.satisfaction.moyenne + ' / 5' : 'pas rendue') + '</dd></dl>' +
      '<h3 style="font-size:1rem">Contrôles avant envoi</h3>' + (ctrl.length ? ctrl.map(function (c) { return '<p class="controle ko">' + e(c) + '</p>'; }).join('') : '<p class="controle ok">Aucun champ manquant.</p>') + '</div>' +
      '<div class="carte"><h2 style="font-size:1.1rem">Messages</h2><div class="fil-msg" style="max-height:14rem">' + (st.messages.length ? st.messages.map(function (m) { return '<div class="msg' + (m.de !== 'moi' ? ' moi' : '') + '">' + e(m.txt) + '<small>' + (m.de === 'moi' ? e(st.prenom) : 'Vous') + ', ' + m.t.replace('T', ' à ') + '</small></div>'; }).join('') : '<p class="discret">Aucun message.</p>') + '</div><form class="formulaire-ligne" data-repondre="' + st.id + '" style="margin-top:.8rem"><label class="sr" for="rep-' + st.id + '">Réponse</label><input id="rep-' + st.id + '" placeholder="Répondre"><button class="btn petit">Envoyer</button></form></div></div>' +
      '<div class="carte" style="margin-top:1rem"><div style="display:flex;justify-content:space-between;align-items:center;gap:1rem;flex-wrap:wrap"><h2 style="font-size:1.1rem;margin:0">Dossier de formation (11 documents)</h2><button class="btn petit" data-generer="' + st.id + '">Générer le dossier complet</button></div>' +
      '<p class="discret" style="margin:.4rem 0 .8rem">Chaque document est rempli à partir de votre modèle Word et de la fiche. Rien ne part sans votre relecture.</p><div class="defile-x"><table class="tableau"><thead><tr><th>Document</th><th>Preuve Qualiopi</th><th>État</th><th></th></tr></thead><tbody>' +
      I.DOCUMENTS.map(function (d) {
        var et = st.documents[d.id];
        var lab = { pret: '<span class="etiquette ok">Prêt</span>', a_signer: '<span class="etiquette attente">Envoyé, à signer</span>', signe: '<span class="etiquette ok">Signé</span>', a_faire: '<span class="etiquette neutre">À générer</span>' }[et];
        return '<tr><td>' + d.nom + '</td><td>Indicateur ' + d.qualiopi + '</td><td>' + lab + '</td><td style="text-align:right">' + (et !== 'a_faire' ? '<button class="btn petit second" data-voir-doc="' + st.id + ':' + d.id + '">Aperçu</button>' : '') + '</td></tr>';
      }).join('') + '</tbody></table></div></div>';
  }

  /* ---------- Qualiopi ---------- */
  VUES.qualiopi = function () {
    var st = db.stagiaires, n = st.length;
    function cpt(fn) { return st.filter(fn).length; }
    var recueils = cpt(function (s) { return s.documents.recueil !== 'a_faire'; });
    var pos = cpt(function (s) { return s.evaluations && s.evaluations.positionnement || s.avancement.positionnement; });
    var conv = cpt(function (s) { return s.documents.convocation !== 'a_faire'; });
    var emarg = cpt(function (s) { return Object.keys(s.emargements || {}).length; });
    var sat = cpt(function (s) { return s.evaluations && s.evaluations.satisfaction; });
    var amen = cpt(function (s) { return s.handicap; });
    var CRIT = [
      ['1. Information du public', [[1, 'Informations sur les prestations, délais d\'accès, résultats', 'Site : catalogue, programmes, accessibilité, prochaines sessions publiés', 1, 1], [2, 'Indicateurs de résultats', 'À publier : taux de satisfaction et de réussite', sat ? 1 : 0, 1]]],
      ['2. Objectifs et adaptation', [[4, 'Analyse du besoin', 'Recueils des besoins dans les dossiers', recueils, n], [5, 'Objectifs opérationnels et évaluables', 'Chaque programme liste ses objectifs', 1, 1], [8, 'Positionnement à l\'entrée', 'Tests de positionnement rendus', pos, n]]],
      ['3. Accueil, suivi, évaluation', [[9, 'Conditions de déroulement communiquées', 'Convocations envoyées', conv, n], [10, 'Adaptation de la prestation', 'Contenu ajusté après positionnement', pos, n], [11, 'Évaluation de l\'atteinte des objectifs', 'Attestations avec résultats', cpt(function (s) { return s.documents.attestation !== 'a_faire'; }), n], [12, 'Engagement des bénéficiaires, prévention des abandons', 'Émargements signés en ligne', emarg, n]]],
      ['4. Moyens pédagogiques', [[17, 'Moyens humains et techniques', 'Salles et plateau technique enregistrés au planning', 1, 1]]],
      ['5. Compétences des intervenants', [[21, 'Compétences des formateurs', 'Domaines de chaque formateur contrôlés à la programmation', 1, 1]]],
      ['6. Environnement professionnel', [[26, 'Handicap : référent et partenaires', 'Référente nommée, demandes d\'aménagement suivies (' + amen + ')', 1, 1], [27, 'Sous-traitance', 'Contrat de sous-traitance écrit (formation cyber NODEA)', 0, 1]]],
      ['7. Appréciations et réclamations', [[30, 'Recueil des appréciations', 'Questionnaires de satisfaction rendus', sat, n], [31, 'Traitement des réclamations', 'Messages et réclamations tracés au journal', 1, 1], [32, 'Amélioration continue', 'Journal des actions horodaté', db.journal.length ? 1 : 0, 1]]]
    ];
    var total = 0, ok = 0;
    CRIT.forEach(function (c) { c[1].forEach(function (i) { total++; if (i[3] >= i[4]) ok++; }); });
    return tete('Preuves Qualiopi', 'Les preuves se rangent toutes seules à chaque action. Vue des indicateurs qui concernent la gestion des dossiers (le référentiel en compte 32).', '<button class="btn petit" data-classeur>Préparer le classeur d\'audit</button>') +
      '<div class="carte" style="margin-bottom:1rem"><p style="margin:0 0 .4rem"><strong>' + ok + ' indicateurs sur ' + total + '</strong> ont toutes leurs preuves pour les ' + n + ' stagiaires de la démo.</p>' + jauge(ok, total) + '</div>' +
      CRIT.map(function (c) {
        return '<div class="carte critere"><h3>' + c[0] + '</h3>' + c[1].map(function (i) { var plein = i[3] >= i[4]; return '<div class="indic"><b>' + i[0] + '</b><div><strong style="font-size:.95rem">' + i[1] + '</strong><br><span class="discret">' + e(i[2]) + '</span></div><div style="text-align:right">' + (i[4] > 1 ? '<span class="discret">' + i[3] + '/' + i[4] + '</span> ' : '') + (plein ? '<span class="etiquette ok">Preuve rangée</span>' : '<span class="etiquette attente">À compléter</span>') + '</div></div>'; }).join('') + '</div>';
      }).join('');
  };

  /* ---------- Facturation ---------- */
  var mailFacture = null;
  VUES.facturation = function () {
    var dernier = db.factures.map(function (f) { return +f.id.split('-')[2]; }).sort(function (a, b) { return b - a; })[0] || 0;
    var h = tete('Facturation', 'Les tableaux reçus par mail sont lus, les totaux recalculés, les écarts signalés. Vous validez chaque facture.', '<button class="btn petit" data-mail>Simuler un mail reçu</button>');
    if (mailFacture) {
      var m = mailFacture, f = I.formation('tracabilite-etiquetage'), pu = DOCS.prix(f);
      var lignes = m.lignes.map(function (l) { return { txt: l[0], q: l[1], pu: l[2], tot: l[1] * l[2] }; });
      var total = lignes.reduce(function (a, l) { return a + l.tot; }, 0);
      h += '<div class="grille-2"><div class="mail"><div class="mail-tete"><strong>De :</strong> compta@boucherie-du-panier.fr<br><strong>Objet :</strong> Formation traçabilité, 3 salariés<br><strong>Pièce jointe :</strong> inscrits-tracabilite.xlsx</div><div class="mail-corps"><p>Bonjour Madame Kadaoui,<br>Voici le tableau des salariés pour la session du 4 février. Pouvez-vous nous envoyer la facture ? Le total devrait faire 760 €.<br>Cordialement, Mme Ould</p>' +
        '<table class="tableau"><thead><tr><th>Salarié</th><th>Formation</th><th class="nb">Heures</th></tr></thead><tbody><tr><td>Ould Fatima</td><td>Traçabilité</td><td class="nb">7</td></tr><tr><td>Bensaïd Omar</td><td>Traçabilité</td><td class="nb">7</td></tr><tr><td>Marin Léa</td><td>Tracabilité</td><td class="nb">7</td></tr></tbody></table></div></div>' +
        '<div class="carte"><h2 style="font-size:1.15rem">Facture préparée : F-2026-' + String(dernier + 1).padStart(4, '0') + '</h2><p class="discret">Client reconnu : Boucherie du Panier (fiche existante). Numéro suivant la dernière facture, sans trou.</p>' +
        '<table class="tableau"><thead><tr><th>Désignation</th><th class="nb">Qté</th><th class="nb">P.U.</th><th class="nb">Total</th></tr></thead><tbody>' + lignes.map(function (l) { return '<tr><td>' + e(l.txt) + '</td><td class="nb">' + l.q + '</td><td class="nb">' + I.euros(l.pu) + '</td><td class="nb">' + I.euros(l.tot) + '</td></tr>'; }).join('') + '<tr><th colspan="3">Total net (TVA non applicable, art. 261-4-4° a du CGI)</th><th class="nb">' + I.euros(total) + '</th></tr></tbody></table>' +
        '<p class="controle ko">Écart signalé : le client annonce 760,00 €, le calcul donne ' + I.euros(total) + ' (3 × 7 h × 35 €, tarif d\'exemple). Rien n\'a été corrigé : à vérifier avec lui.</p>' +
        '<p class="controle info">« Tracabilité » sans cédille reconnu comme la même formation.</p>' +
        '<p class="controle ok">SIREN du client vérifié. Format Factur-X prêt pour votre plateforme agréée.</p>' +
        '<div class="actions"><button class="btn petit" data-valider-facture="' + total + '">Valider la facture</button><button class="btn petit second" data-fermer-mail>Écarter</button></div></div></div>';
    }
    h += '<div class="carte defile-x" style="margin-top:1rem"><h2 style="font-size:1.15rem">Factures</h2><table class="tableau"><thead><tr><th>N°</th><th>Client</th><th>Objet</th><th class="nb">Montant TTC</th><th>Échéance</th><th>État</th><th></th></tr></thead><tbody>' +
      db.factures.slice().reverse().map(function (f) {
        var lab = { envoyee: '<span class="etiquette neutre">Envoyée</span>', en_retard: '<span class="etiquette alerte">En retard</span>', payee: '<span class="etiquette ok">Payée</span>', relancee: '<span class="etiquette attente">Relancée</span>' }[f.statut];
        return '<tr><td>' + f.id + '</td><td>' + e(f.client) + '</td><td>' + e(f.objet) + '</td><td class="nb">' + I.euros(f.ht + f.tva) + '</td><td>' + I.dateCourte(f.echeance) + '</td><td>' + lab + '</td><td>' + (f.statut === 'en_retard' ? '<button class="btn petit second" data-relance="' + f.id + '">Préparer la relance</button>' : '') + (f.statut === 'envoyee' || f.statut === 'relancee' ? '<button class="btn petit second" data-payee="' + f.id + '">Marquer payée</button>' : '') + '</td></tr>';
      }).join('') + '</tbody></table><p class="discret" style="margin-top:.8rem">Formations : exonérées de TVA. Prestations de paie : TVA 20 %. Facture électronique obligatoire en émission pour les PME au 1er septembre 2027.</p></div>';
    return h;
  };

  /* ---------- Paie ---------- */
  VUES.paie = function () {
    var p = db.paie, an = anomaliesPaie(), restantes = an.filter(function (a) { return !a.reglee; });
    var lignesKo = {}; restantes.forEach(function (a) { lignesKo[a.i] = true; });
    return tete('Variables de paie', e(p.employeur) + ', ' + p.mois + '. L\'outil contrôle et prépare l\'import. Sage calcule les bulletins, vous validez.') +
      '<div class="grille-2"><div class="carte defile-x"><h2 style="font-size:1.1rem">Tableau reçu par mail</h2><table class="tableau"><thead><tr><th>Matricule</th><th>Salarié</th><th class="nb">Heures</th><th class="nb">H. sup</th><th class="nb">Abs. (j)</th><th class="nb">Prime</th></tr></thead><tbody>' +
      p.lignes.map(function (l, i) { if (l.ignoree) return ''; return '<tr' + (lignesKo[i] ? ' class="ko"' : '') + '><td>' + l.matricule + '</td><td>' + e(l.salarie) + '</td><td class="nb">' + l.heures + '</td><td class="nb">' + l.hsup + '</td><td class="nb">' + l.absence + '</td><td class="nb">' + (l.prime ? I.euros(l.prime) : '') + '</td></tr>'; }).join('') + '</tbody></table></div>' +
      '<div class="carte"><h2 style="font-size:1.1rem">Contrôles</h2>' + (an.length ? an.map(function (a) {
        if (a.reglee) return '<p class="controle ok">' + e(a.txt) + ' : vérifié</p>';
        var act = a.type === 'doublon' ? '<button class="btn petit second" data-paie="ignorer:' + a.i + '">Supprimer la ligne en double</button>' : '<button class="btn petit second" data-paie="' + a.type + ':' + a.i + '">' + ({ inconnu: 'C\'est une entrée, l\'ajouter', hsup: 'Confirmé par l\'employeur', justif: 'Justificatif reçu' })[a.type] + '</button>';
        return '<div class="controle ko">' + e(a.txt) + '<div style="margin-top:.4rem">' + act + '</div></div>';
      }).join('') : '<p class="controle ok">Aucune anomalie.</p>') +
      '<div class="actions"><button class="btn" data-envoi-sage' + (restantes.length ? ' disabled' : '') + '>Envoyer à Sage en brouillon</button><button class="btn second" data-export-sage' + (restantes.length ? ' disabled' : '') + '>Télécharger le fichier</button></div>' +
      (restantes.length ? '<p class="discret" style="margin-top:.6rem">Réglez les ' + restantes.length + ' anomalie' + (restantes.length > 1 ? 's' : '') + ' d\'abord : rien ne part vers Sage tant qu\'une anomalie reste ouverte.</p>' : '<p class="discret" style="margin-top:.6rem">Les variables partent par l\'API Sage dans un lot en brouillon. Vous le relisez et le validez dans Sage, qui calcule les bulletins.</p>') +
      '<p class="discret">Le numéro de sécurité sociale n\'est jamais lu par l\'assistant.</p></div></div>';
  };

  /* ---------- Assistant ---------- */
  var chat = [{ r: 'Bonjour Sihem. Je lis la base (stagiaires, sessions, factures) et je réponds. Je ne modifie rien sans votre accord.' }];
  function repondre(q) {
    var t = q.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    var st = db.stagiaires.filter(function (s) { return t.indexOf(s.nom.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')) > -1 || t.indexOf(s.prenom.toLowerCase()) > -1; })[0];
    if (st && /dossier|ou en est|avancement|manque/.test(t)) {
      var ici = I.ETAPES.findIndex(function (x) { return !st.avancement[x.id]; });
      var man = I.DOCUMENTS.filter(function (d) { return st.documents[d.id] === 'a_faire' || st.documents[d.id] === 'a_signer'; });
      return 'Dossier de <strong>' + e(st.prenom + ' ' + st.nom) + '</strong> : étape en cours, ' + (ici > -1 ? I.ETAPES[ici].nom.toLowerCase() : 'terminé') + '.' + (man.length ? '<ul>' + man.map(function (d) { return '<li>' + d.nom + (st.documents[d.id] === 'a_signer' ? ' (envoyé, pas encore signé)' : ' (à générer)') + '</li>'; }).join('') + '</ul>' : ' Aucun document manquant.') + '<button class="btn petit second" data-fiche="' + st.id + '" style="margin-top:.5rem">Ouvrir la fiche</button>';
    }
    var moisN = I.MOIS.map(function (m) { return m.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }).findIndex(function (m) { return t.indexOf(m) > -1; });
    if (moisN > -1 && /piece|manque|session|qui/.test(t)) {
      var ss = db.sessions.filter(function (s) { return +s.debut.slice(5, 7) - 1 === moisN && s.statut !== 'annulee'; });
      if (!ss.length) return 'Aucune session programmée en ' + I.MOIS[moisN] + '.';
      return 'Sessions de ' + I.MOIS[moisN] + ' :<ul>' + ss.map(function (s) {
        var ins = I.inscrits(db, s.id), pb = [];
        ins.forEach(function (x) { I.DOCUMENTS.forEach(function (d) { if (['convention', 'convocation', 'positionnement'].indexOf(d.id) > -1 && (x.documents[d.id] === 'a_faire' || x.documents[d.id] === 'a_signer')) pb.push(x.prenom + ' ' + x.nom + ' : ' + d.nom.toLowerCase()); }); });
        return '<li><strong>' + e(I.formation(s.formationId).titre) + '</strong>, ' + I.dateCourte(s.debut) + ', ' + ins.length + '/' + s.places + ' inscrits' + (pb.length ? '. Manque : ' + e(pb.join(' ; ')) : '. Rien ne manque.') + '</li>';
      }).join('') + '</ul>';
    }
    if (/factur|retard|impaye|relanc/.test(t)) {
      var r = db.factures.filter(function (f) { return f.statut === 'en_retard'; });
      return r.length ? 'Facture' + (r.length > 1 ? 's' : '') + ' en retard :<ul>' + r.map(function (f) { return '<li>' + f.id + ', ' + e(f.client) + ', ' + I.euros(f.ht + f.tva) + ', échue le ' + I.dateCourte(f.echeance) + '</li>'; }).join('') + '</ul>Je peux préparer la relance depuis l\'onglet Facturation.' : 'Aucune facture en retard.';
    }
    if (/place|complet|rempli/.test(t)) {
      var l = db.sessions.filter(function (s) { return s.statut !== 'annulee' && s.debut >= I.AUJOURDHUI; }).sort(function (a, b) { return a.debut < b.debut ? -1 : 1; }).slice(0, 6);
      return 'Places restantes :<ul>' + l.map(function (s) { return '<li>' + e(nomCourt(I.formation(s.formationId))) + ', ' + I.dateCourte(s.debut) + ' : ' + (s.places - I.inscrits(db, s.id).length) + '</li>'; }).join('') + '</ul>';
    }
    if (/paie|sage|variable/.test(t)) { var a = anomaliesPaie().filter(function (x) { return !x.reglee; }); return a.length ? a.length + ' anomalie(s) dans la paie de ' + e(db.paie.employeur) + ' :<ul>' + a.map(function (x) { return '<li>' + e(x.txt) + '</li>'; }).join('') + '</ul>' : 'Les variables de paie sont contrôlées, le fichier Sage peut être préparé.'; }
    if (/linkedin|post/.test(t)) return 'Brouillon de post (sans nom de stagiaire) :<br><em>« Fin de session aujourd\'hui pour la formation Sécurité alimentaire. Huit professionnels de la boucherie marseillaise ont travaillé deux jours sur la chaîne du froid et le plan de maîtrise sanitaire. Prochaine session le 4 février sur la traçabilité. »</em><br>À relire avant publication.';
    return 'Je n\'ai pas compris. Essayez par exemple : « Où en est le dossier de Ferrer ? », « Quelles pièces manquent pour les sessions de janvier ? », « Quelles factures sont en retard ? »';
  }
  VUES.assistant = function () {
    return tete('Assistant', 'Posez une question en français, à l\'écrit ou à la voix. L\'assistant tourne sur le serveur dédié d\'INESA, loué à son nom.') +
      '<div class="carte"><div class="chat" id="chat" aria-live="polite">' + chat.map(function (m) { return m.q ? '<div class="q">' + e(m.q) + '</div>' : '<div class="r">' + m.r + '</div>'; }).join('') + '</div>' +
      '<div class="suggestions">' + ['Où en est le dossier de Ferrer ?', 'Quelles pièces manquent pour les sessions de janvier ?', 'Quelles factures sont en retard ?', 'Combien de places restent ?', 'Anomalies de paie ?', 'Brouillon de post LinkedIn'].map(function (s) { return '<button type="button" data-question="' + e(s) + '">' + e(s) + '</button>'; }).join('') + '</div>' +
      '<form id="f-chat" class="formulaire-ligne"><label for="chat-q" class="sr">Question</label><input id="chat-q" autocomplete="off" placeholder="Votre question"><button class="btn">Demander</button></form>' +
      '<p class="discret" style="margin:.8rem 0 0">Démo : les réponses sont calculées à partir de la base. Version réelle : notre modèle perso, sur le serveur en ligne d\'INESA, relié à son PC par l\'extension.</p></div>';
  };


  /* ---------- Assistant WhatsApp ---------- */
  var wa = [{ de: 'bot', txt: 'Bonjour Sihem. Écrivez-moi ici comme à un collègue. Je peux préparer une convocation, une feuille d\'émargement, une facture ou une attestation : le PC du bureau la fabrique et je vous l\'envoie ici. Je réponds aussi aux questions sur les dossiers.', t: heure() }];
  var waRelais = null, waPosteVu = false, waAttente = {}, waEtat = '';
  function heure() { return new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); }
  function codePoste() { return localStorage.getItem('inesa-gestion-poste') || localStorage.getItem('inesa-poste-code') || ''; }
  function waConnecter() {
    var c = codePoste(); if (!c || !window.INESA_RELAIS) return;
    if (waRelais) waRelais.fermer();
    waPosteVu = false;
    waRelais = INESA_RELAIS.ouvrir(c, 'whatsapp-' + Math.random().toString(36).slice(2, 7), function (m) {
      if (m.type === 'present') { waPosteVu = true; majWaEtat(); }
      if (m.type === 'fait' || m.type === 'erreur') {
        waPosteVu = true; var a = waAttente[m.ref]; if (!a) return; clearTimeout(a.minuteur); delete waAttente[m.ref];
        if (m.type === 'fait') waAjouter({ de: 'bot', doc: { fichier: m.fichier, pages: m.pages, ou: 'PC du bureau', req: a.req } });
        else waAjouter({ de: 'bot', txt: m.txt });
        noter('WhatsApp : ' + (m.fichier || 'demande') + ' créé sur le PC et envoyé à Sihem', 'Assistant');
        sauver();
      }
    }, function (e) { waEtat = e; majWaEtat(); });
    setTimeout(function () { waRelais.envoyer({ type: 'bonjour' }); }, 600);
  }
  function majWaEtat() {
    var el = document.getElementById('wa-etat'); if (!el) return;
    el.className = 'etat-relais ' + (waPosteVu ? 'ok' : waEtat === 'ko' ? 'ko' : '');
    el.querySelector('span').textContent = waPosteVu ? 'PC du bureau relié' : codePoste() ? 'PC du bureau pas encore vu' : 'Aucun PC relié';
  }
  function waAjouter(m) { m.t = heure(); wa.push(m); if (vueCourante === 'whatsapp') { var f = document.getElementById('wa-fil'); if (f) { f.insertAdjacentHTML('beforeend', bulle(m)); f.scrollTop = f.scrollHeight; } } }
  function bulle(m) {
    if (m.doc) return '<div class="wa-b bot"><button class="wa-doc" data-wa-ouvrir="' + e(JSON.stringify(m.doc.req)) + '"><span class="wa-pdf">PDF</span><span><strong>' + e(m.doc.fichier) + '</strong><br><small>' + m.doc.pages + ' page' + (m.doc.pages > 1 ? 's' : '') + ', créé sur le ' + e(m.doc.ou) + '</small></span></button><small class="wa-h">' + m.t + '</small></div>';
    return '<div class="wa-b ' + (m.de === 'moi' ? 'moi' : 'bot') + '">' + (m.html || e(m.txt)) + '<small class="wa-h">' + m.t + (m.de === 'moi' ? ' ✓✓' : '') + '</small></div>';
  }
  function sansAccent(t) { return t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function comprendre(q) {
    var t = sansAccent(q);
    var st = db.stagiaires.filter(function (s) { return t.indexOf(sansAccent(s.nom)) > -1 || t.indexOf(sansAccent(s.prenom)) > -1; })[0];
    if (/convocation/.test(t)) return st ? { doc: 'convocation', stagiaireId: st.id, libelle: 'Convocation de ' + st.prenom + ' ' + st.nom } : { manque: 'De quel stagiaire ? Par exemple : « convocation Ferrer ».' };
    if (/attestation/.test(t)) return st ? { doc: 'attestation', stagiaireId: st.id, libelle: 'Attestation de ' + st.prenom + ' ' + st.nom } : { manque: 'De quel stagiaire ? Par exemple : « attestation Haddad ».' };
    if (/emargement|presence/.test(t)) {
      var ses = db.sessions.filter(function (s) { if (s.statut === 'annulee' || s.debut < I.AUJOURDHUI) return false; var f = sansAccent(I.formation(s.formationId).titre); return t.split(/\W+/).some(function (m) { return m.length > 4 && f.indexOf(m) > -1; }); }).sort(function (a, b) { return a.debut < b.debut ? -1 : 1; })[0];
      return ses ? { doc: 'emargement', sessionId: ses.id, libelle: 'Émargement ' + I.formation(ses.formationId).titre.replace(/ : .*/, '') } : { manque: 'Pour quelle formation ? Par exemple : « émargement agent de propreté ».' };
    }
    if (/facture/.test(t) && !/retard|impaye|relanc/.test(t)) {
      var fa = db.factures.filter(function (f) { return t.indexOf(sansAccent(f.id)) > -1 || t.indexOf(f.id.slice(-2)) > -1 && /\d/.test(t) || sansAccent(f.client).split(' ').some(function (m) { return m.length > 4 && t.indexOf(m) > -1; }); })[0];
      return fa ? { doc: 'facture', factureId: fa.id, libelle: 'Facture ' + fa.id } : { manque: 'Quelle facture ? Par exemple : « facture Lauriers » ou « facture 0042 ».' };
    }
    return null;
  }
  function waEnvoyer(q) {
    waAjouter({ de: 'moi', txt: q });
    var x = comprendre(q);
    setTimeout(function () {
      if (!x) { var r = repondre(q).replace(/<button[\s\S]*?<\/button>/g, ''); waAjouter({ de: 'bot', html: r }); return; }
      if (x.manque) { waAjouter({ de: 'bot', txt: x.manque }); return; }
      var req = { type: 'demande', doc: x.doc, stagiaireId: x.stagiaireId, sessionId: x.sessionId, factureId: x.factureId, libelle: x.libelle + ' (WhatsApp)', t: Date.now() };
      waAjouter({ de: 'bot', txt: 'C\'est parti : je demande au PC du bureau de préparer « ' + x.libelle + ' ».' });
      if (waRelais && codePoste()) {
        waRelais.envoyer(req);
        waAttente[req.id] = { req: req, minuteur: setTimeout(function () { delete waAttente[req.id]; secours(req); }, 9000) };
      } else secours(req);
    }, 500);
  }
  function secours(req) {
    var r = INESA_PDF.generer(req, db);
    waAjouter({ de: 'bot', txt: 'Le PC du bureau ne répond pas (page Poste fermée ?). Je l\'ai préparé directement sur le serveur.' });
    waAjouter({ de: 'bot', doc: { fichier: r.fichier, pages: r.pages, ou: 'serveur INESA', req: req } });
    noter('WhatsApp : ' + r.fichier + ' créé sur le serveur et envoyé à Sihem', 'Assistant'); sauver();
  }
  VUES.whatsapp = function () {
    if (!waRelais) setTimeout(waConnecter, 0);
    return tete('Assistant sur WhatsApp', 'Sihem écrit à l\'assistant depuis WhatsApp. Il comprend la demande, fait fabriquer le document par le PC du bureau et le renvoie dans la conversation.') +
      '<div class="wa-grille"><div class="wa-tel" role="region" aria-label="Conversation WhatsApp avec l\'assistant INESA"><div class="wa-tete"><span class="wa-avatar">I</span><div><b>Assistant INESA</b><small>WhatsApp Business, démo</small></div></div>' +
      '<div class="wa-fil" id="wa-fil" aria-live="polite">' + wa.map(bulle).join('') + '</div>' +
      '<div class="wa-suggest">' + ['Convocation Ferrer', 'Émargement agent de propreté', 'Facture Lauriers', 'Attestation Haddad', 'Factures en retard ?', 'Où en est le dossier de Benali ?'].map(function (x) { return '<button type="button" data-wa="' + e(x) + '">' + e(x) + '</button>'; }).join('') + '</div>' +
      '<form id="f-wa" class="wa-saisie"><label for="wa-q" class="sr">Message</label><input id="wa-q" autocomplete="off" placeholder="Message"><button aria-label="Envoyer">➤</button></form></div>' +
      '<div class="pile"><div class="carte"><h2 style="font-size:1.1rem">Le chemin d\'un message</h2><ol class="parcours" style="color:#0E7C86"><li><h3 style="color:var(--encre)">Sihem écrit sur WhatsApp</h3><p>Au numéro de l\'assistant INESA, depuis son téléphone.</p></li><li><h3 style="color:var(--encre)">Le serveur INESA comprend</h3><p>Notre modèle perso, sur son serveur loué, lit la demande et retrouve le dossier.</p></li><li><h3 style="color:var(--encre)">Le PC du bureau fabrique le PDF</h3><p>L\'extension remplit le modèle Word et enregistre le PDF dans le dossier du stagiaire.</p></li><li><h3 style="color:var(--encre)">Le PDF revient sur WhatsApp</h3><p>Sihem peut le transférer directement au stagiaire ou à l\'entreprise.</p></li></ol></div>' +
      '<div class="carte"><h2 style="font-size:1.1rem">PC du bureau</h2><p class="etat-relais" id="wa-etat"><i></i><span>…</span></p><p style="font-size:.95rem">Ouvrez la page <a href="' + R + 'poste/" target="_blank">Poste du bureau</a> sur le PC. Sur un autre appareil, tapez ici son code :</p><form id="f-wa-code" class="formulaire-ligne"><label for="wa-code" class="sr">Code du poste</label><input id="wa-code" value="' + e(codePoste()) + '" placeholder="ABCD-1234"><button class="btn petit">Relier</button></form>' +
      '<p class="discret" style="margin:.8rem 0 0">Démo : la conversation est simulée ici. Version réelle : API WhatsApp Business de Meta, sur un numéro dédié à INESA.</p></div></div></div>';
  };

  /* ---------- Journal ---------- */
  VUES.journal = function () {
    return tete('Journal', 'Chaque action est horodatée. C\'est aussi une preuve pour l\'audit Qualiopi.') +
      '<div class="carte defile-x"><table class="tableau"><thead><tr><th>Quand</th><th>Qui</th><th>Quoi</th></tr></thead><tbody>' +
      db.journal.slice(0, 120).map(function (j) { return '<tr><td style="white-space:nowrap">' + I.dateCourte(j.t.slice(0, 10)) + ' ' + j.t.slice(11, 16) + '</td><td>' + e(j.qui) + '</td><td>' + e(j.quoi) + '</td></tr>'; }).join('') + '</tbody></table></div>';
  };

  /* ---------- Modale ---------- */
  function modale(titre, contenu, actions) {
    var m = document.createElement('div'); m.className = 'modale'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-label', titre);
    m.innerHTML = '<div class="modale-boite"><div class="modale-barre"><h2>' + e(titre) + '</h2><div style="display:flex;gap:.5rem">' + (actions || '') + '<button class="btn petit second" data-fermer>Fermer</button></div></div>' + contenu + '</div>';
    document.body.appendChild(m);
    function ferm() { m.remove(); document.removeEventListener('keydown', esc); }
    function esc(ev) { if (ev.key === 'Escape') ferm(); }
    document.addEventListener('keydown', esc);
    m.addEventListener('click', function (ev) { if (ev.target === m || ev.target.closest('[data-fermer]')) ferm(); });
    m.querySelector('[data-fermer]').focus();
    return { el: m, fermer: ferm };
  }

  /* ---------- Événements ---------- */
  function aller(v) { if (location.hash !== '#' + v) location.hash = v; else rendre(); }

  racine.addEventListener('click', function (ev) {
    var t = ev.target, b;
    if (t.closest('[data-reinit-g]')) { db = I.reinitialiser(); brouillon = selection = ficheOuverte = mailFacture = null; rendre(); toast('Démo remise à zéro'); return; }
    if ((b = t.closest('[data-fiche]')) && !permis('stagiaires')) { ev.preventDefault(); versAutreOutil('stagiaires', '?fiche=' + b.getAttribute('data-fiche')); return; }
    if ((b = t.closest('[data-fiche]'))) { ev.preventDefault(); ficheOuverte = b.getAttribute('data-fiche'); vueCourante = 'stagiaires'; history.replaceState(null, '', '#stagiaires'); rendre(); window.scrollTo(0, 0); return; }
    if ((b = t.closest('[data-ouvrir-session]'))) {
      ev.preventDefault(); var sid = b.getAttribute('data-ouvrir-session');
      if (!permis('planning')) { versAutreOutil('planning'); return; }
      if (sid === 'brouillon') return;
      selection = sid; brouillon = null; var ss = session(sid); if (ss) moisAffiche = ss.debut.slice(0, 7);
      vueCourante = 'planning'; history.replaceState(null, '', '#planning'); rendre(); var pn = document.getElementById('panneau'); if (pn && window.innerWidth < 1200) pn.scrollIntoView(); return;
    }
    if (t.closest('[data-liste]')) { ficheOuverte = null; rendre(); return; }
    if ((b = t.closest('[data-mois]'))) { var d = new Date(moisAffiche + '-15T12:00'); d.setMonth(d.getMonth() + +b.getAttribute('data-mois')); moisAffiche = d.toISOString().slice(0, 7); rendre(); return; }
    if (t.closest('[data-nouvelle]')) { nouveauBrouillon(); rendre(); document.getElementById('p-form').focus(); return; }
    if ((b = t.closest('[data-jour]'))) { if (t.closest('.barre-s')) return; nouveauBrouillon(b.getAttribute('data-jour'), brouillon ? brouillon.formationId : null); rendre(); var pf = document.getElementById('p-form'); if (pf) pf.focus({ preventScroll: window.innerWidth >= 1200 }); return; }
    if (t.closest('[data-annuler-brouillon]')) { brouillon = null; rendre(); return; }
    if (t.closest('[data-fermer-panneau]')) { selection = null; rendre(); return; }
    if ((b = t.closest('[data-convoquer]'))) {
      var s = session(b.getAttribute('data-convoquer')), n = 0;
      I.inscrits(db, s.id).forEach(function (x) { if (x.documents.convocation === 'a_faire') { x.documents.convocation = 'pret'; x.documents.planning = 'pret'; x.avancement.convocation = true; x.messages.push({ de: 'INESA', t: maintenant(), txt: 'Votre convocation est disponible dans vos documents.' }); n++; } });
      noter(n + ' convocation(s) envoyée(s) pour « ' + I.formation(s.formationId).titre + ' » du ' + I.dateCourte(s.debut));
      sauver(); rendre(); toast(n + ' convocation' + (n > 1 ? 's envoyées' : ' envoyée')); return;
    }
    if ((b = t.closest('[data-emarg]'))) {
      var se = session(b.getAttribute('data-emarg')), ins = I.inscrits(db, se.id), fo = I.formation(se.formationId);
      var doc = '<article class="doc"><header class="doc-tete"><div><strong class="doc-logo">INESA</strong></div><div class="doc-ref">' + e(fo.titre) + '<br>' + I.periode(se) + '</div></header><h1 class="doc-titre">Feuille d\'émargement</h1><div class="defile-x"><table class="doc-table"><tr><th style="width:auto">Stagiaire</th>' + se.jours.map(function (j) { return '<th style="width:auto">' + I.dateCourte(j) + '<br>matin / ap.-midi</th>'; }).join('') + '</tr>' +
        ins.map(function (x) { return '<tr><td>' + e(x.prenom + ' ' + x.nom) + '</td>' + se.jours.map(function (j) { var am = x.emargements[j + '-am'], pm = x.emargements[j + '-pm']; return '<td>' + (am ? '✓ ' + am.slice(11, 16) : '…') + ' / ' + (pm ? '✓ ' + pm.slice(11, 16) : '…') + '</td>'; }).join('') + '</tr>'; }).join('') +
        '<tr><td>Formateur : ' + e(I.formateur(se.formateurId).nom) + '</td>' + se.jours.map(function () { return '<td></td>'; }).join('') + '</tr></table></div><p class="doc-petit">Les signatures faites depuis l\'espace stagiaire sont horodatées. Les autres sont signées sur la version papier.</p></article>';
      modale('Feuille d\'émargement', doc, '<button class="btn petit second" onclick="window.print()">Imprimer</button>'); return;
    }
    if ((b = t.closest('[data-dupliquer]'))) { var so = session(b.getAttribute('data-dupliquer')); nouveauBrouillon(I.ajouterJours(so.debut, 35), so.formationId); brouillon.formateurId = so.formateurId; brouillon.salle = so.salle; brouillon.places = so.places; brouillon.cadre = so.cadre; recalcBrouillon(so.jours.length); moisAffiche = brouillon.debut.slice(0, 7); rendre(); return; }
    if ((b = t.closest('[data-annuler-session]'))) { var sa = session(b.getAttribute('data-annuler-session')); sa.statut = 'annulee'; noter('Session annulée : « ' + I.formation(sa.formationId).titre + ' » du ' + I.dateCourte(sa.debut)); selection = null; sauver(); rendre(); toast('Session annulée et retirée du site'); return; }
    if ((b = t.closest('[data-valider-dem]'))) {
      var dem = db.demandes.filter(function (x) { return x.id === b.getAttribute('data-valider-dem'); })[0];
      var choix = document.getElementById('ses-' + dem.id).value || null;
      var stg = dem.stagiaireId && stagiaire(dem.stagiaireId);
      if (!stg) {
        var av = {}; I.ETAPES.forEach(function (x, i) { av[x.id] = i === 0; }); var dc = {}; I.DOCUMENTS.forEach(function (x) { dc[x.id] = x.id === 'recueil' ? 'pret' : 'a_faire'; });
        stg = { id: 'st' + Date.now(), prenom: dem.prenom, nom: dem.nom, profil: dem.profil, formationId: dem.formationId, email: dem.email, tel: dem.tel, entreprise: dem.entreprise, financeur: dem.financeur, avancement: av, documents: dc, handicap: dem.handicap, attentes: dem.besoins, emargements: {}, evaluations: {}, messages: [] };
        db.stagiaires.push(stg); dem.stagiaireId = stg.id;
      }
      stg.sessionId = choix; stg.avancement.entretien = true; stg.documents.recueil = 'pret';
      stg.messages.push({ de: 'INESA', t: maintenant(), txt: 'Merci pour l\'entretien. Votre inscription est confirmée' + (choix ? ' pour la session ' + I.periode(session(choix)) : '') + '. Prochaine étape : le test de positionnement, dans l\'onglet Évaluations.' });
      dem.statut = 'inscrit';
      noter('Inscription validée : ' + dem.prenom + ' ' + dem.nom + ' (' + I.formation(dem.formationId).titre + ')');
      sauver(); rendre(); toast(dem.prenom + ' ' + dem.nom + ' est inscrit(e)'); return;
    }
    if ((b = t.closest('[data-refuser-dem]'))) { var dr = db.demandes.filter(function (x) { return x.id === b.getAttribute('data-refuser-dem'); })[0]; dr.statut = 'refuse'; noter('Demande classée sans suite : ' + dr.prenom + ' ' + dr.nom); sauver(); rendre(); return; }
    if ((b = t.closest('[data-etape]'))) { var se2 = stagiaire(b.getAttribute('data-etape')); var ic = I.ETAPES.findIndex(function (x) { return !se2.avancement[x.id]; }); se2.avancement[I.ETAPES[ic].id] = true; if (I.ETAPES[ic].id === 'attestation') se2.documents.attestation = 'pret'; noter(I.ETAPES[ic].nom + ' : ' + se2.prenom + ' ' + se2.nom); sauver(); rendre(); return; }
    if ((b = t.closest('[data-generer]'))) {
      var sg = stagiaire(b.getAttribute('data-generer')), nb = 0;
      I.DOCUMENTS.forEach(function (d) { if (d.id === 'attestation' || d.id === 'convocation') return; if (sg.documents[d.id] === 'a_faire') { sg.documents[d.id] = d.signe ? 'a_signer' : 'pret'; nb++; } });
      noter('Dossier généré pour ' + sg.prenom + ' ' + sg.nom + ' (' + nb + ' document(s)), envoyé dans son espace');
      sg.messages.push({ de: 'INESA', t: maintenant(), txt: 'Votre dossier est prêt. Merci de signer le devis, les CGV et la convention dans l\'onglet Documents.' });
      sauver(); rendre(); toast(nb + ' document' + (nb > 1 ? 's générés' : ' généré')); return;
    }
    if ((b = t.closest('[data-voir-doc]'))) { var p = b.getAttribute('data-voir-doc').split(':'); var dd = I.DOCUMENTS.filter(function (x) { return x.id === p[1]; })[0]; modale(dd.nom, DOCS.rendre(p[1], stagiaire(p[0]), db), '<button class="btn petit second" onclick="window.print()">Imprimer ou PDF</button>'); return; }
    if (t.closest('[data-classeur]')) {
      var lignes = db.stagiaires.map(function (x) { return '<tr><td>' + e(x.nom.toUpperCase() + ' ' + x.prenom) + '</td><td>' + I.DOCUMENTS.filter(function (d) { return x.documents[d.id] !== 'a_faire'; }).map(function (d) { return 'ind. ' + d.qualiopi + ' ' + d.nom.toLowerCase(); }).join(', ') + '</td></tr>'; }).join('');
      modale('Classeur d\'audit', '<div class="carte"><p>Le classeur est rangé par critère, puis par stagiaire. Dans la version réelle, il sort en dossier compressé (Word et PDF) prêt pour l\'auditeur.</p><div class="defile-x"><table class="tableau"><thead><tr><th>Stagiaire</th><th>Preuves rangées</th></tr></thead><tbody>' + lignes + '</tbody></table></div></div>'); return;
    }
    if (t.closest('[data-mail]')) { mailFacture = { lignes: [['Traçabilité et étiquetage (7 h), Ould Fatima', 1, 245], ['Traçabilité et étiquetage (7 h), Bensaïd Omar', 1, 245], ['Traçabilité et étiquetage (7 h), Marin Léa', 1, 245]] }; rendre(); return; }
    if (t.closest('[data-fermer-mail]')) { mailFacture = null; rendre(); return; }
    if ((b = t.closest('[data-valider-facture]'))) {
      var dern = db.factures.map(function (f) { return +f.id.split('-')[2]; }).sort(function (a, c) { return c - a; })[0];
      var id = 'F-2026-' + String(dern + 1).padStart(4, '0');
      db.factures.push({ id: id, client: 'Boucherie du Panier', objet: 'Traçabilité et étiquetage (3 stagiaires)', ht: +b.getAttribute('data-valider-facture'), tva: 0, date: I.AUJOURDHUI, echeance: I.ajouterJours(I.AUJOURDHUI, 30), statut: 'envoyee' });
      noter('Facture ' + id + ' validée et envoyée par la plateforme (Boucherie du Panier)'); mailFacture = null; sauver(); rendre(); toast('Facture ' + id + ' validée'); return;
    }
    if ((b = t.closest('[data-relance]'))) {
      var fr = db.factures.filter(function (f) { return f.id === b.getAttribute('data-relance'); })[0];
      var mm = modale('Relance : ' + fr.id, '<div class="mail"><div class="mail-tete"><strong>À :</strong> ' + e(fr.client) + '<br><strong>Objet :</strong> Facture ' + fr.id + ' échue le ' + I.dateCourte(fr.echeance) + '</div><div class="mail-corps"><p>Bonjour,</p><p>Sauf erreur de notre part, la facture ' + fr.id + ' du ' + I.dateCourte(fr.date) + ' (' + e(fr.objet) + ', ' + I.euros(fr.ht + fr.tva) + ') n\'est pas encore réglée. Elle était à payer le ' + I.dateCourte(fr.echeance) + '.</p><p>Si le paiement est en cours, merci de ne pas tenir compte de ce message. Sinon, vous pouvez régler par virement aux coordonnées indiquées sur la facture.</p><p>Bonne journée,<br>Sihem Kadaoui, INESA</p></div></div>', '<button class="btn petit" data-envoyer-relance>Envoyer la relance</button>');
      mm.el.querySelector('[data-envoyer-relance]').onclick = function () { fr.statut = 'relancee'; noter('Relance envoyée pour ' + fr.id + ' (' + fr.client + ')'); sauver(); mm.fermer(); rendre(); toast('Relance envoyée'); };
      return;
    }
    if ((b = t.closest('[data-payee]'))) { var fp = db.factures.filter(function (f) { return f.id === b.getAttribute('data-payee'); })[0]; fp.statut = 'payee'; noter('Paiement reçu : ' + fp.id); sauver(); rendre(); return; }
    if ((b = t.closest('[data-paie]'))) {
      var pp = b.getAttribute('data-paie').split(':'), l = db.paie.lignes[+pp[1]];
      if (pp[0] === 'ignorer') l.ignoree = true;
      if (pp[0] === 'inconnu') { l.ok_inconnu = true; db.paie.connus.push(l.matricule); }
      if (pp[0] === 'hsup') l.ok_hsup = true;
      if (pp[0] === 'justif') { l.ok_justif = true; db.paie.justificatifs[l.matricule] = true; }
      noter('Paie ' + db.paie.mois + ' : anomalie réglée (' + l.matricule + ')'); sauver(); rendre(); return;
    }
    if (t.closest('[data-envoi-sage]')) {
      var nbL = db.paie.lignes.filter(function (x) { return !x.ignoree; }).length;
      var ms = modale('Envoyer à Sage', '<div class="carte"><p>' + nbL + ' salariés, ' + e(db.paie.employeur) + ', ' + db.paie.mois + '.</p><p class="controle ok">Toutes les anomalies sont réglées.</p><p>Les variables partent dans un <strong>lot en brouillon</strong> dans Sage, par son API. Rien n\'est calculé ni émis : vous ouvrez le lot dans Sage, vous vérifiez, vous validez.</p><p class="discret">Démo : aucun envoi réel.</p></div>', '<button class="btn petit" data-confirmer-sage>Envoyer le lot</button>');
      ms.el.querySelector('[data-confirmer-sage]').onclick = function () { noter('Variables de paie envoyées à Sage en brouillon (' + db.paie.employeur + ', ' + db.paie.mois + ')'); sauver(); ms.fermer(); toast('Lot envoyé à Sage, en brouillon'); };
      return;
    }
    if (t.closest('[data-export-sage]')) {
      var csv = 'Matricule;Rubrique;Valeur\n';
      db.paie.lignes.forEach(function (x) { if (x.ignoree) return; csv += x.matricule + ';HEURES;' + String(x.heures).replace('.', ',') + '\n'; if (x.hsup) csv += x.matricule + ';HS25;' + x.hsup + '\n'; if (x.absence) csv += x.matricule + ';ABS_J;' + x.absence + '\n'; if (x.prime) csv += x.matricule + ';PRIME;' + x.prime + '\n'; });
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv' })); a.download = 'import-sage-brouillon-decembre-2026.csv'; a.click();
      noter('Fichier d\'import Sage préparé (brouillon) pour ' + db.paie.employeur); sauver(); toast('Fichier préparé. À importer par vous dans Sage.'); return;
    }
    if ((b = t.closest('[data-question]'))) { poser(b.getAttribute('data-question')); return; }
    if ((b = t.closest('[data-wa]'))) { waEnvoyer(b.getAttribute('data-wa')); return; }
    if ((b = t.closest('[data-wa-ouvrir]'))) { var rq = JSON.parse(b.getAttribute('data-wa-ouvrir')); var rr = INESA_PDF.generer(rq, db); window.open(URL.createObjectURL(rr.doc.output('blob')), '_blank'); return; }
  });

  function poser(q) { chat.push({ q: q }); chat.push({ r: repondre(q) }); rendre(); var i = document.getElementById('chat-q'); if (i) i.focus(); }

  racine.addEventListener('change', function (ev) {
    var f = ev.target.closest('#f-prog'); if (!f || !brouillon) return;
    var b = brouillon, nm = ev.target.name, v = ev.target.value;
    if (nm === 'formationId') { b.formationId = v; var fo = I.formation(v); var fm = I.FORMATEURS.filter(function (x) { return x.domaines.indexOf(fo.domaine) > -1; })[0]; b.formateurId = fm.id; if (fo.vae) { b.salle = 'Salle Paradis 2'; b.cadre = 'CPF (VAE)'; } recalcBrouillon(fo.jours); }
    else if (nm === 'debut') { if (v) { b.debut = v; recalcBrouillon(b.jours.length); moisAffiche = b.debut.slice(0, 7); } }
    else if (nm === 'nb') recalcBrouillon(v);
    else if (nm === 'rythme') { b.rythme = v; recalcBrouillon(b.jours.length); }
    else if (nm === 'places') b.places = Math.max(1, parseInt(v, 10) || 1);
    else b[nm] = v;
    var focusId = ev.target.id; rendre(); var el = document.getElementById(focusId); if (el) el.focus({ preventScroll: true });
  });

  racine.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var f = ev.target;
    if (f.id === 'f-prog' && brouillon) {
      var n = 's' + Date.now(), b = brouillon;
      var nouvelle = { id: n, formationId: b.formationId, jours: b.jours, debut: b.debut, fin: b.fin, horaires: b.horaires, formateurId: b.formateurId, salle: b.salle, places: b.places, cadre: b.cadre, statut: 'ouverte' };
      db.sessions.push(nouvelle);
      noter('Session programmée : « ' + I.formation(b.formationId).titre + ' », ' + I.periode(b) + ', ' + I.formateur(b.formateurId).nom + ', ' + b.salle + '. Publiée sur le site.');
      brouillon = null; selection = n; sauver(); rendre(); toast('Session programmée et publiée sur le site'); return;
    }
    if (f.id === 'f-wa') { var wq = document.getElementById('wa-q'); var v = wq.value.trim(); if (v) { wq.value = ''; waEnvoyer(v); } wq.focus(); return; }
    if (f.id === 'f-wa-code') { var cv = document.getElementById('wa-code').value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (cv.length === 8) { localStorage.setItem('inesa-gestion-poste', cv.slice(0, 4) + '-' + cv.slice(4)); waConnecter(); toast('PC relié'); } else toast('Le code a 8 caractères'); return; }
    if (f.id === 'f-chat') { var q = document.getElementById('chat-q').value.trim(); if (q) poser(q); return; }
    if (f.hasAttribute('data-repondre')) {
      var st = stagiaire(f.getAttribute('data-repondre')), inp = f.querySelector('input'), txt = inp.value.trim(); if (!txt) return;
      st.messages.push({ de: 'INESA', t: maintenant(), txt: txt }); noter('Réponse envoyée à ' + st.prenom + ' ' + st.nom); sauver(); rendre();
    }
  });

  racine.addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter' && ev.target.matches('[data-jour]')) ev.target.click();
  });

  function lireHash() {
    var h = location.hash.slice(1);
    vueCourante = MENU.some(function (m) { return m[0] === h; }) ? h : (OUTIL ? OUTIL.vues[0] : 'aujourdhui');
    if (!permis(vueCourante)) { if (OUTIL_DE[vueCourante]) { versAutreOutil(vueCourante); return; } vueCourante = OUTIL.vues[0]; }
    var qf = new URLSearchParams(location.search).get('fiche'); if (qf && vueCourante === 'stagiaires' && !ficheOuverte) { ficheOuverte = qf; history.replaceState(null, '', location.pathname + '#stagiaires'); return rendre(); }
    if (vueCourante !== 'stagiaires') ficheOuverte = null;
    db = I.charger();
    rendre(); window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', lireHash);
  window.addEventListener('storage', function () { db = I.charger(); rendre(); });
  lireHash();
})();
