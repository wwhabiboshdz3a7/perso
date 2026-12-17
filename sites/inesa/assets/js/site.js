(function () {
  'use strict';
  var I = window.INESA, e = I.echapper;
  var db = I.charger();

  function sessionsOuvertes(formationId) {
    return db.sessions
      .filter(function (s) { return s.statut !== 'annulee' && s.debut >= I.AUJOURDHUI && (!formationId || s.formationId === formationId); })
      .sort(function (a, b) { return a.debut < b.debut ? -1 : 1; });
  }
  function placesRestantes(s) { return s.places - I.inscrits(db, s.id).length; }
  function txtPlaces(s) {
    var n = placesRestantes(s);
    if (n <= 0) return '<span class="places peu">Complet, liste d\'attente</span>';
    return '<span class="places' + (n <= 2 ? ' peu' : '') + '">' + n + ' place' + (n > 1 ? 's' : '') + ' restante' + (n > 1 ? 's' : '') + '</span>';
  }
  function pastille(f) { var d = I.DOMAINES[f.domaine]; return '<span class="ligne-pastille" style="background:' + d.couleur + '" aria-hidden="true">' + d.ligne + '</span>'; }

  // Listes de sessions
  document.querySelectorAll('[data-sessions]').forEach(function (ul) {
    var max = parseInt(ul.getAttribute('data-sessions'), 10) || 50;
    if (ul.closest('#sessions') && location.pathname.indexOf('formations') > -1) max = 100;
    var liste = sessionsOuvertes().slice(0, max);
    if (!liste.length) { ul.innerHTML = '<li class="discret" style="padding:1rem 0">Aucune session programmée pour l\'instant. Appelez-nous pour connaître les prochaines dates.</li>'; return; }
    ul.innerHTML = liste.map(function (s) {
      var f = I.formation(s.formationId);
      return '<li class="session"><p class="quand" style="margin:0">' + I.dateCourte(s.debut) + '<small>' + (s.jours.length > 1 ? s.jours.length + ' jours, jusqu\'au ' + I.dateCourte(s.fin) : '1 jour') + '</small></p>' +
        '<div><h3>' + pastille(f) + '<a href="formation.html?id=' + f.id + '">' + e(f.titre) + '</a></h3><p class="infos">' + e(s.salle) + ' · ' + e(s.horaires) + '</p></div>' +
        '<div>' + txtPlaces(s) + '<br><a href="inscription.html?session=' + s.id + '" style="font-size:.95rem">S\'inscrire</a></div></li>';
    }).join('');
  });

  // Prochaine date dans le catalogue
  document.querySelectorAll('[data-prochaine]').forEach(function (p) {
    var s = sessionsOuvertes(p.getAttribute('data-prochaine'))[0];
    p.textContent = s ? 'Prochaine session : ' + I.dateCourte(s.debut) : 'Date sur demande';
  });

  // Filtres du catalogue
  var filtres = document.querySelectorAll('.filtre');
  filtres.forEach(function (b) {
    b.addEventListener('click', function () {
      var v = b.getAttribute('data-filtre');
      filtres.forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      document.querySelectorAll('.ligne-groupe').forEach(function (g) { g.hidden = v !== 'tout' && g.getAttribute('data-domaine') !== v; });
    });
  });

  // Fiche formation
  var fiche = document.getElementById('fiche');
  if (fiche) {
    var id = new URLSearchParams(location.search).get('id');
    var f = I.formation(id);
    if (!f) {
      fiche.innerHTML = '<p class="fil"><a href="formations.html">Formations</a></p><h1>Formation introuvable</h1><p>Le lien est peut-être ancien. <a href="formations.html">Voir toutes les formations</a>.</p>';
    } else {
      var d = I.DOMAINES[f.domaine];
      document.title = f.titre + ', INESA Marseille';
      var ss = sessionsOuvertes(f.id);
      fiche.style.setProperty('--c', d.couleur);
      fiche.innerHTML =
        '<p class="fil"><a href="formations.html">Formations</a> / ' + e(d.nom) + '</p>' +
        '<header class="fiche-tete"><p class="domaine">' + pastille(f) + 'Ligne ' + d.ligne + ', ' + e(d.nom) + '</p><h1>' + e(f.titre) + '</h1></header>' +
        '<div class="fiche-grille"><div class="contenu">' +
          '<dl class="infos-cles">' +
            '<dt>Durée</dt><dd>' + (f.vae ? 'Individuelle, fixée à l\'entretien de faisabilité (environ ' + f.heures + ' h)' : f.heures + ' heures sur ' + f.jours + ' jour' + (f.jours > 1 ? 's' : '') + ' (indicatif)') + '</dd>' +
            '<dt>Pour qui</dt><dd>' + e(f.public) + '</dd>' +
            '<dt>Prérequis</dt><dd>' + e(f.prerequis) + '</dd>' +
            '<dt>Lieu</dt><dd>Marseille, en petit groupe' + (f.domaine === 'entreprise' || f.vae ? ', ou à distance' : '') + '</dd>' +
            '<dt>Prix</dt><dd>Sur devis, selon le financement</dd>' +
          '</dl>' +
          '<h2>Ce que vous saurez faire</h2><ul>' + f.objectifs.map(function (o) { return '<li>' + e(o) + '</li>'; }).join('') + '</ul>' +
          '<h2>Programme</h2><ul>' + f.programme.map(function (o) { return '<li>' + e(o) + '</li>'; }).join('') + '</ul>' +
          '<h2>Comment on vous évalue</h2><p>Un test de positionnement avant la formation, des exercices pendant, une évaluation des acquis à la fin. Vous recevez une attestation qui indique ce que vous avez appris.</p>' +
          '<h2>Accessibilité</h2><p>Formation ouverte aux personnes en situation de handicap. Les aménagements sont étudiés avant l\'inscription avec la référente handicap. <a href="accessibilite.html">En savoir plus</a>.</p>' +
        '</div><aside aria-labelledby="dates-t"><h2 id="dates-t">' + (ss.length ? 'Prochaines dates' : 'Pas encore de date') + '</h2>' +
          (ss.length ? '<ul class="choix-session">' + ss.map(function (s) { return '<li><strong>' + I.periode(s) + '</strong><br>' + e(s.salle) + '<br>' + txtPlaces(s) + '</li>'; }).join('') + '</ul>'
                     : '<p>On ouvre une session dès qu\'il y a assez de demandes. Laissez la vôtre, on vous prévient.</p>') +
          '<a class="btn" style="width:100%" href="inscription.html?formation=' + f.id + '">' + (f.vae ? 'Demander un entretien' : 'S\'inscrire') + '</a>' +
          '<p class="discret" style="margin:.8rem 0 0">Une question ? 06 09 35 45 05</p></aside></div>';
    }
  }

  // Orientation financement
  var or = document.getElementById('orientation');
  if (or) {
    or.innerHTML =
      '<h2 style="font-size:1.4rem">Quel financement pour moi ?</h2>' +
      '<fieldset class="champ"><legend>1. Aujourd\'hui, vous êtes…</legend><div class="options">' +
        [['salarie', 'Salarié', 'En CDI, CDD ou intérim'], ['demandeur', 'Demandeur d\'emploi', 'Inscrit à France Travail'], ['independant', 'Indépendant', 'Auto-entrepreneur, gérant, profession libérale'], ['vae', 'Je vise un diplôme par la VAE', 'Sécurité privée']].map(function (o) {
          return '<label class="option"><input type="radio" name="o-statut" value="' + o[0] + '"><div><strong>' + o[1] + '</strong><span>' + o[2] + '</span></div></label>';
        }).join('') + '</div></fieldset>' +
      '<fieldset class="champ" id="o-q2" hidden><legend>2. Une entreprise est-elle prête à vous embaucher après la formation ?</legend><div class="options"><label class="option"><input type="radio" name="o-emb" value="oui"><div><strong>Oui</strong></div></label><label class="option"><input type="radio" name="o-emb" value="non"><div><strong>Pas encore</strong></div></label></div></fieldset>' +
      '<div class="reponse" id="o-rep" role="status" aria-live="polite"></div>';
    var rep = or.querySelector('#o-rep'), q2 = or.querySelector('#o-q2');
    function maj() {
      var st = (or.querySelector('input[name=o-statut]:checked') || {}).value;
      var emb = (or.querySelector('input[name=o-emb]:checked') || {}).value;
      q2.hidden = st !== 'demandeur';
      var t = '';
      if (st === 'salarie') t = '<strong>Plan de développement des compétences.</strong> Votre employeur fait la demande à son OPCO. On lui prépare la convention, le programme et le devis : il n\'a qu\'à les transmettre.';
      if (st === 'demandeur' && emb === 'oui') t = '<strong>POEI.</strong> L\'entreprise dépose une offre auprès de France Travail, qui finance la formation avant l\'embauche. On s\'occupe du programme avec l\'entreprise.';
      if (st === 'demandeur' && emb === 'non') t = '<strong>À étudier avec votre conseiller France Travail.</strong> Appelez-nous avant : on vous dit quelles pièces lui apporter.';
      if (st === 'independant') t = '<strong>Parcours individualisé.</strong> Selon votre statut, votre fonds d\'assurance formation (FAF, AGEFICE…) peut prendre en charge une partie. On fait la demande avec vous.';
      if (st === 'vae') t = '<strong>CPF, France Travail, employeur ou OPCO.</strong> Le montant est chiffré après l\'entretien de faisabilité. Le CPF sera possible quand l\'extension Qualiopi VAE d\'INESA sera obtenue.';
      rep.innerHTML = t ? '<div class="encart ok"><p>' + t + '</p></div><a class="btn" href="inscription.html?profil=' + st + '">Commencer mon inscription</a>' : '';
    }
    or.addEventListener('change', maj);
  }

  // Formulaire de contact (démo : rien n'est envoyé)
  var fc = document.getElementById('form-contact');
  if (fc) {
    fc.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var manque = Array.prototype.filter.call(fc.querySelectorAll('[required]'), function (c) { var ko = c.type === 'checkbox' ? !c.checked : !c.value.trim(); c.setAttribute('aria-invalid', ko ? 'true' : 'false'); return ko; });
      var r = document.getElementById('contact-retour');
      if (manque.length) { r.innerHTML = '<p class="erreur">Il manque ' + manque.length + ' champ' + (manque.length > 1 ? 's' : '') + ' obligatoire' + (manque.length > 1 ? 's' : '') + '.</p>'; manque[0].focus(); return; }
      db.journal.unshift({ t: new Date().toISOString().slice(0, 16), qui: 'Site', quoi: 'Message de contact : ' + fc.nom.value + ' (' + fc.sujet.value + ')' });
      I.enregistrer(db);
      fc.reset();
      r.innerHTML = '<div class="encart ok"><p>Message envoyé. On vous répond sous deux jours ouvrés.</p></div>';
    });
  }
})();
