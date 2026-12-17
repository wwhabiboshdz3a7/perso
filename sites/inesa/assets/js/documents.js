/* Aperçu des documents de formation, remplis à partir de la base.
   En vrai, le texte vient des modèles Word d'INESA : ici ce sont des modèles de démonstration. */
(function () {
  'use strict';
  var I = window.INESA, e = I.echapper;

  var TARIF_HEURE = { sante: 32, proprete: 22, boucherie: 35, conflits: 40, entreprise: 38, vae: 60 };

  function prix(f) { return f.heures * (TARIF_HEURE[f.domaine] || 30); }

  function entete(titre, ref) {
    return '<header class="doc-tete"><div><strong class="doc-logo">INESA</strong><br>13 rue Paradis, Marseille<br>06 09 35 45 05 · contact@inesaformation.fr<br>SIREN 903 226 819 · NDA 93132096513</div><div class="doc-ref">' + e(ref || '') + '</div></header><h1 class="doc-titre">' + titre + '</h1>';
  }
  function pied() { return '<footer class="doc-pied">Modèle de démonstration. Le document réel est produit à partir du modèle Word validé par INESA.</footer>'; }

  function rendre(docId, st, db) {
    var s = db.sessions.filter(function (x) { return x.id === (st.sessionId || st.sessionSouhaitee); })[0];
    var f = I.formation(s ? s.formationId : st.formationId);
    var nom = st.prenom + ' ' + st.nom;
    var dates = s ? I.periode(s) : 'à définir';
    var lieu = s ? s.salle + ', 13 rue Paradis, Marseille' : 'à définir';
    var h = '';
    switch (docId) {
      case 'convocation':
        h = entete('Convocation', 'Marseille, le ' + I.dateLongue(I.AUJOURDHUI)) +
          '<p>' + e(nom) + ',</p><p>Vous êtes attendu(e) à la formation <strong>' + e(f.titre) + '</strong>.</p>' +
          '<table class="doc-table"><tr><th>Dates</th><td>' + dates + '</td></tr><tr><th>Horaires</th><td>' + (s ? s.horaires : '') + '</td></tr><tr><th>Lieu</th><td>' + e(lieu) + '</td></tr><tr><th>Formateur</th><td>' + e(s ? I.formateur(s.formateurId).nom : '') + '</td></tr><tr><th>À apporter</th><td>Une pièce d\'identité, de quoi prendre des notes</td></tr></table>' +
          '<p>Vous signerez une feuille de présence chaque demi-journée, depuis votre espace stagiaire ou sur papier.</p>' +
          (st.handicap ? '<p>Aménagement prévu : ' + e(st.handicap) + '.</p>' : '') +
          '<p>En cas d\'empêchement, prévenez-nous au plus tôt au 06 09 35 45 05.</p><p class="doc-signature">Sihem Kadaoui, présidente</p>';
        break;
      case 'convention':
        var payeur = st.entreprise || st.recruteur || nom;
        h = entete('Convention de formation professionnelle', 'N° CONV-' + (s ? s.debut.replace(/-/g, '') : '') + '-' + st.id.toUpperCase()) +
          '<p class="doc-petit">Articles L6353-1 et D6353-1 du Code du travail</p>' +
          '<p><strong>Entre</strong> INESA, organisme de formation, et <strong>' + e(payeur) + '</strong>' + (st.entreprise ? ', pour le compte de son salarié ' + e(nom) : '') + '.</p>' +
          '<h2>Article 1. Objet</h2><p>Action de formation : <strong>' + e(f.titre) + '</strong>.</p>' +
          '<h2>Article 2. Objectifs et contenu</h2><ul>' + f.objectifs.map(function (o) { return '<li>' + e(o) + '</li>'; }).join('') + '</ul><p>Programme détaillé en annexe.</p>' +
          '<h2>Article 3. Organisation</h2><table class="doc-table"><tr><th>Durée</th><td>' + f.heures + ' heures</td></tr><tr><th>Dates</th><td>' + dates + '</td></tr><tr><th>Lieu</th><td>' + e(lieu) + '</td></tr><tr><th>Effectif</th><td>1 stagiaire</td></tr><tr><th>Évaluation</th><td>Positionnement, évaluation des acquis, attestation de fin de formation</td></tr></table>' +
          '<h2>Article 4. Prix</h2><table class="doc-table"><tr><th>Coût pédagogique</th><td>' + I.euros(prix(f)) + ' (tarif d\'exemple)</td></tr><tr><th>TVA</th><td>Exonération, article 261-4-4° a du CGI</td></tr><tr><th>Financeur</th><td>' + e(st.financeur || '') + '</td></tr></table>' +
          '<h2>Article 5. Dédit et abandon</h2><p>[Clause reprise du modèle INESA.]</p>' +
          '<div class="doc-deux"><p>Pour INESA<br><br>Sihem Kadaoui</p><p>Pour ' + e(payeur) + '<br><br>' + (st.documents.convention === 'signe' ? '<em>Signé électroniquement</em>' : '……………………') + '</p></div>';
        break;
      case 'programme':
      case 'deroule':
        h = entete(docId === 'programme' ? 'Programme de formation' : 'Déroulé pédagogique', f.titre) +
          '<table class="doc-table"><tr><th>Public</th><td>' + e(f.public) + '</td></tr><tr><th>Prérequis</th><td>' + e(f.prerequis) + '</td></tr><tr><th>Durée</th><td>' + f.heures + ' h</td></tr><tr><th>Accessibilité</th><td>Référente handicap : Sihem Kadaoui</td></tr></table>' +
          '<h2>Objectifs</h2><ul>' + f.objectifs.map(function (o) { return '<li>' + e(o) + '</li>'; }).join('') + '</ul>' +
          '<h2>Contenu</h2><ol>' + f.programme.map(function (o) { return '<li>' + e(o) + '</li>'; }).join('') + '</ol>' +
          '<h2>Méthodes et évaluation</h2><p>Apports courts, mises en situation, études de cas. Test de positionnement, évaluation des acquis en fin de formation, questionnaire de satisfaction.</p>';
        break;
      case 'attestation':
        h = entete('Attestation de fin de formation', '') +
          '<p>INESA atteste que <strong>' + e(nom) + '</strong> a suivi la formation <strong>' + e(f.titre) + '</strong>, ' + dates + ', d\'une durée de ' + f.heures + ' heures.</p>' +
          '<h2>Objectifs et résultats de l\'évaluation des acquis</h2><table class="doc-table">' + f.objectifs.map(function (o) { return '<tr><td>' + e(o) + '</td><td>Acquis</td></tr>'; }).join('') + '</table>' +
          '<p class="doc-signature">Fait à Marseille. Sihem Kadaoui, présidente</p>';
        break;
      case 'devis':
        h = entete('Devis', 'D-' + st.id.toUpperCase()) +
          '<p>Client : <strong>' + e(st.entreprise || st.recruteur || nom) + '</strong></p>' +
          '<table class="doc-table"><tr><th>Désignation</th><th>Quantité</th><th>Montant</th></tr><tr><td>' + e(f.titre) + ' (' + f.heures + ' h), ' + e(nom) + '</td><td>1</td><td>' + I.euros(prix(f)) + '</td></tr><tr><th colspan="2">Total net</th><th>' + I.euros(prix(f)) + '</th></tr></table>' +
          '<p class="doc-petit">TVA non applicable, article 261-4-4° a du CGI. Devis valable 30 jours. Tarif d\'exemple.</p>';
        break;
      default:
        var d = I.DOCUMENTS.filter(function (x) { return x.id === docId; })[0];
        h = entete(d ? d.nom : 'Document', f.titre) + '<p>Stagiaire : <strong>' + e(nom) + '</strong></p>' +
          (docId === 'recueil' ? '<table class="doc-table"><tr><th>Situation</th><td>' + e((I.PROFILS[st.profil] || {}).nom || '') + '</td></tr><tr><th>Niveau déclaré</th><td>' + e(st.niveau || 'à compléter en entretien') + '</td></tr><tr><th>Attentes</th><td>' + e(st.attentes || 'à compléter en entretien') + '</td></tr><tr><th>Aménagement</th><td>' + e(st.handicap || 'aucun') + '</td></tr></table>' : '') +
          (docId === 'positionnement' ? '<p>Résultat : ' + (st.evaluations && st.evaluations.positionnement ? st.evaluations.positionnement.score + ' / ' + st.evaluations.positionnement.total : 'test pas encore passé') + '</p>' : '') +
          (docId === 'planning' && s ? '<table class="doc-table">' + s.jours.map(function (j) { return '<tr><td>' + I.dateLongue(j) + '</td><td>' + s.horaires + '</td></tr>'; }).join('') + '</table>' : '') +
          '<p>[Contenu repris du modèle INESA.]</p>';
    }
    return '<article class="doc">' + h + pied() + '</article>';
  }

  window.INESA_DOCS = { rendre: rendre, prix: prix, TARIF_HEURE: TARIF_HEURE };
})();
