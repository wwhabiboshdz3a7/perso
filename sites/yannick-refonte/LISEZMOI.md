# Module YB Sport Management (refonte du 20/12/2026)

Refonte complète des deux sites de Yannick Bouguima à partir de son site actuel, ybsm.agency :
même contenu (textes repris mot pour mot), même direction artistique (logo YB/SM, marine #0D1926,
or #C6A664, Montserrat). Plus aucune donnée inventée : ni faux téléphone, ni faux parcours, ni FAQ.

- `index.html` : version de base (sobre, rapide). Engagements, services, frise du parcours, transfert
  de Rod Fanni avec sa photo, réseau (8 championnats, 4 langues), actualités, contact par e-mail.
- `immersif/` : version immersive. Le logo se recompose à l'ouverture : « YB » et « SM » en image,
  la barre dorée en vrai relief métal (Three.js). Au défilement, les lettres s'écartent, la barre se
  détache et accompagne chaque section. Parcours en défilement horizontal, photo qui se dévoile,
  bandeau des championnats. Sans WebGL, la barre reste en image (aucune perte de contenu).
- `studio/` : tableau de bord installable (PWA) aux couleurs YBSM. Modèles de publication avec
  le logo officiel, éditeur de toutes les sections du site (engagements, services, parcours, transfert,
  contact), identité (titre, n° de licence, LinkedIn).
- `commun/marque/` : logo détouré (clair et sombre), lettres seules, barre dorée vectorisée
  (`barre-or.svg`, `barre.js` : contour relevé sur le logo officiel), favicon, photo du transfert.
- `commun/donnees.js` : tout le contenu, modifiable depuis le studio. Clé de stockage `ybsm-module-v2`
  (les anciennes données fictives des navigateurs sont ignorées).
- `vendor/` : three.js 0.187.0 et RoomEnvironment (licence MIT). Polices : Montserrat (SIL OFL).

À valider avec Yannick avant mise en ligne : accord écrit de Rod Fanni pour son nom et sa photo,
licence FFF en plus de la licence FIFA, affichage d'un téléphone, hébergeur pour les mentions légales.

En production : base de données (Supabase) à la place du localStorage, légendes par l'IA Claude
via une fonction serveur, publication Instagram par l'API officielle pour la version Pro.
Développé par Ibrahim et Elias (NODEA).
