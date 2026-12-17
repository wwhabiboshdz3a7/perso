(function () {
  'use strict';
  var I = window.INESA, e = I.echapper;
  var db = I.charger();
  var zone = document.getElementById('inscription');
  if (!zone) return;

  var q = new URLSearchParams(location.search);
  var etat = { etape: 0, formationId: q.get('formation') || '', sessionId: q.get('session') || '', profil: q.get('profil') || '',
    entreprise: '', siret: '', opco: '', recruteur: '', ft: '', statutJur: '',
    prenom: '', nom: '', email: '', tel: '', ville: '',
    niveau: '', attentes: '', amenagement: false, besoinAmenagement: '', rgpd: false, cgv: false };
  if (etat.sessionId) { var s0 = db.sessions.filter(function (s) { return s.id === etat.sessionId; })[0]; if (s0) etat.formationId = s0.formationId; }
  if (etat.formationId && I.formation(etat.formationId) && I.formation(etat.formationId).vae && !etat.profil) etat.profil = 'vae';

  var ETAPES = ['Formation', 'Situation', 'Coordonnées', 'Besoins', 'Vérification'];

  function barre() {
    var pc = etat.etape / (ETAPES.length - 1) * 100;
    return '<ol class="etapes-insc" aria-label="Étapes de l\'inscription"><span class="remplissage" style="width:calc((100% - 2rem) * ' + (pc / 100) + ')" aria-hidden="true"></span>' +
      ETAPES.map(function (n, i) { return '<li class="' + (i < etat.etape ? 'fait' : '') + (i === etat.etape ? ' actif' : '') + '"' + (i === etat.etape ? ' aria-current="step"' : '') + '><span>' + (i + 1) + '. ' + n + '</span></li>'; }).join('') + '</ol>';
  }

  function radio(nom, val, titre, sous, coche) {
    return '<label class="option"><input type="radio" name="' + nom + '" value="' + e(val) + '"' + (coche ? ' checked' : '') + '><div><strong>' + titre + '</strong>' + (sous ? '<span>' + sous + '</span>' : '') + '</div></label>';
  }
  function champ(id, label, val, type, aide, auto, requis) {
    return '<div class="champ"><label for="i-' + id + '">' + label + (aide ? ' <span class="aide">' + aide + '</span>' : '') + '</label><input type="' + (type || 'text') + '" id="i-' + id + '" name="' + id + '" value="' + e(val) + '"' + (auto ? ' autocomplete="' + auto + '"' : '') + (requis ? ' required aria-required="true"' : '') + '><p class="erreur" id="err-' + id + '" hidden></p></div>';
  }

  function sessionsDe(fid) { return db.sessions.filter(function (s) { return s.formationId === fid && s.debut >= I.AUJOURDHUI && s.statut !== 'annulee'; }).sort(function (a, b) { return a.debut < b.debut ? -1 : 1; }); }

  function vue() {
    var h = barre(), f = I.formation(etat.formationId);
    if (etat.etape === 0) {
      h += '<h2>Quelle formation vous intéresse ?</h2>' +
        '<div class="champ"><label for="i-formation">Formation</label><select id="i-formation" name="formation"><option value="">Choisir dans la liste</option>' +
        Object.keys(I.DOMAINES).map(function (d) { return '<optgroup label="' + e(I.DOMAINES[d].nom) + '">' + I.FORMATIONS.filter(function (x) { return x.domaine === d; }).map(function (x) { return '<option value="' + x.id + '"' + (x.id === etat.formationId ? ' selected' : '') + '>' + e(x.titre) + '</option>'; }).join('') + '</optgroup>'; }).join('') +
        '</select><p class="erreur" id="err-formation" hidden></p></div>';
      if (f) {
        var ss = sessionsDe(f.id);
        h += '<fieldset class="champ"><legend>Quelle date ?</legend><div class="options">' +
          ss.map(function (s) { var rest = s.places - I.inscrits(db, s.id).length; return radio('session', s.id, I.periode(s), e(s.salle) + ', ' + (rest > 0 ? rest + ' place' + (rest > 1 ? 's' : '') + ' restante' + (rest > 1 ? 's' : '') : 'complet, liste d\'attente'), etat.sessionId === s.id); }).join('') +
          radio('session', 'plus-tard', 'Aucune date ne me convient', 'On vous propose la prochaine session ou un parcours individuel', etat.sessionId === 'plus-tard') +
          '</div><p class="erreur" id="err-session" hidden></p></fieldset>';
      }
    }
    if (etat.etape === 1) {
      h += '<h2>Votre situation</h2><p>Elle détermine qui peut financer la formation.</p>' +
        '<fieldset class="champ"><legend class="sr">Situation</legend><div class="options">' +
        Object.keys(I.PROFILS).map(function (p) { return radio('profil', p, I.PROFILS[p].nom, I.PROFILS[p].financement, etat.profil === p); }).join('') +
        '</div><p class="erreur" id="err-profil" hidden></p></fieldset>';
      if (etat.profil === 'salarie') h += champ('entreprise', 'Nom de votre employeur', etat.entreprise, 'text', '', 'organization', true) + '<div class="deux-champs">' + champ('siret', 'SIRET de l\'entreprise', etat.siret, 'text', 'Facultatif, sur la fiche de paie') + champ('opco', 'OPCO de l\'entreprise', etat.opco, 'text', 'Facultatif, on le retrouve sinon') + '</div>';
      if (etat.profil === 'demandeur') h += champ('recruteur', 'Entreprise prête à vous embaucher', etat.recruteur, 'text', 'Si vous en avez une. Nécessaire pour une POEI') + champ('ft', 'Identifiant France Travail', etat.ft, 'text', 'Facultatif');
      if (etat.profil === 'independant') h += '<div class="deux-champs">' + champ('statutJur', 'Statut', etat.statutJur, 'text', 'Micro-entreprise, EI, SASU…') + champ('siret', 'SIRET', etat.siret, 'text', 'Si l\'activité est déjà créée') + '</div>';
    }
    if (etat.etape === 2) {
      h += '<h2>Vos coordonnées</h2>' +
        '<div class="deux-champs">' + champ('prenom', 'Prénom', etat.prenom, 'text', '', 'given-name', true) + champ('nom', 'Nom', etat.nom, 'text', '', 'family-name', true) + '</div>' +
        '<div class="deux-champs">' + champ('email', 'E-mail', etat.email, 'email', 'Il servira à vous connecter à votre espace', 'email', true) + champ('tel', 'Téléphone', etat.tel, 'tel', 'Pour l\'entretien', 'tel', true) + '</div>' +
        champ('ville', 'Ville', etat.ville, 'text', '', 'address-level2');
    }
    if (etat.etape === 3) {
      h += '<h2>Vos besoins</h2><p>Ces réponses préparent l\'entretien. Elles font partie du recueil des besoins demandé par Qualiopi.</p>' +
        '<fieldset class="champ"><legend>Votre niveau sur le sujet</legend><div class="options">' +
        radio('niveau', 'debutant', 'Je découvre', '', etat.niveau === 'debutant') + radio('niveau', 'bases', 'J\'ai des bases', 'Je pratique un peu ou j\'ai déjà été formé', etat.niveau === 'bases') + radio('niveau', 'confirme', 'Je pratique au quotidien', 'Je veux me perfectionner ou valider', etat.niveau === 'confirme') +
        '</div><p class="erreur" id="err-niveau" hidden></p></fieldset>' +
        '<div class="champ"><label for="i-attentes">Qu\'attendez-vous de cette formation ? <span class="aide">Un poste visé, une tâche précise, une difficulté au travail…</span></label><textarea id="i-attentes" name="attentes">' + e(etat.attentes) + '</textarea></div>' +
        '<p class="case"><input type="checkbox" id="i-amenagement" name="amenagement"' + (etat.amenagement ? ' checked' : '') + '><label for="i-amenagement">J\'ai besoin d\'un aménagement (handicap, santé, contrainte particulière)</label></p>' +
        '<div class="champ" id="bloc-amen"' + (etat.amenagement ? '' : ' hidden') + '><label for="i-besoinAmenagement">Décrivez ce qui vous aiderait <span class="aide">Seule la référente handicap lit cette réponse</span></label><textarea id="i-besoinAmenagement" name="besoinAmenagement">' + e(etat.besoinAmenagement) + '</textarea></div>';
    }
    if (etat.etape === 4) {
      var s = db.sessions.filter(function (x) { return x.id === etat.sessionId; })[0];
      var lignes = [
        ['Formation', f ? f.titre : ''], ['Date', s ? I.periode(s) : 'À définir avec vous'],
        ['Situation', I.PROFILS[etat.profil] ? I.PROFILS[etat.profil].nom : ''], ['Financement envisagé', I.PROFILS[etat.profil] ? I.PROFILS[etat.profil].financement : '']
      ];
      if (etat.entreprise) lignes.push(['Employeur', etat.entreprise]);
      if (etat.recruteur) lignes.push(['Entreprise qui recrute', etat.recruteur]);
      lignes.push(['Nom', etat.prenom + ' ' + etat.nom], ['Contact', etat.email + ', ' + etat.tel]);
      if (etat.amenagement) lignes.push(['Aménagement', 'Demandé, la référente handicap vous appelle']);
      h += '<h2>Vérifiez votre demande</h2><div class="recap"><dl>' + lignes.map(function (l) { return '<dt>' + l[0] + '</dt><dd>' + e(l[1]) + '</dd>'; }).join('') + '</dl></div>' +
        '<div class="encart"><p><strong>Et ensuite ?</strong> Votre espace stagiaire est créé tout de suite. On vous appelle sous deux jours ouvrés pour l\'entretien. La convention n\'arrive qu\'après, une fois le financement trouvé.</p></div>' +
        '<p class="case"><input type="checkbox" id="i-rgpd" name="rgpd"' + (etat.rgpd ? ' checked' : '') + '><label for="i-rgpd">J\'accepte qu\'INESA utilise ces informations pour traiter mon inscription et monter mon dossier de financement. <a href="mentions-legales.html" target="_blank">Comment mes données sont utilisées</a></label></p><p class="erreur" id="err-rgpd" hidden></p>';
    }
    h += '<div class="actions">' + (etat.etape > 0 ? '<button type="button" class="btn second" data-prec>Retour</button>' : '') +
      '<button type="button" class="btn" data-suiv>' + (etat.etape === ETAPES.length - 1 ? 'Envoyer ma demande' : 'Continuer') + '</button></div>';
    zone.innerHTML = h;
  }

  function lire() {
    zone.querySelectorAll('input, select, textarea').forEach(function (c) {
      if (c.type === 'radio') { if (c.checked) etat[c.name === 'session' ? 'sessionId' : c.name] = c.value; }
      else if (c.type === 'checkbox') etat[c.name] = c.checked;
      else if (c.name === 'formation') { if (etat.formationId !== c.value) { etat.formationId = c.value; etat.sessionId = ''; } }
      else etat[c.name] = c.value.trim();
    });
  }

  function erreur(id, msg) { var p = document.getElementById('err-' + id); if (p) { p.textContent = msg; p.hidden = false; } var c = document.getElementById('i-' + id) || zone.querySelector('[name=' + id + ']'); if (c) { c.setAttribute('aria-invalid', 'true'); } return c; }

  function valider() {
    var premier = null;
    function ko(id, msg) { var c = erreur(id, msg); if (!premier) premier = c; }
    if (etat.etape === 0) { if (!etat.formationId) ko('formation', 'Choisissez une formation.'); else if (!etat.sessionId) ko('session', 'Choisissez une date, ou « aucune date ne me convient ».'); }
    if (etat.etape === 1) { if (!etat.profil) ko('profil', 'Indiquez votre situation.'); else if (etat.profil === 'salarie' && !etat.entreprise) ko('entreprise', 'Le nom de l\'employeur est nécessaire pour la convention.'); }
    if (etat.etape === 2) {
      if (!etat.prenom) ko('prenom', 'Indiquez votre prénom.');
      if (!etat.nom) ko('nom', 'Indiquez votre nom.');
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(etat.email)) ko('email', 'Cette adresse e-mail n\'est pas complète (exemple : prenom@mail.fr).');
      if (etat.tel.replace(/\D/g, '').length < 10) ko('tel', 'Le numéro doit avoir 10 chiffres.');
    }
    if (etat.etape === 3 && !etat.niveau) ko('niveau', 'Choisissez votre niveau.');
    if (etat.etape === 4 && !etat.rgpd) ko('rgpd', 'Cochez la case pour envoyer la demande.');
    if (premier) premier.focus();
    return !premier;
  }

  function envoyer() {
    var id = 'st' + Date.now();
    var avancement = {}; I.ETAPES.forEach(function (x, i) { avancement[x.id] = i === 0; });
    var docs = {}; I.DOCUMENTS.forEach(function (d) { docs[d.id] = d.id === 'recueil' ? 'pret' : 'a_faire'; });
    var sess = etat.sessionId === 'plus-tard' ? null : etat.sessionId;
    db.stagiaires.push({ id: id, prenom: etat.prenom, nom: etat.nom, profil: etat.profil, sessionId: null, sessionSouhaitee: sess,
      formationId: etat.formationId, email: etat.email, tel: etat.tel, entreprise: etat.entreprise || null,
      financeur: etat.profil === 'salarie' ? (etat.opco || 'OPCO à identifier') : etat.profil === 'demandeur' ? 'France Travail (POEI)' : 'À étudier',
      recruteur: etat.recruteur || null, avancement: avancement, documents: docs,
      handicap: etat.amenagement ? etat.besoinAmenagement || 'Aménagement demandé, à préciser' : '',
      niveau: etat.niveau, attentes: etat.attentes, emargements: {}, evaluations: {},
      messages: [{ de: 'INESA', t: new Date().toISOString().slice(0, 16), txt: 'Bonjour ' + etat.prenom + ', votre demande est bien arrivée. Sihem vous appelle sous deux jours ouvrés pour l\'entretien.' }] });
    db.demandes.unshift({ id: 'd' + Date.now(), date: I.AUJOURDHUI, prenom: etat.prenom, nom: etat.nom, email: etat.email, tel: etat.tel, profil: etat.profil,
      formationId: etat.formationId, sessionId: sess, entreprise: etat.entreprise || etat.recruteur, siret: etat.siret,
      financeur: etat.profil === 'salarie' ? (etat.opco || 'OPCO à identifier') : I.PROFILS[etat.profil].financement.split(',')[0],
      besoins: etat.attentes, handicap: etat.amenagement ? etat.besoinAmenagement || 'Oui' : '', statut: 'a_traiter', stagiaireId: id });
    db.journal.unshift({ t: new Date().toISOString().slice(0, 16), qui: 'Site', quoi: 'Nouvelle demande d\'inscription : ' + etat.prenom + ' ' + etat.nom + ' (' + I.formation(etat.formationId).titre + ')' });
    db.compte = { stagiaireId: id };
    I.enregistrer(db);
    zone.innerHTML = '<div class="encart ok" tabindex="-1" id="fin"><h2 style="margin-top:0">Demande envoyée</h2><p>Merci ' + e(etat.prenom) + '. Un e-mail de confirmation part à ' + e(etat.email) + ' avec le lien de votre espace stagiaire.</p><p>Sihem vous appelle sous deux jours ouvrés pour l\'entretien.</p></div>' +
      '<div class="actions"><a class="btn" href="espace/">Ouvrir mon espace stagiaire</a><a class="btn second" href="formations.html">Retour aux formations</a></div>';
    document.getElementById('fin').focus();
  }

  zone.addEventListener('click', function (ev) {
    if (ev.target.closest('[data-prec]')) { lire(); etat.etape--; vue(); zone.querySelector('h2').setAttribute('tabindex', '-1'); zone.querySelector('h2').focus(); }
    if (ev.target.closest('[data-suiv]')) {
      lire();
      if (!valider()) return;
      if (etat.etape === ETAPES.length - 1) { envoyer(); return; }
      etat.etape++; vue();
      var h2 = zone.querySelector('h2'); h2.setAttribute('tabindex', '-1'); h2.focus();
    }
  });
  zone.addEventListener('change', function (ev) {
    if (ev.target.name === 'formation' || ev.target.name === 'profil') { lire(); vue(); var c = zone.querySelector('[name=' + ev.target.name + ']' + (ev.target.type === 'radio' ? ':checked' : '')); if (c) c.focus(); }
    if (ev.target.name === 'amenagement') document.getElementById('bloc-amen').hidden = !ev.target.checked;
  });
  vue();
})();
