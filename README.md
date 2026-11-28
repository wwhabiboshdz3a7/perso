# Vitrine NEXORA

La vitrine premium de l'agence : une supernova 3D visqueuse, pilotée par le défilement, derrière un
site où le prospect teste les démos sans friction. Site à une page, en React, publié tel quel
(dossier `dist/`).

- **Domaine** : nexoraweb.fr
- **Contact** : nexora.pro.web@gmail.com
- **Démos présentées** : le catalogue `sites/demos` du dépôt (8 Premium, 23 Éco)

> **État d'avancement.** Toutes les sections sont en place (manifeste, showroom, « Pourquoi
> 10 000 € ? », méthode, équipe, contact, pied de page, formules du préréglage `halo`), ainsi que le
> bac à sable de test et le formulaire de contact. La cadence de 60 images par seconde reste à
> vérifier sur une vraie carte graphique (voir « Qualité et accessibilité »).

## Lancer le projet

```bash
npm install
npm run dev        # serveur de développement
npm run build      # construit le site dans dist/
npm run preview    # sert dist/ en local
```

Node 20.19 ou plus récent. Aucune requête externe au chargement : les polices (paquets `@fontsource`)
et les bibliothèques sont embarquées.

Pour tester les démos en local dans le bac à sable :

```bash
python3 -m http.server 8400 --directory ../perso/sites/demos    # le catalogue de démos
VITE_DEMOS_BASE=http://localhost:8400/ npm run dev
```

## Pile technique

React 19 et Vite, Tailwind CSS 4, Three.js avec `@react-three/fiber`, `@react-three/drei` et
`@react-three/postprocessing`, Framer Motion, Lenis (défilement fluide), Lucide (icônes).
Toutes les versions sont épinglées dans `package.json`.

## Organisation

```
src/
  config/
    brand.js           la marque : deux préréglages (nexora, halo), coordonnées, équipe, formulaire
    choregraphie.js    l'état de la scène 3D pour chaque chapitre (les « poses »)
    navigation.js      la liste des chapitres (en-tête, rail latéral)
    gabarits.js        les trois écrans du bac à sable (ordinateur, tablette, mobile)
  data/
    demos.js           le catalogue de démos affiché dans le showroom
  state/
    scene.js           état partagé : défilement, pointeur, chapitres, pose courante, allumage
    bacASable.js       démo ouverte (#demo=…) et démo à préremplir dans le contact
    chargement.js      progression réelle du préchargeur
    curseur.js         état du curseur personnalisé
  hooks/               défilement fluide, chapitre actif, palier de qualité, magnétisme,
                       inclinaison 3D des cartes, vidéo au survol, piège à focus
  lib/                 boucle d'animation, paramètres d'URL, paliers de qualité, maths,
                       envoi du formulaire (envoi.js), disponibilité d'une démo (sonde.js)
  shaders/             GLSL : bruit, noyau, couronne, particules, ondes, anneau, liaison, fluide
  components/
    canvas/            Scene, Regie, Supernova, Noyau, Couronne, Particules, OndesDeChoc,
                       AnneauHalo, EtoileDouble, Fluide (+ fluide/simulation.js), PostTraitement,
                       FondScene, FondSecours
    ui/                Prechargeur, Curseur, EnTete, RailChapitres, Bouton, Logo, Chapitre,
                       Revelation, FiltreGluant, Comparateur (avant / après),
                       DemoSandboxModal (+ bac/ : mesures, jauges, QR code),
                       showroom/ (carte phare, carte de la collection)
    sections/          Hero, Manifeste, Showroom, Pourquoi, Formules (préréglage halo),
                       Methode, Equipe, Contact, PiedDePage
  styles/              sections.css, bac.css, polices.css
scripts/
  generer-apercus.mjs  vignettes .webp du showroom (public/apercus/)
  generer-icones.mjs   icône PNG à partir de public/icone.svg
public/                aperçus, icônes, image de partage (og.jpg)
dist/                  le site construit, commité (voir « Publication »)
```

## La marque : `src/config/brand.js`

Tout ce qui relève de la marque vit dans ce fichier : nom, logo, domaine, signature, texte du héros,
couleurs, coordonnées, e-mail, point d'envoi du formulaire, équipe, liens sociaux, mentions légales.
Les couleurs alimentent les variables CSS **et** les uniformes des shaders : changer de marque
recolore aussi la 3D.

Deux préréglages :

