/* Génération des PDF sur le poste (jsPDF). Mise en page INESA. */
(function () {
  'use strict';
  var I = window.INESA;
  var ENCRE = [20, 33, 61], GRIS = [85, 98, 116], TRAIT = [211, 218, 226];

  function net(t) { return String(t == null ? '' : t).replace(/[\u202f\u00a0]/g, ' ').replace(/[’]/g, "'"); }
  function hex(c) { return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]; }

  function base(titre, sousTitre, couleur) {
    var doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' });
    var cols = Object.keys(I.DOMAINES).map(function (k) { return hex(I.DOMAINES[k].couleur); });
    cols.forEach(function (c, i) { doc.setFillColor(c[0], c[1], c[2]); doc.rect(i * 35, 0, 35, 3, 'F'); });
    var px = [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]];
    px.forEach(function (p, i) { var c = cols[i]; doc.setFillColor(c[0], c[1], c[2]); doc.circle(20 + p[0] * 3.6, 16 + p[1] * 3.6, 1.3, 'F'); });
    doc.setFont('helvetica', 'bold'); doc.setFontSize(20); doc.setTextColor.apply(doc, ENCRE); doc.text('INESA', 31, 20.5);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor.apply(doc, GRIS);
    doc.text(['13 rue Paradis, Marseille', '06 09 35 45 05 · contact@inesaformation.fr', 'SIREN 903 226 819 · NDA 93132096513'], 190, 13, { align: 'right' });
    doc.setDrawColor.apply(doc, ENCRE); doc.setLineWidth(.8); doc.line(20, 28, 190, 28);
    var c = couleur ? hex(couleur) : ENCRE;
    doc.setFillColor(c[0], c[1], c[2]); doc.rect(20, 36, 3, sousTitre ? 14 : 9, 'F');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(19); doc.setTextColor.apply(doc, ENCRE); doc.text(net(titre), 27, 42.5);
    if (sousTitre) { doc.setFont('helvetica', 'normal'); doc.setFontSize(10.5); doc.setTextColor.apply(doc, GRIS); doc.text(net(sousTitre), 27, 49); }
    doc.y = sousTitre ? 62 : 56;
    return doc;
  }
  function para(doc, t, opt) {
    opt = opt || {};
    doc.setFont('helvetica', opt.gras ? 'bold' : 'normal'); doc.setFontSize(opt.taille || 10.5); doc.setTextColor.apply(doc, opt.gris ? GRIS : ENCRE);
    var l = doc.splitTextToSize(net(t), 170); doc.text(l, 20, doc.y); doc.y += l.length * (opt.taille || 10.5) * .43 + (opt.apres == null ? 3 : opt.apres);
  }
  function titre2(doc, t) { doc.y += 2; para(doc, t, { gras: true, taille: 12, apres: 1.5 }); }
  function tableau(doc, lignes, larg) {
    larg = larg || [55, 115];
    doc.setFontSize(10); doc.setLineWidth(.2); doc.setDrawColor.apply(doc, TRAIT);
    lignes.forEach(function (l, i) {
      var cellules = l.map(function (c, k) { return doc.splitTextToSize(net(c), larg[k] - 4); });
      var h = Math.max.apply(null, cellules.map(function (c) { return c.length; })) * 4.6 + 3.4;
      var x = 20;
      cellules.forEach(function (c, k) {
        if (k === 0 && larg.length === 2) { doc.setFillColor(243, 245, 248); doc.rect(x, doc.y, larg[k], h, 'F'); }
        if (l.entete) { doc.setFillColor.apply(doc, ENCRE); doc.rect(x, doc.y, larg[k], h, 'F'); doc.setTextColor(255, 255, 255); }
        else doc.setTextColor.apply(doc, ENCRE);
        doc.setFont('helvetica', (k === 0 && larg.length === 2) || l.entete || l.total ? 'bold' : 'normal');
        doc.rect(x, doc.y, larg[k], h);
        doc.text(c, l.droite && k > 0 ? x + larg[k] - 2 : x + 2, doc.y + 5, l.droite && k > 0 ? { align: 'right' } : undefined);
        x += larg[k];
      });
      doc.y += h;
    });
    doc.y += 7;
  }
  function pied(doc, note) {
    var n = doc.getNumberOfPages();
    for (var p = 1; p <= n; p++) {
      doc.setPage(p); doc.setDrawColor.apply(doc, TRAIT); doc.line(20, 282, 190, 282);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor.apply(doc, GRIS);
      doc.text(note || 'Document de démonstration généré sur le poste INESA. Le document réel suit le modèle Word d\'INESA.', 20, 287);
      doc.text(p + ' / ' + n, 190, 287, { align: 'right' });
    }
  }

  function trouver(db, req) {
    var st = db.stagiaires.filter(function (s) { return s.id === req.stagiaireId; })[0];
    var se = db.sessions.filter(function (s) { return s.id === (req.sessionId || (st && (st.sessionId || st.sessionSouhaitee))); })[0];
    var f = I.formation(se ? se.formationId : (st && st.formationId) || req.formationId || 'conflits');
    return { st: st, se: se, f: f };
  }

  function generer(req, db) {
    var o = trouver(db, req), st = o.st, se = o.se, f = o.f, coul = I.DOMAINES[f.domaine].couleur, doc, nom;
    var qui = st ? st.prenom + ' ' + st.nom : 'Stagiaire';
    var lieu = se ? se.salle + ', 13 rue Paradis, Marseille' : 'à définir';
    switch (req.doc) {
      case 'convocation':
        doc = base('Convocation', f.titre, coul);
        para(doc, 'Marseille, le ' + I.dateLongue(I.AUJOURDHUI), { gris: true, apres: 6 });
        para(doc, 'Bonjour ' + qui + ',');
        para(doc, 'Vous êtes attendu(e) à la formation « ' + f.titre + ' ».', { apres: 5 });
        tableau(doc, [['Dates', se ? I.periode(se) : 'à définir'], ['Horaires', se ? se.horaires : ''], ['Lieu', lieu], ['Formateur', se ? I.formateur(se.formateurId).nom : ''], ['À apporter', 'Une pièce d\'identité, de quoi prendre des notes']]);
        if (st && st.handicap) para(doc, 'Aménagement prévu : ' + st.handicap + '.');
        para(doc, 'Vous signerez votre présence chaque demi-journée, depuis votre espace stagiaire ou sur papier. En cas d\'empêchement, prévenez-nous au 06 09 35 45 05.');
        doc.y += 10; para(doc, 'Sihem Kadaoui, présidente', { gras: true });
        nom = 'convocation-' + (st ? st.nom : 'stagiaire');
        break;
      case 'attestation':
        doc = base('Attestation de fin de formation', f.titre, coul);
        para(doc, 'INESA atteste que ' + qui + ' a suivi la formation « ' + f.titre + ' », ' + (se ? I.periode(se) : '') + ', d\'une durée de ' + f.heures + ' heures.', { apres: 6 });
        titre2(doc, 'Résultats de l\'évaluation des acquis');
        var ha = ['Objectif', 'Résultat']; ha.entete = true;
        tableau(doc, [ha].concat(f.objectifs.map(function (x) { return [x, 'Acquis']; })), [140, 30]);
        doc.y += 8; para(doc, 'Fait à Marseille, le ' + I.dateLongue(I.AUJOURDHUI) + '.'); para(doc, 'Sihem Kadaoui, présidente', { gras: true });
        nom = 'attestation-' + (st ? st.nom : 'stagiaire');
        break;
      case 'emargement':
        doc = base('Feuille d\'émargement', f.titre + (se ? ', ' + I.periode(se) : ''), coul);
        var ins = se ? I.inscrits(db, se.id) : [];
        (se ? se.jours : []).forEach(function (j) {
          if (doc.y > 240) { doc.addPage(); doc.y = 20; }
          titre2(doc, I.dateLongue(j).replace(/^./, function (x) { return x.toUpperCase(); }));
          var h = ['Stagiaire', 'Matin', 'Après-midi']; h.entete = true;
          tableau(doc, [h].concat(ins.map(function (x) { return [x.prenom + ' ' + x.nom, x.emargements[j + '-am'] ? 'Signé ' + x.emargements[j + '-am'].slice(11, 16) : '', x.emargements[j + '-pm'] ? 'Signé ' + x.emargements[j + '-pm'].slice(11, 16) : '']; })).concat([['Formateur : ' + I.formateur(se.formateurId).nom, '', '']]), [80, 45, 45]);
        });
        nom = 'emargement-' + f.id + (se ? '-' + se.debut : '');
        break;
      case 'facture':
        var fa = db.factures.filter(function (x) { return x.id === req.factureId; })[0] || db.factures[db.factures.length - 1];
        doc = base('Facture ' + fa.id, 'Émise le ' + I.dateLongue(fa.date), '#B23A48');
        para(doc, 'Client : ' + fa.client, { gras: true, apres: 5 });
        var hd = ['Désignation', 'Montant HT']; hd.entete = true;
        var t1 = ['TVA', I.euros(fa.tva)]; t1.droite = true; var t2 = ['Total à payer', I.euros(fa.ht + fa.tva)]; t2.droite = true; t2.total = true;
        var l1 = [fa.objet, I.euros(fa.ht)]; l1.droite = true;
        tableau(doc, [hd, l1, t1, t2], [130, 40]);
        para(doc, fa.tva ? 'TVA 20 %.' : 'TVA non applicable, article 261-4-4° a du CGI.', { gris: true });
        para(doc, 'À régler avant le ' + I.dateLongue(fa.echeance) + ' par virement. Pénalités de retard : trois fois le taux d\'intérêt légal. Indemnité forfaitaire pour frais de recouvrement : 40 €.', { gris: true });
        nom = 'facture-' + fa.id;
        break;
      default:
        doc = base('Demande reçue du téléphone', 'Test de la liaison appli, serveur et poste', '#14213D');
        para(doc, 'Cette page a été fabriquée sur ce PC, à la demande envoyée depuis l\'appli INESA.', { apres: 5 });
        tableau(doc, [['Demande', req.libelle || 'Test'], ['Envoyée le', new Date(req.t || Date.now()).toLocaleString('fr-FR')], ['Reçue le', new Date().toLocaleString('fr-FR')], ['Chemin', 'Téléphone > serveur INESA > poste du bureau']]);
        para(doc, 'Dans la version réelle, l\'extension installée sur le PC reçoit la demande, remplit le modèle Word, enregistre le PDF dans le dossier du stagiaire et l\'ouvre si vous le voulez.', { gris: true });
        nom = 'test-liaison';
    }
    pied(doc);
    var fichier = nom.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9-]+/g, '-') + '.pdf';
    return { doc: doc, fichier: fichier, pages: doc.getNumberOfPages() };
  }

  window.INESA_PDF = { generer: generer };
})();
