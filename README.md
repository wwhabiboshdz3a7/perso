# Interior Moderna — concept 3D

Refonte non officielle de la page « The Journal » d'interiormoderna.com, avec une histoire en 3D pilotée par le défilement : le lampadaire Gourd Chrome tourne, se démonte pièce par pièce, change de finition (chrome, laiton, gunmetal) puis s'allume quand la page passe du jour à la nuit.

- La lampe est modélisée en code avec Three.js (profils tournés + éclairage studio généré). Aucun fichier 3D à charger.
- Site 100 % statique : `index.html`, `style.css`, `main.js`, `scene.js`, plus `img/`, `fonts/` et `vendor/` (Three.js).
- Photos et textes : Interior Moderna. Projet d'entraînement, pas affilié à la marque.

## Lancer en local

    cd sites/moderna-3d && python3 -m http.server 8000

Puis ouvrir http://localhost:8000 (un serveur est nécessaire : les modules JS ne se chargent pas en `file://`).

## Déployer sur Vercel

1. Vercel → **Add New… → Project** → importer le dépôt `perso`.
2. **Branch** : celle qui contient ce dossier.
3. **Root Directory** : `sites/moderna-3d`.
4. **Framework Preset** : *Other*. Pas de commande de build, pas de dossier de sortie.
5. **Deploy**.

En ligne de commande : `cd sites/moderna-3d && npx vercel --prod`.