| Préréglage | Sélection | Particularités |
|---|---|---|
| `nexora` (par défaut) | rien à faire | identité « Orange Supernova & Deep Void », section « Pourquoi 10 000 € ? » |
| `halo` | `VITE_BRAND=halo npm run build`, ou `?marque=halo` pour un simple aperçu | nom « halo » dont le « o » est l'anneau ambre, palette Nuit / Ivoire / Ambre / Corail, section « Formules » |

> **Attention, préréglage `halo`.** Le nom, la palette et surtout les prix (Lueur 349 €, Éclat 690 €,
> Aura 1 290 €, Orbite 49 € / mois) viennent d'un document interne **non validé**. La section
> « Formules » n'existe que dans ce préréglage. Ne pas publier sous cette marque avant validation
> (nom, dépôt de marque, domaine, prix).

À compléter dans `brand.js` avant la mise en ligne publique : téléphone, adresse, liens sociaux,
mentions légales (raison sociale, SIRET, responsable de la publication, hébergeur), et le point
d'envoi du formulaire si l'on ne veut pas du repli par e-mail.

## Les démos : `src/data/demos.js`

Une entrée par démo : identifiant, nom, métier, secteur, formule, accroche, ce qu'on peut y tester,
chemin ou adresse, aperçu, vidéo d'aperçu facultative, pile technique, scores Lighthouse facultatifs
avec leur date. Un modèle prêt à copier (« VTC Prestige ») figure en tête du fichier.

**Adresse des démos**, par ordre de priorité :

1. `VITE_DEMOS_BASE` si elle est définie ;
2. sinon, si le site est servi depuis `*.github.io`, le dossier voisin `../demos/` ;
3. sinon `https://wwhabiboshdz3a7.github.io/perso/demos/`.

Une démo peut aussi porter sa propre adresse complète (champ `url`).

**Aperçus.** Les vignettes sont embarquées avec le site (`public/apercus/`) : les cartes s'affichent
même si les démos sont injoignables. Pour les régénérer depuis le catalogue :

```bash
npm run apercus                                   # catalogue cherché à côté du dépôt
DEMOS_DIR=/chemin/vers/sites/demos npm run apercus
```

**Scores Lighthouse.** Ne renseigner `lighthouse` qu'avec des scores réellement mesurés, et leur
date. Sans ce champ, le site n'affiche aucun score.

## Le bac à sable : `src/components/ui/DemoSandboxModal.jsx`

Cliquer sur une démo l'ouvre dans un simulateur plein écran.

- **Trois gabarits** (`src/config/gabarits.js`) : ordinateur 1440 px, tablette 768 px, mobile
  393 px (iPhone 15 Pro). La démo est rendue à sa vraie largeur, puis l'appareil est mis à l'échelle
  pour tenir dans la fenêtre. Rotation paysage pour la tablette et le mobile.
- **Mesures honnêtes** : le temps de chargement est mesuré à l'instant dans le navigateur du
  visiteur. Les scores Lighthouse ne s'affichent que s'ils sont renseignés dans `demos.js` avec leur
  date ; sinon les jauges indiquent un objectif, libellé « objectif ».
- **Barre de contrôle** : recharger, nouvel onglet, QR code (pour ouvrir la démo sur son téléphone),
  « Commander une architecture similaire » (ferme le bac à sable et préremplit le formulaire).
- **Lien direct** : `#demo=<identifiant>` ouvre le site directement sur une démo.
- **Clavier** : `1` `2` `3` changent de gabarit, `P` pivote, `R` recharge, `Échap` ferme. Le focus
  reste dans le bac à sable tant qu'il est ouvert.
- Si la démo ne répond pas, un message propose de réessayer ou de l'ouvrir dans un nouvel onglet.

## Le formulaire de contact

Champs : nom, entreprise, e-mail, téléphone, démo qui vous a plu, budget, message. L'envoi suit
`marque.formulaire` dans `brand.js` :

- `pointEnvoi` défini (Formspree, fonction maison, ou `'/'` sur Netlify) : envoi en POST. Les
  attributs Netlify Forms sont présents, et `index.html` contient la copie statique du formulaire
  que Netlify lit au déploiement.
- `pointEnvoi` vide (réglage actuel) : le formulaire ouvre un e-mail prérempli vers l'adresse de
  l'agence, et propose de copier le message si rien ne s'ouvre.

## La scène 3D

Un canevas fixe, plein écran, vit derrière tout le site ; le contenu reste du vrai HTML par-dessus.

