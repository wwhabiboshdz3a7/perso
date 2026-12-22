// Contenu des maquettes : le vocal, puis les 4 applis, 5 écrans chacun. Toutes les données sont inventées.
// data-va="n" mène à l'écran n de la même appli (à partir de 0). Le micro ouvre la phrase « voix » de l'appli.
const I = {
  micro: '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
  ok: '<svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
  retour: '<svg viewBox="0 0 24 24"><path d="m15 5-7 7 7 7"/></svg>',
  doc: '<svg viewBox="0 0 24 24"><path d="M6 3h8l4 4v14H6zM14 3v4h4"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" fill="currentColor"/></svg>'
};
export const onde = `<div class="onde">${[30,55,80,45,95,60,35,70,100,50,25,65,85,40,75,55,90,35,60,80,30,50,70,45,25,40,20].map((h, i) => `<i style="--h:${h}%;--i:${i}"></i>`).join('')}</div>`;
const barre = (n, titre) => `<header class="barre"><button class="retour" data-va="${n}" aria-label="Écran précédent">${I.retour}</button><h2>${titre}</h2></header>`;
const tete = (petit, titre) => `<header class="tete"><p>${petit}</p><h2>${titre}</h2></header>`;
const bas = (texte, va) => `<div class="bas"><button class="micro" aria-label="Parler">${I.micro}</button><button class="btn" data-va="${va}">${texte}</button></div>`;
const lignes = (l, c = '') => `<ul class="lignes ${c}">${l.map(([a, b, d]) => `<li><b>${a}</b>${d ? `<em>${d}</em>` : ''}<span>${b}</span></li>`).join('')}</ul>`;

/* 32 indicateurs du référentiel, répartis par critère : 3, 5, 8, 4, 2, 7, 3 */
const qualiopi = [['Information du public', 3, 3], ['Objectifs et adaptation', 5, 5], ['Accueil et suivi', 8, 6], ['Moyens et encadrement', 4, 4], ['Compétences des équipes', 2, 2], ['Environnement professionnel', 7, 5], ['Avis et améliorations', 3, 2]]
  .map(([n, t, f]) => `<li><span>${n}</span><b>${Array.from({ length: t }, (_, i) => `<i class="${i < f ? 'plein' : ''}"></i>`).join('')}</b></li>`).join('');

