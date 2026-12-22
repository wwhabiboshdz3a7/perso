// Contenu des maquettes : 4 applis, 5 écrans chacune. Toutes les données sont inventées.
// Dans un écran, data-va="n" mène à l'écran n de la même appli (à partir de 0).
const I = {
  micro: '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
  ok: '<svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
  retour: '<svg viewBox="0 0 24 24"><path d="m15 5-7 7 7 7"/></svg>',
  doc: '<svg viewBox="0 0 24 24"><path d="M6 3h8l4 4v14H6zM14 3v4h4"/></svg>',
  mail: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" fill="currentColor"/></svg>',
  alerte: '<svg viewBox="0 0 24 24"><path d="M12 4 2.8 20h18.4zM12 10v4M12 17v.5"/></svg>',
  maison: '<svg viewBox="0 0 24 24"><path d="M4 11 12 4l8 7v9H4z"/></svg>',
  agenda: '<svg viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/></svg>',
  livre: '<svg viewBox="0 0 24 24"><path d="M12 6c-2-1.5-5-2-8-2v14c3 0 6 .5 8 2 2-1.5 5-2 8-2V4c-3 0-6 .5-8 2zM12 6v14"/></svg>',
  bulle: '<svg viewBox="0 0 24 24"><path d="M4 5h16v11H10l-5 4v-4H4z"/></svg>'
};
const retour = n => `<button class="retour" data-va="${n}" aria-label="Écran précédent">${I.retour}</button>`;
const barres = Array.from({ length: 27 }, (_, i) => `<i style="--h:${[30,55,80,45,95,60,35,70,100,50,25,65,85,40,75,55,90,35,60,80,30,50,70,45,25,40,20][i]}%;--i:${i}"></i>`).join('');

/* 32 indicateurs du référentiel, répartis par critère : 3, 5, 8, 4, 2, 7, 3 */
const criteres = [['Information du public', 3, 3], ['Objectifs et adaptation', 5, 5], ['Accueil et suivi', 8, 6], ['Moyens et encadrement', 4, 4], ['Compétences des équipes', 2, 2], ['Environnement professionnel', 7, 5], ['Avis et améliorations', 3, 2]];
const qualiopi = criteres.map(([n, t, f], c) => `<li><span>${n}</span><b>${Array.from({ length: t }, (_, i) => `<i class="${i < f ? 'plein' : ''}"></i>`).join('')}</b></li>`).join('');

const navEnt = a => `<nav class="s-nav">${[['maison', 'Accueil', 2], ['agenda', 'Présence', 3], ['livre', 'Cours', 4]].map(([i, t, n], k) => `<button data-va="${n}" class="${k === a ? 'ici' : ''}">${I[i]}${t}</button>`).join('')}</nav>`;