- **Noyau** : sphère déformée en lobes qui fusionnent, matière incandescente en convection lente.
- **Particules** : jusqu'à 72 000 grains en orbite, animés sur le GPU (coquille, disque, halo
  lointain), attirés par le pointeur avec retard, emportés par le fluide.
- **Ondes de choc** : fronts lumineux qui partent du noyau et poussent les particules.
- **Anneau halo** : le motif de signature ; il suit le pointeur, sert de repère aux étapes, puis
  encadre l'appel à l'action.
- **Étoile double** : deux étoiles reliées par un trait de constellation, qui fusionnent.
- **Fluide visqueux** : une vraie simulation de fluide sur le GPU (advection, diffusion visqueuse,
  projection de pression, textures en ping-pong). Le pointeur, le défilement et les astres y
  injectent de la force et de la chaleur. La viscosité se règle dans
  `src/config/choregraphie.js` (`REGLAGES.viscosite`).
- **Post-traitement** : lueur, aberration chromatique discrète, grain léger, vignette.

### Chapitres et poses

Chaque section du site est un **chapitre** ; chaque chapitre a une **pose** de scène (caméra, noyau,
particules, anneau…) décrite dans `src/config/choregraphie.js`. Au défilement, les poses de deux
chapitres voisins sont fondues en continu.

```jsx
import Chapitre from '../ui/Chapitre.jsx';

<Chapitre id="showroom">…</Chapitre>                  // pose « showroom »
<Chapitre id="tarifs" pose="formules">…</Chapitre>     // autre identifiant, pose existante
```

Pour ajouter un chapitre : écrire sa pose dans `POSES`, l'ajouter à `src/config/navigation.js`,
puis entourer la section d'un `<Chapitre>`.

Une pose peut porter deux variantes : `portrait` (mise en page en une colonne : mobile, tablette)
et `bas` (une colonne sur un écran large et bas : téléphone tenu à l'horizontale).

### Qualité et accessibilité

- Trois paliers (haut, moyen, bas) règlent la résolution, le nombre de particules, la finesse du
  fluide et le post-traitement. Le palier de départ est estimé d'après la machine, puis ajusté
  selon la cadence d'images mesurée. Version allégée sur mobile.
- Le rendu se met en pause quand l'onglet est masqué.
- **Mouvement réduit** (`prefers-reduced-motion`) : une image composée fixe, défilement natif.
- **Sans WebGL** : un fond CSS évoque la supernova, tout le site reste utilisable.
- Curseur personnalisé désactivé sur écran tactile.

### Paramètres d'URL pour les tests

| Paramètre | Effet |
|---|---|
| `?qualite=basse` \| `moyenne` \| `haute` | force un palier de qualité (pas d'adaptation) |
| `?capture` | saute le préchargeur, fige le temps : image déterministe (`?capture=12.5` choisit l'instant) |
| `?marque=halo` | aperçu d'un préréglage de marque |
| `?webgl=non` | force le repli sans WebGL |
| `?mouvement=reduit` | force le mode « mouvement réduit » |
| `?seul=noyau,halo` | n'affiche que certains calques (fluide, noyau, couronne, particules, ondes, halo, binaire) |

En mode capture, `window.__vitrine.pret` passe à `true` quand l'image est stable.
Lien direct vers une démo : `#demo=<identifiant>` (par exemple `#demo=aurele`).

## Publication

- `vite.config.js` utilise `base: './'` : le site construit fonctionne à la racine d'un domaine
  comme dans un sous-dossier (`https://…github.io/perso/vitrine/`). Pas de routeur : une seule page
  et des ancres.
- **`dist/` est commité.** Le système de publication du dépôt (Quai, sur GitHub Pages) publie le
  dossier `publish` du `netlify.toml` sans lancer de build. Après toute modification :
  `npm run build`, puis commiter `dist/`.
- `netlify.toml` : `command = "npm run build"`, `publish = "dist"`.
- GitHub Pages ne sert que des fichiers : les formulaires Netlify n'y fonctionnent pas. Sans point
  d'envoi défini dans `brand.js`, le formulaire de contact ouvre un e-mail prérempli.
- Référencement et partage : titre, description, Open Graph et JSON-LD `Organization` sont écrits
  dans `index.html` au moment du build, d'après la marque choisie. L'image de partage est
  `public/og.jpg` (capture du héros en 1200 × 630) ; l'icône est l'anneau (`public/icone.svg`).

## Crédits

Les entreprises présentées dans les démos sont fictives. Polices : Syne, Inter, JetBrains Mono,
Instrument Serif (licence SIL Open Font).