export const APPLIS = [
{
  id: 'vocal', nom: 'Vocal', phrase: 'Un seul micro pour tout. Sihem parle, l’IA répartit le travail entre la paie, la formation et le cinéma.',
  etapes: [
    { t: 'Parler', d: 'Pas d’appli à choisir avant de parler. Le même micro reste en bas des écrans dans chaque appli.', h: `
      ${tete('Mardi 12 janvier', 'Bonjour Sihem')}
      <button class="grand-micro" data-va="1" aria-label="Parler">${I.micro}</button>
      <p class="centre">Dites ce qu’il y a à faire</p>
      <button class="seul" data-va="4"><b>4 choses faites sans vous</b><span>Voir ce que l’IA a géré ce matin</span></button>` },
    { t: 'Tout dire d’un coup', d: 'Plusieurs demandes dans la même phrase, comme à une collègue.', h: `
      <div class="ecoute">${onde}<p class="dit">Ajoute 4 heures sup à Karim, relance Inès pour sa pièce d’identité, et prépare la réunion cinéma de jeudi.</p></div>
      <button class="btn clair" data-va="2">J’ai fini</button>` },
    { t: 'Vérifier', d: 'L’IA découpe la phrase et range chaque demande au bon endroit. On corrige avant de lancer.', h: `
      ${barre(1, 'Trois demandes')}
      <ol class="demandes"><li><span>Paie</span><b>Karim Morel, 4 heures sup.</b><p>Décembre, Garage Belmont</p></li><li><span>Formation</span><b>Relancer Inès Carlier</b><p>Il manque sa pièce d’identité</p></li><li><span>Cinéma</span><b>Préparer la réunion</b><p>Jeudi 14 à 10 h, Marées Productions</p></li></ol>
      ${bas('Tout lancer', 3)}` },
    { t: 'Suivre', d: 'Chaque demande avance dans son appli. Le résultat s’ouvre d’un geste.', h: `
      ${barre(2, 'C’est fait')}
      <ul class="faits"><li>${I.ok}<div><b>Fiche de Karim mise à jour</b><p>71,00 € ajoutés au brut</p></div></li><li>${I.ok}<div><b>Mail à Inès envoyé</b><p>À 9 h 41, avec le lien de dépôt</p></div></li><li>${I.ok}<div><b>Dossier de réunion prêt</b><p>Participants, dates, convention vierge</p></div></li></ul>
      ${bas('Voir le travail automatique', 4)}` },
    { t: 'Laisser faire', d: 'Une partie du travail part toute seule dès qu’un mail arrive. Sihem choisit ce qui attend son accord.', h: `
      ${barre(0, 'Fait sans vous')}
      <ul class="journal"><li><time>8 h 12</time><p>Tableau d’heures reçu par mail et lu</p></li><li><time>8 h 14</time><p>12 paies préparées</p></li><li><time>8 h 30</time><p>Convocations du 18 envoyées</p></li><li><time>9 h 05</time><p>Pièce d’identité de Salma classée depuis WhatsApp</p></li></ul>
      <section class="reglage"><h3>Avant d’envoyer dans Sage</h3><div class="choix"><button class="choisi">Me demander</button><button>Pilote auto</button></div><h3>Avant d’envoyer un mail</h3><div class="choix"><button>Me demander</button><button class="choisi">Pilote auto</button></div></section>` }
  ]
},
{
  id: 'paie', nom: 'Paie', phrase: 'Le tableau d’heures arrive par mail. L’IA le lit, croise les données et prépare chaque paie dans Sage.',
  voix: { dit: 'Ajoute 4 heures sup à Karim pour décembre.', fait: 'Karim Morel, 4 heures sup. à 25 %, soit 71,00 € de brut.', va: 3 },
  etapes: [
    { t: 'Recevoir le tableau', d: 'Le client envoie une capture de son Excel. L’IA repère le mail toute seule, sans qu’on lui demande.', h: `
      ${tete('Mail de Garage Belmont, 8 h 12', 'Heures de décembre')}
      <p class="corps">Bonjour Sihem, voici le tableau du mois. Bonne journée, Marc.</p>
      <div class="excel"><table><tr><th></th><th>A</th><th>B</th><th>C</th><th>D</th></tr><tr><th>1</th><td>Nom</td><td>H. sup</td><td>CP</td><td>Abs.</td></tr><tr><th>2</th><td>Morel K.</td><td>4</td><td>0</td><td>0</td></tr><tr><th>3</th><td>Astier L.</td><td>0</td><td>2</td><td>0</td></tr><tr><th>4</th><td>Ferrand N.</td><td>0</td><td>0</td><td>3</td></tr><tr><th>5</th><td>Lenoir H.</td><td>7</td><td>1</td><td>0</td></tr></table></div>
      <p class="petit">Capture d’écran jointe, 12 salariés</p>
      ${bas('Voir ce qui a été lu', 1)}` },
    { t: 'Lire la capture', d: 'L’image devient un vrai tableau. Un chiffre mal lisible n’est jamais deviné : l’appli montre la case.', h: `
      ${barre(0, 'Tableau lu')}
      <table class="tab"><thead><tr><th>Salarié</th><th>H. sup</th><th>Congés</th><th>Abs.</th></tr></thead><tbody><tr><td>Karim Morel</td><td>4</td><td>0</td><td>0</td></tr><tr><td>Léa Astier</td><td>0</td><td>2</td><td>0</td></tr><tr><td>Nadia Ferrand</td><td>0</td><td>0</td><td>3</td></tr><tr><td>Hugo Lenoir</td><td class="noir">?</td><td>1</td><td>0</td></tr></tbody></table>
      <section class="doute"><div class="loupe">7</div><div><h3>Hugo, heures sup.</h3><p>C’est un 7 ou un 1 ?</p><div class="choix"><button class="choisi">7</button><button>1</button></div></div></section>
      ${bas('Croiser les données', 2)}` },
    { t: 'Croiser les données', d: 'Chaque ligne est comparée au contrat, au solde de congés et au mois dernier.', h: `
      ${barre(1, 'Vérifications')}
      <ul class="faits"><li>${I.ok}<div><b>Karim, 4 heures sup.</b><p>Taux du contrat : 14,20 €</p></div></li><li>${I.ok}<div><b>Léa, 2 jours de congé</b><p>Il lui en reste 11</p></div></li><li>${I.ok}<div><b>Hugo, 7 heures sup.</b><p>6 heures le mois dernier</p></div></li></ul>
      <section class="bloc-noir"><h3>Nadia, 3 jours d’absence</h3><p>Aucun justificatif reçu.</p><div class="choix"><button class="choisi">Le demander</button><button>Je l’ai</button></div></section>
      ${bas('Voir une fiche', 3)}` },
    { t: 'Calculer', d: 'Les montants viennent de règles fixes, pas de l’IA. La ligne ajoutée ressort en noir.', h: `
      ${barre(2, 'Karim Morel')}
      <p class="petit haut">Fiche préparatoire, décembre 2026</p>
      <table class="tab fiche"><thead><tr><th>Rubrique</th><th>Base</th><th>Montant</th></tr></thead><tbody><tr><td>Salaire de base</td><td>151,67</td><td>2 153,71</td></tr><tr class="noir"><td>Heures sup. 25 %</td><td>4,00</td><td>71,00</td></tr><tr><td>Prime d’assiduité</td><td></td><td>60,00</td></tr></tbody></table>
      <p class="total"><span>Brut</span><b>2 284,71 €</b></p>
      ${bas('Envoyer dans Sage', 4)}` },
    { t: 'Remplir Sage', d: 'Les paies arrivent dans Sage en brouillon, par son API. La validation finale reste à Sihem.', h: `
      ${barre(3, 'Dans Sage')}
      <p class="enorme">12</p><p class="sous-enorme">paies en brouillon pour Garage Belmont</p>
      ${lignes([['Lignes remplies', '17'], ['Écarts restants', '0'], ['Justificatif de Nadia', 'Demandé']])}
      ${bas('Revenir aux mails', 0)}` }
  ]
},
{
  id: 'formation', nom: 'Formation', phrase: 'Le bureau de Sihem : sessions, dossiers des stagiaires, convocations et preuves Qualiopi.',
  voix: { dit: 'Relance Inès pour les pièces qui manquent.', fait: 'Mail à Inès Carlier : pièce d’identité et accord de financement.', va: 2 },
  etapes: [
    { t: 'Ouvrir la journée', d: 'L’accueil dit ce qui bloque aujourd’hui, dans l’ordre où il faut le traiter.', h: `
      ${tete('Lundi 11 janvier', 'Trois choses à régler')}
      <ol class="afaire"><li data-va="1" role="button" tabindex="0"><b>Salle 2 réservée deux fois</b><span>Demain, 9 h</span></li><li data-va="2" role="button" tabindex="0"><b>Dossier d’Inès incomplet</b><span>2 pièces manquent</span></li><li data-va="3" role="button" tabindex="0"><b>Convocations du 18</b><span>Prêtes à partir</span></li></ol>
      <h3 class="inter">En salle aujourd’hui</h3>${lignes([['Art-thérapie', '8 présents'], ['Hygiène alimentaire', '6 présents']])}
      ${bas('Régler la première', 1)}` },
    { t: 'Planifier', d: 'Salles et formateurs sont vérifiés à chaque ajout. En cas de conflit, une autre salle est proposée.', h: `
      ${barre(0, 'Semaine du 11')}
      <div class="grille"><span></span><b>L</b><b>M</b><b>M</b><b>J</b><b>V</b><em style="grid-row:2">Salle 1</em><p style="grid-column:2/5;grid-row:2">Art-thérapie</p><em style="grid-row:3">Salle 2</em><p style="grid-column:2/4;grid-row:3">Hygiène</p><p class="heurt" style="grid-column:3/5;grid-row:4">Conflits</p><em style="grid-row:5">Salle 3</em><p class="libre" style="grid-column:3/5;grid-row:5">Libre</p></div>
      <section class="avis"><h3>Mardi, la salle 2 est déjà prise</h3><p>« Gestion des conflits » peut passer en salle 3, aux mêmes heures.</p></section>
      ${bas('Passer en salle 3', 2)}` },
    { t: 'Suivre un dossier', d: 'Chaque pièce reçue se range toute seule. Pour ce qui manque, la relance est déjà écrite.', h: `
      ${barre(1, 'Inès Carlier')}
      <p class="petit haut">Art-thérapie, du 11 au 13 janvier</p>
      <div class="jauge"><b style="width:82%"></b></div>
      <ul class="pieces"><li>${I.ok}Test de positionnement</li><li>${I.ok}Programme signé</li><li>${I.ok}Règlement intérieur</li><li class="manque">Pièce d’identité</li><li class="manque">Accord de financement</li></ul>
      <p class="corps">« Bonjour Inès, il manque deux documents pour votre dossier… »</p>
      ${bas('Envoyer la relance', 3)}` },
    { t: 'Convoquer', d: 'Les convocations se remplissent avec la session et partent à chaque stagiaire.', h: `
      ${barre(2, 'Convocations')}
      <article class="page"><h3>Convocation</h3><p>Madame <mark>Salma Benyahia</mark>,</p><p>Vous êtes attendue pour la formation <mark>Hygiène alimentaire</mark>.</p><p>Les <mark>18 et 19 janvier 2027</mark>, de <mark>9 h à 17 h</mark>.</p><p><mark>13 rue Paradis, Marseille</mark></p></article>
      <p class="petit">1 sur 8. En noir, ce que l’appli a rempli.</p>
      ${bas('Envoyer les 8', 4)}` },
    { t: 'Préparer l’audit', d: 'Chaque document produit devient une preuve. Un carré vide, c’est un indicateur à compléter.', h: `
      ${barre(3, 'Qualiopi')}
      <p class="gros"><b>27</b>indicateurs prouvés sur 32</p><ul class="qual">${qualiopi}</ul>
      ${bas('Compléter les 5', 0)}` }
  ]
},
{
  id: 'cinema', nom: 'Cinéma', phrase: 'Sihem raconte sa réunion. L’IA en tire le compte rendu, remplit la convention et prépare les mails.',
  voix: { dit: 'La production veut aussi une attestation par personne.', fait: 'Ajouté au dossier Marées Productions : 12 attestations à préparer.', va: 1 },
  etapes: [
    { t: 'Raconter la réunion', d: 'Pas besoin de formulaire. Elle dit ce qui s’est décidé, dans l’ordre où ça lui revient.', h: `
      ${tete('Jeudi 14 janvier, 11 h 20', 'Marées Productions')}
      <div class="recit"><p>Réunion avec Nora, de la production. Douze techniciens à former à la sécurité, les 25 et 26 janvier. Elle m’envoie la liste. Il faut remplir la convention.</p>${onde}<span>Dicté en 14 secondes</span></div>
      ${bas('Faire le compte rendu', 1)}` },
    { t: 'Ranger les infos', d: 'L’IA sépare ce qui est décidé, ce qu’il faut remplir et ce qu’on attend encore.', h: `
      ${barre(0, 'Compte rendu')}
      <section class="cr"><h3>Décidé</h3><p>Formation sécurité, 12 techniciens</p><p>Les 25 et 26 janvier</p></section>
      <section class="cr"><h3>À remplir</h3><p>Convention de formation</p><p>Feuille de présence</p></section>
      <section class="cr"><h3>On attend</h3><p>La liste des participants, de Nora</p></section>
      ${bas('Voir ce qui est arrivé', 2)}` },
    { t: 'Récupérer sur WhatsApp', d: 'Ce que la production envoie est relié au bon dossier, même une photo de note manuscrite.', h: `
      ${tete('WhatsApp', 'Nora, production')}
      <div class="fil"><div class="msg">Voilà la liste des 12 personnes<div class="note">Teddy Marchand, son<br>Awa Diallo, costumes<br>Paul Rivet, lumière…</div><time>14 h 02</time></div><div class="msg moi">Bien reçu, merci Nora.<time>14 h 03</time></div></div>
      <p class="relie">${I.ok}12 noms ajoutés au dossier</p>
      ${bas('Remplir la convention', 3)}` },
    { t: 'Remplir la convention', d: 'Le modèle Word est complété avec la réunion et la liste. Une info manquante est demandée, pas inventée.', h: `
      ${barre(2, 'Convention')}
      <article class="page"><h3>Convention de formation professionnelle</h3><p>Entreprise : <mark>Marées Productions</mark></p><p>Intitulé : <mark>Sécurité sur un tournage</mark></p><p>Dates : <mark>25 et 26 janvier 2027</mark></p><p>Participants : <mark>12</mark>, liste jointe</p><p>SIRET : <span class="trou">à demander à Nora</span></p></article>
      ${bas('Préparer le mail', 4)}` },
    { t: 'Envoyer le mail', d: 'Le mail est écrit, avec les bons documents joints. En pilote auto, il part sans attendre.', h: `
      ${barre(3, 'Mail prêt')}
      <p class="champ"><span>À</span>Nora, Marées Productions</p><p class="champ"><span>Objet</span>Convention des 25 et 26 janvier</p>
      <div class="corps"><p>Bonjour Nora,</p><p>Suite à notre réunion, voici la convention pour vos 12 techniciens. Il me manque seulement votre numéro SIRET.</p><p>Bonne journée,<br>Sihem</p></div>
      <p class="pj">${I.doc}Convention.pdf</p><p class="pj">${I.doc}Participants.pdf</p>
      ${bas('Envoyer', 0)}` }
  ]
},
{
  id: 'plateforme', nom: 'Plateforme', phrase: 'Le côté stagiaire : choisir sa formation, s’inscrire, puis tout suivre dans son ENT.',
  voix: { dit: 'C’est quand, mon prochain cours ?', fait: 'Aujourd’hui à 9 h, salle 1 : art-thérapie, les supports d’expression.', ok: 'Voir', va: 2 },
  etapes: [
    { t: 'Choisir', d: 'Le catalogue public, sur le site d’INESA. Il s’ouvre aussi comme une appli.', h: `
      <header class="une"><p>INESA</p><h2>Apprendre un métier, à Marseille.</h2></header>
      <ul class="sessions"><li data-va="1" role="button" tabindex="0"><i>11 janv.</i><div><b>Art-thérapie</b><span>3 jours, 4 places</span></div></li><li data-va="1" role="button" tabindex="0"><i>18 janv.</i><div><b>Hygiène alimentaire</b><span>2 jours, 6 places</span></div></li><li data-va="1" role="button" tabindex="0"><i>1 févr.</i><div><b>Créer son entreprise</b><span>5 jours, 5 places</span></div></li></ul>
      ${bas('S’inscrire', 1)}` },
    { t: 'S’inscrire', d: 'Cinq étapes courtes. Quelques questions suffisent pour orienter vers le bon financement.', h: `
      ${barre(0, 'Inscription')}
      <div class="pas"><i class="fait"></i><i class="fait"></i><i class="fait"></i><i></i><i></i></div>
      <h3 class="question">Aujourd’hui, vous êtes…</h3>
      <div class="options"><button class="choisi">Salarié<span>CDI, CDD ou intérim</span></button><button>Demandeur d’emploi<span>Inscrit à France Travail</span></button><button>Indépendant<span>Artisan, commerçant, libéral</span></button></div>
      ${bas('Continuer', 2)}` },
    { t: 'Ouvrir son ENT', d: 'Une fois inscrit, le stagiaire retrouve ses cours, sa présence et ses documents au même endroit.', h: `
      ${tete('Bonjour Inès', 'Cours à 9 h, salle 1')}
      <div class="jour"><div><time>9 h</time><p class="noir"><b>Art-thérapie</b>Les supports d’expression</p></div><div><time>12 h 30</time><p>Pause</p></div><div><time>14 h</time><p class="cadre"><b>Atelier pratique</b>Par groupes de deux</p></div></div>
      ${lignes([['Mes documents', '7'], ['Messages', '1 nouveau']])}
      ${bas('Signer ma présence', 3)}` },
    { t: 'Signer sa présence', d: 'La signature se fait au doigt. Elle arrive aussitôt dans l’appli Formation de Sihem.', h: `
      ${barre(2, 'Ma présence')}
      <p class="petit haut">Lundi 11 janvier, de 9 h à 12 h 30</p>
      <div class="pad"><svg viewBox="0 0 270 150"><path pathLength="1" d="M28 98C44 40 60 30 58 60S40 118 52 112 80 62 90 70 78 108 92 104 112 66 120 74 108 106 124 100 146 58 152 72 134 112 156 100 186 50 196 62 168 124 240 84"/></svg><span>Signez dans ce cadre</span></div>
      ${lignes([['Matin', 'En cours'], ['Après-midi', 'À 14 h']])}
      ${bas('Valider', 4)}` },
    { t: 'Suivre et finir', d: 'Supports de cours, évaluation, puis l’attestation à télécharger dès la fin de la session.', h: `
      ${barre(3, 'Art-thérapie')}
      ${lignes([['Jour 1', 'Terminé'], ['Jour 2', 'Terminé'], ['Jour 3', 'Terminé'], ['Évaluation finale', '17 sur 20']])}
      <section class="attestation"><p>Votre attestation est prête</p><span>Inès Carlier, 21 heures de formation</span></section>
      ${bas('Télécharger', 0)}` }
  ]
}];