export const APPLIS = [
{
  id: 'paie', nom: 'Paie', phrase: 'Sihem dicte les changements du mois. L’appli remplit, contrôle et prépare le fichier pour Sage.',
  etapes: [
    { t: 'Dicter', d: 'Une phrase normale suffit. L’appli la transcrit et cherche les salariés concernés.', h: `
      <header class="p-tete"><p>Décembre 2026</p><h2>Garage Belmont</h2><span>12 salariés</span></header>
      <div class="p-dicte"><p class="p-citation">Ajoute 4 heures sup à Karim et 2 jours de congé à Léa.</p><div class="onde">${barres}</div><p class="p-aide">Dictée terminée, 6 secondes</p></div>
      <div class="p-bas"><button class="p-micro" data-va="0" aria-label="Dicter à nouveau">${I.micro}</button><button class="p-btn" data-va="1">Lire ma demande</button></div>` },
    { t: 'Confirmer', d: 'L’appli montre ce qu’elle a compris. S’il manque une date ou un montant, elle le demande au lieu de deviner.', h: `
      <header class="p-barre">${retour(0)}<h2>J’ai compris ceci</h2></header>
      <div class="p-bons">
        <section class="p-bon"><h3>Karim Morel</h3><dl><dt>Heures sup. à 25 %</dt><dd>4 h</dd></dl><p class="p-etat">${I.ok}Rien à préciser</p></section>
        <section class="p-bon"><h3>Léa Astier</h3><dl><dt>Congés payés</dt><dd>2 jours</dd></dl><p class="p-question">Quels jours ?</p><div class="p-choix"><button class="choisi">28 et 29 déc.</button><button>30 et 31 déc.</button></div></section>
      </div><div class="p-bas"><button class="p-btn" data-va="2">Appliquer à la paie</button></div>` },
    { t: 'Voir la fiche', d: 'Les calculs sont faits par des règles fixes, pas par l’IA. La ligne ajoutée est surlignée.', h: `
      <header class="p-barre">${retour(1)}<h2>Karim Morel</h2></header>
      <section class="p-fiche"><p class="p-mois">Fiche préparatoire, décembre 2026</p>
        <table><thead><tr><th>Rubrique</th><th>Base</th><th>Montant</th></tr></thead><tbody>
        <tr><td>Salaire de base</td><td>151,67</td><td>2 153,71</td></tr>
        <tr class="neuf"><td>Heures sup. 25 %</td><td>4,00</td><td>71,00</td></tr>
        <tr><td>Prime d’assiduité</td><td></td><td>60,00</td></tr></tbody></table>
        <p class="p-total"><span>Brut</span><b>2 284,71 €</b></p></section>
      <p class="p-note">Taux horaire 14,20 €, majoré à 17,75 €.</p>
      <div class="p-bas"><button class="p-btn" data-va="3">Contrôler les 12 fiches</button></div>` },
    { t: 'Contrôler', d: 'Avant l’export, l’appli compare avec le mois dernier et signale ce qui paraît anormal.', h: `
      <header class="p-barre">${retour(2)}<h2>Contrôle du mois</h2></header>
      <p class="p-score"><b>11</b><span>fiches prêtes<br>sur 12</span></p>
      <section class="p-ecart"><h3>${I.alerte}Nadia Ferrand</h3><p>3 jours d’absence sans justificatif. Le mois dernier : aucun.</p><div class="p-choix"><button class="choisi">Arrêt reçu</button><button>Lui demander</button></div></section>
      <ul class="p-liste"><li>Karim Morel<span>2 284,71</span></li><li>Léa Astier<span>1 962,40</span></li><li>Hugo Lenoir<span>2 410,00</span></li></ul>
      <div class="p-bas"><button class="p-btn" data-va="4">Préparer pour Sage</button></div>` },
    { t: 'Envoyer dans Sage', d: 'Le fichier part dans Sage en brouillon. Sihem garde la validation finale.', h: `
      <header class="p-barre">${retour(3)}<h2>Prêt pour Sage</h2></header>
      <section class="p-ticket"><p>Garage Belmont</p><h3>Paie de décembre</h3><dl><dt>Salariés</dt><dd>12</dd><dt>Lignes modifiées</dt><dd>17</dd><dt>Anomalies</dt><dd>0</dd><dt>État dans Sage</dt><dd>Brouillon</dd></dl><div class="p-tampon">Contrôlé</div></section>
      <p class="p-note">Rien n’est validé dans Sage sans vous.</p>
      <div class="p-bas"><button class="p-btn" data-va="0">Passer au client suivant</button></div>` }
  ]
},
{
  id: 'formation', nom: 'Formation', phrase: 'Le bureau de Sihem : sessions, dossiers des stagiaires, conventions et preuves Qualiopi.',
  etapes: [
    { t: 'Ouvrir la journée', d: 'L’accueil dit ce qui bloque aujourd’hui, dans l’ordre où il faut le traiter.', h: `
      <header class="f-tete"><p>Lundi 11 janvier</p><h2>Trois choses à régler</h2></header>
      <ol class="f-todo"><li data-va="1" class="f-rouge" role="button" tabindex="0"><b>Salle 2 réservée deux fois</b><span>Demain, 9 h</span></li><li data-va="2" class="f-ocre" role="button" tabindex="0"><b>Dossier d’Inès incomplet</b><span>2 pièces manquent</span></li><li data-va="3" class="f-vert" role="button" tabindex="0"><b>Convention à envoyer</b><span>Hôtel des Calanques</span></li></ol>
      <section class="f-cours"><h3>En salle aujourd’hui</h3><p><i class="v"></i>Art-thérapie<span>8 présents</span></p><p><i class="o"></i>Hygiène alimentaire<span>6 présents</span></p></section>` },
    { t: 'Planifier', d: 'Salles et formateurs sont vérifiés à chaque ajout. En cas de conflit, une autre salle est proposée.', h: `
      <header class="f-barre">${retour(0)}<h2>Semaine du 11</h2></header>
      <div class="f-grille"><span></span><b>L</b><b>M</b><b>M</b><b>J</b><b>V</b>
        <em>Salle 1</em><p class="f-s v" style="grid-column:2/5;grid-row:2">Art-thérapie</p>
        <em style="grid-row:3">Salle 2</em><p class="f-s o" style="grid-column:2/4;grid-row:3">Hygiène</p><p class="f-s r" style="grid-column:3/5;grid-row:4">Conflits</p>
        <em style="grid-row:5">Salle 3</em><p class="f-s libre" style="grid-column:3/5;grid-row:5">Libre</p></div>
      <section class="f-alerte"><h3>Mardi, la salle 2 est déjà prise</h3><p>« Gestion des conflits » peut passer en salle 3, aux mêmes heures. La formatrice est disponible.</p><button class="f-btn" data-va="2">Passer en salle 3</button></section>` },
    { t: 'Suivre un dossier', d: 'Chaque pièce reçue se range toute seule. Pour ce qui manque, la relance est déjà écrite.', h: `
      <header class="f-barre">${retour(1)}<h2>Inès Carlier</h2></header>
      <p class="f-sous">Art-thérapie, du 11 au 13 janvier</p>
      <div class="f-jauge"><b style="width:82%"></b></div><p class="f-compte">9 pièces sur 11</p>
      <ul class="f-pieces"><li class="ok">${I.ok}Test de positionnement</li><li class="ok">${I.ok}Programme signé</li><li class="ok">${I.ok}Règlement intérieur</li><li class="ko">Pièce d’identité</li><li class="ko">Accord de financement</li></ul>
      <section class="f-relance"><p>Bonjour Inès, il manque deux documents pour votre dossier…</p><button class="f-btn" data-va="3">Envoyer la relance</button></section>` },
    { t: 'Faire la convention', d: 'Le modèle Word de Sihem est rempli avec les données du dossier, puis envoyé à signer.', h: `
      <header class="f-barre">${retour(2)}<h2>Convention</h2></header>
      <article class="f-page"><h3>Convention de formation professionnelle</h3><p>Entre l’organisme de formation et <mark>Hôtel des Calanques</mark></p><p>Intitulé : <mark>Hygiène alimentaire</mark></p><p>Durée : <mark>14 heures</mark>, les <mark>18 et 19 janvier 2027</mark></p><p>Participants : <mark>6 salariés</mark></p><div class="f-lignes"><i></i><i></i><i></i></div><div class="f-sign"><span>Pour l’organisme</span><span>Pour l’entreprise</span></div></article>
      <p class="f-legende"><mark>Rempli</mark> à partir du dossier</p>
      <button class="f-btn f-fixe" data-va="4">Envoyer à signer</button>` },
    { t: 'Préparer l’audit', d: 'Chaque document produit devient une preuve. Un carré vide, c’est un indicateur à compléter.', h: `
      <header class="f-barre">${retour(3)}<h2>Qualiopi</h2></header>
      <p class="f-gros"><b>27</b> indicateurs prouvés sur 32</p>
      <ul class="f-qual">${qualiopi}</ul>
      <button class="f-btn f-fixe" data-va="0">Voir les 5 à compléter</button>` }
  ]
},
{
  id: 'cinema', nom: 'Cinéma', phrase: 'Les infos du tournage arrivent sur WhatsApp. L’appli les trie, met la feuille de service à jour et prépare le mail.',
  etapes: [
    { t: 'Recevoir', d: 'L’équipe continue d’écrire comme d’habitude : messages, vocaux, photos de notes manuscrites.', h: `
      <header class="c-chat"><span class="c-rond">MB</span><div><h2>Les Marées basses</h2><p>WhatsApp, groupe régie</p></div></header>
      <div class="c-fil"><div class="c-msg"><b>Nora, régie</b>La scène 14 passe à jeudi matin, on a l’accord pour la plage.<time>18:02</time></div>
        <div class="c-msg c-voc"><b>Teddy, son</b><span>${I.play}<i class="onde">${barres}</i>0:12</span><time>18:05</time></div>
        <div class="c-msg c-photo"><b>Awa, costumes</b><div class="c-papier">2 cirés jaunes T.38<br>bottes Lina : 39<br>pressing 46,50 €</div><time>18:09</time></div></div>
      <div class="c-pied"><button class="c-btn" data-va="1">Trier ces 3 messages</button></div>` },
    { t: 'Trier', d: 'L’IA lit chaque message et en sort l’information utile. L’original reste à un geste, pour vérifier.', h: `
      <header class="c-barre">${retour(0)}<h2>À ranger</h2></header>
      <div class="c-tri"><section><h3>Planning</h3><p>Scène 14 avancée à jeudi, 8 h, plage</p><span>Message de Nora</span></section>
      <section><h3>Son</h3><p>Prévoir une bonnette, vent annoncé</p><span>Vocal de Teddy</span></section>
      <section><h3>Costumes</h3><p>Bottes de Lina en 39, deux cirés en 38</p><span>Note d’Awa</span></section>
      <section><h3>Dépenses</h3><p>Pressing, 46,50 €</p><span>Note d’Awa, montant à confirmer</span></section></div>
      <div class="c-pied"><button class="c-btn" data-va="2">Mettre à jour la feuille</button></div>` },
    { t: 'Mettre à jour', d: 'La feuille de service se refait avec les nouveaux horaires. Ce qui a changé est marqué en marge.', h: `
      <article class="c-feuille"><div class="c-clap"></div><p class="c-jour">Jour 9 sur 24</p><h2>Jeudi 14 janvier</h2>
      <dl class="c-infos"><div class="maj"><dt>Prêt à tourner</dt><dd>8 h 00</dd></div><div><dt>Fin</dt><dd>17 h 00</dd></div></dl>
      <p class="c-lieu maj">Plage du Prophète, extérieur jour</p>
      <table><tr class="maj"><th>14</th><td>Lina retrouve le bateau</td></tr><tr><th>15</th><td>Dispute sur la digue</td></tr><tr><th>22</th><td>Retour de Paul</td></tr></table>
      <table class="c-equipe"><tr class="maj"><td>Lina</td><td>6 h 45</td></tr><tr><td>Paul</td><td>9 h 30</td></tr></table></article>
      <div class="c-pied"><button class="c-btn" data-va="3">Préparer le mail</button></div>` },
    { t: 'Écrire le mail', d: 'Le mail est rédigé, avec la feuille jointe et les bons destinataires. On relit, on corrige, on envoie.', h: `
      <header class="c-barre">${retour(2)}<h2>Nouveau mail</h2></header>
      <section class="c-mail"><p class="c-champ"><span>À</span>Toute l’équipe, 24 personnes</p><p class="c-champ"><span>Objet</span>Feuille de service, jeudi 14</p>
      <div class="c-corps"><p>Bonsoir à tous,</p><p>La scène 14 passe à jeudi matin. Rendez-vous plage du Prophète, prêts à tourner à 8 h.</p><p>Prenez du chaud, du vent est annoncé.</p></div>
      <p class="c-pj">${I.doc}Feuille de service J9.pdf</p></section>
      <div class="c-pied"><button class="c-btn" data-va="4">Envoyer à l’équipe</button></div>` },
    { t: 'Suivre les réponses', d: 'On voit qui a confirmé. Les autres reçoivent un rappel sur WhatsApp.', h: `
      <div class="c-fin"><p class="c-nb">21</p><h2>personnes sur 24 ont confirmé</h2>
      <div class="c-sieges">${Array.from({ length: 24 }, (_, i) => `<i class="${[7, 16, 21].includes(i) ? 'vide' : ''}" style="--i:${i}"></i>`).join('')}</div>
      <p class="c-manque">Sans réponse : Paul, Mehdi et Clara</p></div>
      <div class="c-pied"><button class="c-btn" data-va="0">Les relancer sur WhatsApp</button></div>` }
  ]
},
{
  id: 'plateforme', nom: 'Plateforme', phrase: 'Le côté stagiaire : choisir sa formation, s’inscrire, puis tout suivre dans son ENT.',
  etapes: [
    { t: 'Choisir', d: 'Le catalogue public, sur le site d’INESA. Il s’ouvre aussi comme une appli.', h: `
      <header class="s-une"><i class="s-soleil"></i><p>INESA</p><h2>Formez-vous à Marseille</h2></header>
      <ul class="s-cat"><li data-va="1" role="button" tabindex="0"><i style="background:#7B3FA0">S</i><div><b>Initiation à l’art-thérapie</b><span>3 jours</span></div></li><li data-va="1" role="button" tabindex="0"><i style="background:#C2352B">B</i><div><b>Hygiène alimentaire</b><span>2 jours</span></div></li><li data-va="1" role="button" tabindex="0"><i style="background:#1F7A4D">E</i><div><b>Créer son entreprise</b><span>Parcours individuel</span></div></li></ul>
      <button class="s-btn s-fixe" data-va="1">S’inscrire</button>` },
    { t: 'S’inscrire', d: 'Cinq étapes courtes. Deux questions suffisent pour orienter vers le bon financement.', h: `
      <header class="s-haut">${retour(0)}<h2>Inscription</h2></header>
      <div class="s-pas"><i class="fait"></i><i class="fait"></i><i class="ici"></i><i></i><i></i></div>
      <h3 class="s-q">Aujourd’hui, vous êtes…</h3>
      <div class="s-opts"><button class="choisi">Salarié<span>CDI, CDD ou intérim</span></button><button>Demandeur d’emploi<span>Inscrit à France Travail</span></button><button>Indépendant<span>Artisan, commerçant, libéral</span></button></div>
      <p class="s-info">Votre employeur peut demander une prise en charge à son OPCO.</p>
      <button class="s-btn s-fixe" data-va="2">Continuer</button>` },
    { t: 'Ouvrir son ENT', d: 'Une fois inscrit, le stagiaire retrouve ses cours, ses documents et ses messages au même endroit.', h: `
      <header class="s-ent"><i class="s-soleil"></i><p>Bonjour Inès</p><h2>Prochain cours à 9 h</h2><span>Salle 1, 13 rue Paradis</span></header>
      <div class="s-jour"><div><time>9 h</time><p class="plein"><b>Art-thérapie</b>Les supports d’expression</p></div><div><time>12 h 30</time><p>Pause</p></div><div><time>14 h</time><p class="plein clair"><b>Atelier pratique</b>Par groupes de deux</p></div></div>
      <button class="s-ligne" data-va="3">Signer ma présence du matin</button>${navEnt(0)}` },
    { t: 'Signer sa présence', d: 'La signature se fait au doigt. Elle arrive aussitôt dans l’outil Formation de Sihem.', h: `
      <header class="s-haut">${retour(2)}<h2>Ma présence</h2></header>
      <p class="s-date">Lundi 11 janvier, de 9 h à 12 h 30</p>
      <div class="s-pad"><svg viewBox="0 0 270 150"><path pathLength="1" d="M28 98C44 40 60 30 58 60S40 118 52 112 80 62 90 70 78 108 92 104 112 66 120 74 108 106 124 100 146 58 152 72 134 112 156 100 186 50 196 62 168 124 240 84"/></svg><span>Signez dans ce cadre</span></div>
      <div class="s-mini"><p><b>Matin</b>En cours</p><p><b>Après-midi</b>À 14 h</p></div>
      <button class="s-btn s-fixe s-haut-nav" data-va="4">Valider ma signature</button>${navEnt(1)}` },
    { t: 'Suivre et finir', d: 'Supports de cours, évaluation, puis l’attestation à télécharger dès la fin de la session.', h: `
      <header class="s-haut">${retour(3)}<h2>Mes cours</h2></header>
      <section class="s-prog"><h3>Art-thérapie</h3><ol><li class="fait">Jour 1<span>Terminé</span></li><li class="fait">Jour 2<span>Terminé</span></li><li class="fait">Jour 3<span>Terminé</span></li></ol></section>
      <ul class="s-docs"><li>${I.doc}Support du jour 3<span>PDF</span></li><li>${I.ok}Évaluation finale<span>17 sur 20</span></li></ul>
      <section class="s-att"><i class="s-soleil"></i><h3>Votre attestation est prête</h3><button class="s-btn" data-va="0">Télécharger</button></section>${navEnt(2)}` }
  ]
}];
