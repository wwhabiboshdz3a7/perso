# Module YB Sport Management (refonte du 20/12/2026, version noir et blanc)

Refonte des deux sites de Yannick Bouguima à partir de son site actuel, ybsm.agency. Le contenu
vient de son site (aucune donnée inventée : ni faux téléphone, ni faux parcours). La direction
artistique passe en noir et blanc pur (#000 / #fff, gris #5c5c5c, #a6a6a6, #ededed) avec une seule
famille de police, Archivo (variable en largeur et en graisse) : titres en version élargie, texte
courant en largeur normale. Le grand titre de l'accueil s'ouvre en largeur au chargement. Logos
monochromes. L'ancienne charte marine et or reste disponible dans le studio (palettes).

- `index.html` : version de base. Accueil, transfert de Rod Fanni (photo retravaillée en noir et
  blanc), engagements, services, parcours, réseau et langues, FAQ, contact.
- `services/<slug>/` : une page par service (représentation, accompagnement de carrière, relations
  avec les clubs). `contact/` et `mentions-legales/`.
- `immersif/` : version immersive, même contenu. La barre du logo en relief chromé (Three.js)
  accompagne chaque section. Sans WebGL, le contenu reste complet.
- `studio/` : tableau de bord installable (PWA). Modèles de publication, éditeur du site, identité.

## Référencement
Les pages sont écrites en HTML complet (pré-rendu), lisibles par Google sans JavaScript : balises
title et description par page, canonical vers https://www.ybsm.agency, Open Graph (`og-ybsm.jpg`),
données structurées JSON-LD (agence, personne avec licence FIFA, FAQ, fil d'Ariane, services),
`sitemap.xml`, `robots.txt`, textes alternatifs et dimensions des images.

Régénérer après une modification de `commun/donnees.js` :
- aperçu (non indexé) : `node outils/construire.mjs`
- mise en ligne sur ybsm.agency : `node outils/construire.mjs --prod`

Dans la démo, les changements faits dans le studio sont gardés dans le navigateur (clé
`ybsm-module-v3`) et la page se réaffiche avec eux. En production, ils passeront par la base de
données puis par une régénération des pages.

## À valider avec Yannick avant mise en ligne
Accord écrit de Rod Fanni pour son nom et sa photo, licence FFF en plus de la licence FIFA,
affichage d'un téléphone, hébergeur pour les mentions légales, textes des pages services et de la
FAQ (rédigés à partir de son site).

En production : Supabase à la place du localStorage, légendes par l'IA via une fonction serveur,
publication Instagram par l'API officielle pour la version Pro.
`vendor/` : three.js 0.187.0 (MIT). Polices : Archivo et Montserrat (SIL OFL).
Développé par Ibrahim et Elias (NODEA).
