/* INESA, données de démonstration.
   Tout est fictif sauf l'offre de formation (titres repris du site actuel).
   Durées, dates, formateurs et stagiaires sont des exemples à remplacer. */
(function () {
  'use strict';

  var CLE = 'inesa-demo-v1';

  var DOMAINES = {
    sante:      { nom: 'Santé et bien-être',     couleur: '#7B3FA0', ligne: 'S' },
    proprete:   { nom: 'Propreté et hygiène',    couleur: '#0A6FA6', ligne: 'P' },
    boucherie:  { nom: 'Métiers de la boucherie', couleur: '#C8372D', ligne: 'B' },
    conflits:   { nom: 'Gestion des conflits',   couleur: '#E9A800', ligne: 'G' },
    entreprise: { nom: 'Entrepreneuriat',        couleur: '#1F8A4C', ligne: 'E' },
    vae:        { nom: 'VAE sécurité privée',    couleur: '#E2611B', ligne: 'V' }
  };

  var PROFILS = {
    salarie:     { nom: 'Salarié', financement: 'Plan de développement des compétences, avec l\'OPCO de votre employeur' },
    demandeur:   { nom: 'Demandeur d\'emploi', financement: 'POEI, montée avec France Travail et l\'entreprise qui recrute' },
    independant: { nom: 'Indépendant ou auto-entrepreneur', financement: 'Parcours individualisé, financement étudié selon votre statut (FAF, AGEFICE, fonds propres)' },
    vae:         { nom: 'Candidat à la VAE', financement: 'CPF, France Travail, employeur ou OPCO, chiffré après l\'entretien de faisabilité' }
  };

  var FORMATIONS = [
    { id: 'art-therapie-initiation', domaine: 'sante', titre: 'Initiation à l\'art-thérapie', heures: 21, jours: 3,
      public: 'Professionnels de l\'accompagnement, du soin ou de l\'animation', prerequis: 'Aucun',
      objectifs: ['Situer l\'art-thérapie par rapport aux autres approches d\'accompagnement', 'Conduire un atelier court avec un support (dessin, collage, terre)', 'Repérer ce qui relève du soin et ce qui n\'en relève pas'],
      programme: ['Jour 1 : histoire, cadre et éthique', 'Jour 2 : médiations artistiques, mise en pratique en petits groupes', 'Jour 3 : préparer et animer un atelier, retours croisés'] },
    { id: 'art-therapie-approfondissement', domaine: 'sante', titre: 'Approfondissement en art-thérapie', heures: 35, jours: 5,
      public: 'Personnes ayant suivi l\'initiation ou justifiant d\'une pratique', prerequis: 'Initiation ou expérience équivalente',
      objectifs: ['Construire un protocole sur plusieurs séances', 'Adapter les médiations à un public précis', 'Rédiger un compte rendu de séance'],
      programme: ['Jours 1 et 2 : protocoles et objectifs', 'Jours 3 et 4 : études de cas, publics fragiles', 'Jour 5 : présentation d\'un projet d\'atelier'] },
    { id: 'pnl-pro', domaine: 'sante', titre: 'Adapter la PNL à son environnement professionnel', heures: 14, jours: 2,
      public: 'Managers, commerciaux, professionnels de l\'accueil', prerequis: 'Aucun',
      objectifs: ['Mieux écouter et reformuler', 'Ajuster sa communication à son interlocuteur', 'Préparer un entretien difficile'],
      programme: ['Jour 1 : écoute, reformulation, observation', 'Jour 2 : mises en situation tirées de votre poste'] },
    { id: 'agent-proprete', domaine: 'proprete', titre: 'Agent de propreté', heures: 70, jours: 10,
      public: 'Demandeurs d\'emploi en reconversion, salariés du secteur', prerequis: 'Comprendre les consignes écrites simples',
      objectifs: ['Réaliser un entretien courant de locaux', 'Utiliser le matériel et les produits en sécurité', 'Organiser sa tournée et rendre compte'],
      programme: ['Semaine 1 : produits, dosages, matériel, gestes et postures', 'Semaine 2 : méthodes par type de surface, contrôle qualité, relation client'] },
    { id: 'techniques-nettoyage', domaine: 'proprete', titre: 'Techniques et procédures de nettoyage', heures: 21, jours: 3,
      public: 'Agents en poste', prerequis: 'Expérience en propreté',
      objectifs: ['Appliquer un protocole écrit', 'Choisir la bonne méthode selon la surface', 'Éviter les erreurs de dosage'],
      programme: ['Jour 1 : lecture de protocoles', 'Jour 2 : méthodes mécanisées', 'Jour 3 : autocontrôle'] },
    { id: 'normes-ecoresponsabilite', domaine: 'proprete', titre: 'Respect des normes et écoresponsabilité', heures: 7, jours: 1,
      public: 'Agents et chefs d\'équipe', prerequis: 'Aucun',
      objectifs: ['Connaître les normes qui s\'appliquent au site', 'Réduire les produits et l\'eau utilisés', 'Trier les déchets du chantier'],
      programme: ['Matin : normes et étiquetage des produits', 'Après-midi : éco-gestes chiffrés sur un chantier type'] },
    { id: 'securite-alimentaire', domaine: 'boucherie', titre: 'Sécurité alimentaire : notions clés et principes de base', heures: 14, jours: 2,
      public: 'Personnel de boucherie et des métiers de bouche', prerequis: 'Aucun',
      objectifs: ['Appliquer les bonnes pratiques d\'hygiène', 'Respecter la chaîne du froid', 'Comprendre la méthode HACCP'],
      programme: ['Jour 1 : dangers, contaminations, chaîne du froid', 'Jour 2 : plan de maîtrise sanitaire, autocontrôles'] },
    { id: 'tracabilite-etiquetage', domaine: 'boucherie', titre: 'Traçabilité et étiquetage : fondamentaux et obligations', heures: 7, jours: 1,
      public: 'Bouchers, vendeurs, responsables de rayon', prerequis: 'Aucun',
      objectifs: ['Tenir la traçabilité de l\'entrée à la vente', 'Étiqueter selon les règles en vigueur', 'Réagir en cas de retrait de lot'],
      programme: ['Matin : obligations et documents', 'Après-midi : cas pratiques sur l\'étal'] },
    { id: 'affutage-affilage', domaine: 'boucherie', titre: 'Affûtage et affilage : principes et sécurité', heures: 7, jours: 1,
      public: 'Bouchers et apprentis', prerequis: 'Aucun',
      objectifs: ['Entretenir ses couteaux', 'Travailler sans se blesser', 'Choisir le bon outil'],
      programme: ['Matin : théorie de l\'angle et du fil', 'Après-midi : pratique encadrée'] },
    { id: 'etal-vitrines', domaine: 'boucherie', titre: 'Organisation de l\'étal et des vitrines au fil des saisons', heures: 7, jours: 1,
      public: 'Bouchers, commerçants', prerequis: 'Aucun',
      objectifs: ['Monter un étal lisible et vendeur', 'Adapter l\'offre aux saisons', 'Limiter les pertes'],
      programme: ['Matin : règles de présentation', 'Après-midi : plan d\'étal pour votre boutique'] },
    { id: 'conflits', domaine: 'conflits', titre: 'Gestion et désamorçage de situations conflictuelles en contexte hostile', heures: 14, jours: 2,
      public: 'Agents d\'accueil, de sécurité, personnels au contact du public', prerequis: 'Aucun',
      objectifs: ['Repérer les signes d\'escalade', 'Désamorcer par la parole et la posture', 'Se protéger et rendre compte'],
      programme: ['Jour 1 : mécanismes du conflit, posture, communication', 'Jour 2 : mises en situation filmées et débriefées'] },
    { id: 'auto-entrepreneur', domaine: 'entreprise', titre: 'Parcours individualisé pour auto-entrepreneur', heures: 35, jours: 5,
      public: 'Porteurs de projet et auto-entrepreneurs', prerequis: 'Avoir un projet, même au début',
      objectifs: ['Choisir son statut et ses obligations', 'Construire un prévisionnel simple', 'Trouver ses premiers clients'],
      programme: ['Entretien de départ pour fixer vos objectifs', 'Statut, déclarations, facturation', 'Prix, prévisionnel, trésorerie', 'Prospection et présence en ligne', 'Bilan et plan d\'action sur 3 mois'] },
    { id: 'vae-dirigeant-securite', domaine: 'vae', titre: 'VAE Dirigeant d\'entreprise de sécurité (RNCP41352, niveau 5)', heures: 24, jours: 8, vae: true,
      public: 'Dirigeants et cadres de la sécurité privée', prerequis: 'Expérience en lien avec la certification',
      objectifs: ['Préparer le dossier de validation', 'Se préparer au jury'],
      programme: ['Entretien de faisabilité', 'Séances d\'accompagnement à la rédaction du dossier', 'Préparation au jury'] },
    { id: 'vae-protection-personnes', domaine: 'vae', titre: 'VAE Agent de protection des personnes (RNCP39841, niveau 4)', heures: 20, jours: 7, vae: true,
      public: 'Agents de protection rapprochée en activité', prerequis: 'Carte professionnelle CNAPS ou autorisation préalable',
      objectifs: ['Préparer le dossier de validation', 'Se préparer au jury'],
      programme: ['Entretien de faisabilité', 'Séances d\'accompagnement à la rédaction du dossier', 'Préparation au jury'] }
  ];

  var FORMATEURS = [
    { id: 'f1', nom: 'Sihem Kadaoui', domaines: ['entreprise', 'conflits', 'vae'] },
    { id: 'f2', nom: 'Karim B. (exemple)', domaines: ['proprete'] },
    { id: 'f3', nom: 'Laure M. (exemple)', domaines: ['sante'] },
    { id: 'f4', nom: 'Patrick R. (exemple)', domaines: ['boucherie'] },
    { id: 'f5', nom: 'Nadia T. (exemple)', domaines: ['conflits', 'vae'] }
  ];

  var SALLES = ['Salle Paradis 1', 'Salle Paradis 2', 'Plateau technique (partenaire)', 'À distance'];

  function iso(d) { return d.toISOString().slice(0, 10); }
  function ajouterJours(dateIso, n) { var d = new Date(dateIso + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); }
  function joursOuvres(debutIso, nb) {
    var out = [], d = debutIso;
    while (out.length < nb) { var j = new Date(d + 'T12:00:00').getDay(); if (j !== 0 && j !== 6) out.push(d); d = ajouterJours(d, 1); }
    return out;
  }

  function sessionsDemo() {
    var plan = [
      ['agent-proprete', '2027-01-11', 'f2', 'Plateau technique (partenaire)', 10, 'POEI'],
      ['securite-alimentaire', '2027-01-14', 'f4', 'Salle Paradis 1', 8, 'Plan de compétences'],
      ['conflits', '2027-01-21', 'f5', 'Salle Paradis 2', 10, 'Plan de compétences'],
      ['art-therapie-initiation', '2027-01-26', 'f3', 'Salle Paradis 1', 12, 'Mixte'],
      ['auto-entrepreneur', '2027-02-01', 'f1', 'Salle Paradis 2', 6, 'Individualisé'],
      ['tracabilite-etiquetage', '2027-02-04', 'f4', 'Salle Paradis 1', 8, 'Plan de compétences'],
      ['pnl-pro', '2027-02-11', 'f3', 'Salle Paradis 2', 10, 'Plan de compétences'],
      ['techniques-nettoyage', '2027-02-16', 'f2', 'Plateau technique (partenaire)', 10, 'Plan de compétences'],
      ['affutage-affilage', '2027-03-02', 'f4', 'Salle Paradis 1', 6, 'Plan de compétences'],
      ['agent-proprete', '2027-03-08', 'f2', 'Plateau technique (partenaire)', 10, 'POEI'],
      ['art-therapie-approfondissement', '2027-03-15', 'f3', 'Salle Paradis 1', 10, 'Mixte'],
      ['conflits', '2027-03-23', 'f5', 'Salle Paradis 2', 10, 'Plan de compétences'],
      ['etal-vitrines', '2027-03-30', 'f4', 'Salle Paradis 1', 6, 'Plan de compétences'],
      ['normes-ecoresponsabilite', '2027-04-06', 'f2', 'Salle Paradis 2', 12, 'Plan de compétences']
    ];
    return plan.map(function (p, i) {
      var f = FORMATIONS.filter(function (x) { return x.id === p[0]; })[0];
      var jours = joursOuvres(p[1], f.jours);
      return { id: 's' + (i + 1), formationId: p[0], jours: jours, debut: jours[0], fin: jours[jours.length - 1],
        horaires: '9h00-12h30 / 13h30-17h00', formateurId: p[2], salle: p[3], places: p[4], cadre: p[5], statut: 'ouverte' };
    });
  }

  var DOCUMENTS = [
    { id: 'recueil', nom: 'Recueil des besoins', qualiopi: 4, signe: false },
    { id: 'positionnement', nom: 'Test de positionnement', qualiopi: 8, signe: false },
    { id: 'faisabilite', nom: 'Étude de faisabilité', qualiopi: 4, signe: false },
    { id: 'programme', nom: 'Programme de formation', qualiopi: 1, signe: false },
    { id: 'deroule', nom: 'Déroulé pédagogique', qualiopi: 6, signe: false },
    { id: 'planning', nom: 'Planning de la session', qualiopi: 9, signe: false },
    { id: 'devis', nom: 'Devis', qualiopi: 1, signe: true },
    { id: 'cgv', nom: 'Conditions générales de vente', qualiopi: 1, signe: true },
    { id: 'convention', nom: 'Convention de formation', qualiopi: 9, signe: true },
    { id: 'convocation', nom: 'Convocation', qualiopi: 9, signe: false },
    { id: 'attestation', nom: 'Attestation de fin de formation', qualiopi: 11, signe: false }
  ];

  var ETAPES = [
    { id: 'demande', nom: 'Demande reçue' },
    { id: 'entretien', nom: 'Entretien et recueil des besoins' },
    { id: 'positionnement', nom: 'Test de positionnement' },
    { id: 'convention', nom: 'Convention signée' },
    { id: 'convocation', nom: 'Convocation envoyée' },
    { id: 'formation', nom: 'Formation suivie' },
    { id: 'evaluation', nom: 'Évaluations rendues' },
    { id: 'attestation', nom: 'Attestation remise' }
  ];

  function stagiairesDemo(sessions) {
    var s = [
      ['st1', 'Amina', 'Haddad', 'demandeur', 's1', 4, null, 'France Travail (POEI)', 'Propreté Sud Services'],
      ['st2', 'Julien', 'Ferrer', 'salarie', 's2', 3, 'Boucherie Ferrer & Fils', 'OPCO EP', null],
      ['st3', 'Sonia', 'Benali', 'salarie', 's2', 2, 'Halles du Prado', 'OPCO EP', null],
      ['st4', 'Mehdi', 'Rahmani', 'salarie', 's3', 3, 'Résidence Les Lauriers', 'Akto', null],
      ['st5', 'Claire', 'Vidal', 'independant', 's5', 2, null, 'AGEFICE', null],
      ['st6', 'Yacine', 'Morel', 'demandeur', 's1', 4, null, 'France Travail (POEI)', 'Propreté Sud Services'],
      ['st7', 'Lina', 'Garcia', 'salarie', 's4', 1, 'EHPAD Les Oliviers', 'OPCO Santé', null],
      ['st8', 'Nordine', 'Saïdi', 'vae', null, 1, null, 'CPF', null]
    ];
    return s.map(function (x) {
      var avancement = {}; ETAPES.forEach(function (e, i) { avancement[e.id] = i < x[5]; });
      var docs = {}; DOCUMENTS.forEach(function (d) { docs[d.id] = 'a_faire'; });
      if (x[5] >= 2) ['recueil', 'positionnement', 'faisabilite', 'programme'].forEach(function (k) { docs[k] = 'pret'; });
      if (x[5] >= 3) { ['deroule', 'planning'].forEach(function (k) { docs[k] = 'pret'; }); ['devis', 'cgv', 'convention'].forEach(function (k) { docs[k] = 'a_signer'; }); }
      if (x[5] >= 4) { ['devis', 'cgv', 'convention'].forEach(function (k) { docs[k] = 'signe'; }); docs.convocation = 'pret'; }
      if (x[5] >= 1) docs.recueil = 'pret';
      var ses = sessions.filter(function (z) { return z.id === x[4]; })[0];
      return { id: x[0], prenom: x[1], nom: x[2], profil: x[3], sessionId: x[4], formationId: ses ? ses.formationId : 'vae-dirigeant-securite',
        email: x[1].toLowerCase() + '.' + x[2].toLowerCase().replace(/[^a-z]/g, '') + '@exemple.fr', tel: '06 00 00 00 ' + (10 + parseInt(x[0].slice(2), 10)),
        entreprise: x[6], financeur: x[7], recruteur: x[8], avancement: avancement, documents: docs,
        handicap: x[0] === 'st4' ? 'Malentendant : supports écrits et place près du formateur' : '',
        emargements: {}, evaluations: {}, messages: [] };
    });
  }

  function factureDemo() {
    return [
      { id: 'F-2026-0041', client: 'Halles du Prado', objet: 'Formation Sécurité alimentaire (2 stagiaires)', ht: 980, tva: 0, date: '2026-11-18', echeance: '2026-12-18', statut: 'envoyee' },
      { id: 'F-2026-0042', client: 'Résidence Les Lauriers', objet: 'Gestion des conflits (4 stagiaires)', ht: 2240, tva: 0, date: '2026-11-25', echeance: '2026-12-10', statut: 'en_retard' },
      { id: 'F-2026-0043', client: 'Cabinet Martin (paie)', objet: 'Gestion de la paie, novembre 2026 (6 bulletins)', ht: 270, tva: 54, date: '2026-12-02', echeance: '2027-01-01', statut: 'payee' }
    ];
  }

  function paieDemo() {
    return {
      mois: 'Décembre 2026', employeur: 'Cabinet Martin (exemple)',
      lignes: [
        { matricule: 'M001', salarie: 'Dupont Alice', heures: 151.67, hsup: 0, absence: 0, prime: 0, note: '' },
        { matricule: 'M002', salarie: 'Leroy Karim', heures: 151.67, hsup: 6, absence: 0, prime: 150, note: '' },
        { matricule: 'M003', salarie: 'Nguyen Thao', heures: 121.33, hsup: 0, absence: 2, prime: 0, note: '' },
        { matricule: 'M009', salarie: 'Costa Rui', heures: 151.67, hsup: 0, absence: 0, prime: 0, note: '' },
        { matricule: 'M004', salarie: 'Moreau Inès', heures: 151.67, hsup: 22, absence: 0, prime: 0, note: '' },
        { matricule: 'M002', salarie: 'Leroy Karim', heures: 151.67, hsup: 6, absence: 0, prime: 150, note: '' }
      ],
      connus: ['M001', 'M002', 'M003', 'M004', 'M005', 'M006'],
      justificatifs: { M003: false }
    };
  }

  function base() {
    var ses = sessionsDemo();
    return {
      version: 1,
      sessions: ses,
      stagiaires: stagiairesDemo(ses),
      demandes: [
        { id: 'd1', date: '2026-12-15', prenom: 'Fatima', nom: 'Ould', email: 'fatima.ould@exemple.fr', tel: '06 00 00 00 41', profil: 'salarie', formationId: 'tracabilite-etiquetage', sessionId: 's6', entreprise: 'Boucherie du Panier', siret: '', financeur: 'OPCO EP', besoins: 'Nouvelle réglementation étiquetage', handicap: '', statut: 'a_traiter' },
        { id: 'd2', date: '2026-12-16', prenom: 'Thomas', nom: 'Ricci', email: 'thomas.ricci@exemple.fr', tel: '06 00 00 00 42', profil: 'independant', formationId: 'auto-entrepreneur', sessionId: 's5', entreprise: '', siret: '', financeur: 'À étudier', besoins: 'Lancer une activité de nettoyage de bateaux', handicap: '', statut: 'a_traiter' }
      ],
      factures: factureDemo(),
      paie: paieDemo(),
      journal: [
        { t: '2026-12-16T09:12', qui: 'Sihem', quoi: 'Convention signée : Julien Ferrer (Sécurité alimentaire, 14 janv.)' },
        { t: '2026-12-16T10:40', qui: 'Outil', quoi: 'Relance préparée pour la facture F-2026-0042 (Résidence Les Lauriers)' },
        { t: '2026-12-15T17:05', qui: 'Site', quoi: 'Nouvelle demande d\'inscription : Fatima Ould' }
      ],
      compte: { stagiaireId: 'st2' }
    };
  }

  function charger() {
    try { var x = JSON.parse(localStorage.getItem(CLE)); if (x && x.version === 1) return x; } catch (e) { /* stockage indisponible */ }
    var b = base(); enregistrer(b); return b;
  }
  function enregistrer(db) { try { localStorage.setItem(CLE, JSON.stringify(db)); } catch (e) { /* mode privé */ } }
  function reinitialiser() { var b = base(); enregistrer(b); return b; }

  function formation(id) { return FORMATIONS.filter(function (f) { return f.id === id; })[0]; }
  function formateur(id) { return FORMATEURS.filter(function (f) { return f.id === id; })[0] || { nom: 'À désigner' }; }
  function inscrits(db, sessionId) { return db.stagiaires.filter(function (s) { return s.sessionId === sessionId; }); }

  var MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  var JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  function dateLongue(isoDate) { var d = new Date(isoDate + 'T12:00:00'); return JOURS[d.getDay()] + ' ' + d.getDate() + ' ' + MOIS[d.getMonth()] + ' ' + d.getFullYear(); }
  var MOIS_COURTS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  function dateCourte(isoDate) { var d = new Date(isoDate + 'T12:00:00'); return d.getDate() + ' ' + MOIS_COURTS[d.getMonth()]; }
  function periode(s) { return s.debut === s.fin ? dateLongue(s.debut) : 'du ' + dateCourte(s.debut) + ' au ' + dateCourte(s.fin) + ' ' + s.fin.slice(0, 4); }
  function echapper(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function euros(n) { return n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €'; }

  window.INESA = {
    DOMAINES: DOMAINES, PROFILS: PROFILS, FORMATIONS: FORMATIONS, FORMATEURS: FORMATEURS, SALLES: SALLES,
    DOCUMENTS: DOCUMENTS, ETAPES: ETAPES, AUJOURDHUI: iso(new Date()),
    charger: charger, enregistrer: enregistrer, reinitialiser: reinitialiser,
    formation: formation, formateur: formateur, inscrits: inscrits,
    joursOuvres: joursOuvres, ajouterJours: ajouterJours,
    dateLongue: dateLongue, dateCourte: dateCourte, periode: periode, echapper: echapper, euros: euros, MOIS: MOIS
  };
})();
