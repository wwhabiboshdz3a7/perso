# Module YB Sport Management (démo NODEA)

Démo statique, sans serveur, données fictives gardées dans le navigateur (localStorage).

- `index.html` : site version de base (celle recommandée pour Yannick)
- `immersif/` : même site, version immersive (scène 3D Three.js, animations au défilement)
- `studio/` : tableau de bord installable (PWA) : accueil et semaine, création de publications
  (photo → 6 modèles aux couleurs du site → image 4:5, story 9:16 ou Reel animé MP4/WebM),
  légende proposée, vérification des règles FFF, publications, gestion du site, identité (DA)
- `commun/` : données, modèles de dessin, règles, légendes, polices
- `vendor/` : three.js 0.187.0 (licence MIT)

En production : base de données (Supabase) à la place du localStorage, légendes par l'IA Claude
via une fonction serveur (clé au nom du client, plafond de dépense), publication Instagram par l'API
officielle pour la version Pro. Polices : Barlow Condensed, DM Sans, Lora (SIL OFL).
Développé par Ibrahim et Elias (NODEA).
