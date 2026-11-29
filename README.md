# Vitrine NEXORA

La vitrine premium de l'agence : un trou noir en 3D, avec son disque de matière visqueuse en
rotation, piloté par le défilement, derrière un site où le prospect teste les démos sans friction. Site à une page, en React, publié tel quel
(dossier `dist/`).

- **Domaine** : nexoraweb.fr
- **Contact** : nexora.pro.web@gmail.com
- **Démos présentées** : le catalogue `sites/demos` du dépôt (8 Premium, 23 Éco)

Sommaire : [Lancer](#lancer-le-projet) · [Tester](#tester) · [Organisation](#organisation) ·
[Marque](#changer-de-marque--srcconfigbrandjs) · [Démos](#modifier-les-démos--srcdatademosjs) ·
[Bac à sable](#le-bac-à-sable) · [Formulaire](#le-formulaire-de-contact) · [Scène 3D](#la-scène-3d) ·
[Paliers de qualité](#paliers-de-qualité) · [Accessibilité](#accessibilité) ·
[Déployer](#déployer) · [Checklist](#checklist-avant-la-mise-en-ligne) · [Limites connues](#limites-connues)

## Lancer le projet

```bash
npm install
npm run dev        # serveur de développement
npm run build      # construit le site dans dist/
npm run preview    # sert dist/ en local
```

Node 20.19 ou plus récent. Aucune requête externe au chargement : les polices (paquets `@fontsource`)
et les bibliothèques sont embarquées.

Pour ouvrir les démos en local dans le bac à sable (sinon le site les cherche à leur adresse
publique) :

```bash
python3 -m http.server 8400 --directory ../perso/sites/demos    # le catalogue de démos
VITE_DEMOS_BASE=http://localhost:8400/ npm run dev
```

| Variable | Rôle |
|---|---|
| `VITE_BRAND` | préréglage de marque : `nexora` (par défaut) ou `halo` |
| `VITE_DEMOS_BASE` | adresse du catalogue de démos, avec la barre finale |

## Tester

```bash
npm test                 # logique d'adaptation des paliers de qualité (sans navigateur, une seconde)
npm run build
npm run test:smoke       # parcours du site construit dans un vrai navigateur (2 à 3 minutes)
```

La première fois, le navigateur du test doit être installé : `npx playwright install chromium`.

Le test de fumée (`tests/smoke.cjs`) sert `dist/` depuis un sous-dossier (`/perso/vitrine/`, comme sur
GitHub Pages) et vérifie :

- le préchargeur, l'allumage et le héros, puis le défilement à la molette jusqu'en bas de page
  (chapitres dans l'ordre, aucun débordement horizontal) ;
- le bac à sable : ouverture, gabarits rendus à 1440, 768 et 393 px, rotation, QR code, piège à
  focus, Échap, historique (fermer n'ajoute pas d'entrée, « précédent » ne rouvre pas la démo),
  bouton « précédent », « Commander une architecture similaire », formulaire prérempli,
  validation et confirmation ;
- le lien direct `#demo=<identifiant>` ;
- les adresses : un lien `#demo=` mal encodé ouvre le site normalement, une ancre de section
  (`#contact`, `#methode`) ouvre le site sur cette section, le focus y est placé ;
- le mobile en 390 px (menu, débordement, bac à sable en gabarit mobile) ;
- le mouvement réduit (image fixe, défilement natif) ;
- le préréglage `halo` ;
- le repli sans WebGL ;
- partout : aucune erreur dans la console, aucune requête en échec, aucune requête externe au
  chargement.

Les démos sont hébergées ailleurs : le test les remplace par une page factice, il ne dépend donc
pas du réseau. Options, par variables d'environnement :

| Variable | Effet |
|---|---|
| `SMOKE_SEULEMENT=bac,mobile` | ne lance que certains scénarios (`parcours`, `bac`, `direct`, `adresse`, `mobile`, `reduit`, `formules`, `halo`, `sanswebgl`) |
| `SMOKE_URL=https://…/` | teste une adresse déjà en ligne au lieu de `dist/` |
| `SMOKE_CAPTURES=dossier` | enregistre une capture d'écran à chaque étape clé |
| `SMOKE_GPU=1` | utilise la carte graphique (par défaut : rendu logiciel, plus lent mais identique partout) |
| `SMOKE_PORT=9090` | port du serveur local |

### Paramètres d'URL pour les essais

| Paramètre | Effet |
|---|---|
| `?qualite=basse` \| `moyenne` \| `haute` | force un palier de qualité (pas d'adaptation) |
| `?capture` | saute le préchargeur, fige le temps : image déterministe (`?capture=12.5` choisit l'instant) |
| `?marque=halo` | aperçu d'un préréglage de marque, sans reconstruire |
| `?webgl=non` | force le repli sans WebGL |
| `?mouvement=reduit` | force le mode « mouvement réduit » |
| `?seul=lentille,halo` | n'affiche que certains calques (lentille, fluide, particules, halo) |

En mode capture, `window.__vitrine.pret` passe à `true` quand l'image est stable.

## Pile technique

React 19 et Vite 8, Tailwind CSS 4, Three.js avec `@react-three/fiber`, `@react-three/drei`
(précompilation des shaders) et `@react-three/postprocessing`, Framer Motion, Lenis (défilement
fluide), Lucide (icônes). Toutes les versions sont épinglées dans `package.json`.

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
    bacASable.js       démo ouverte (#demo=…), démo ou formule à préremplir dans le contact
    filtreShowroom.js  filtre de la collection demandé depuis la section Formules
    chargement.js      progression réelle du préchargeur
    curseur.js         état du curseur personnalisé
  hooks/               défilement fluide, chapitre actif, palier de qualité, magnétisme,
                       inclinaison 3D des cartes, vidéo au survol, piège à focus
  lib/                 boucle d'animation (avec veille), paramètres d'URL, paliers de qualité,
                       maths, envoi du formulaire, disponibilité d'une démo, typographie
                       française, attribut inert partagé (inerte.js)
  shaders/             GLSL : lentille (marche de rayons du trou noir), particules, anneau halo,
                       fluide, rampe de couleurs
  components/
    canvas/            Scene, Regie, TrouNoir, Lentille (+ textureBruit.js), Particules,
                       AnneauHalo, Fluide (+ fluide/simulation.js), PostTraitement,
                       Prechauffage, FondScene, FondSecours, partage.js (état du système)
    ui/                Prechargeur, Curseur, EnTete, RailChapitres, Bouton, Logo, Chapitre,
                       Revelation, FiltreGluant, Comparateur (avant / après),
                       BacASable → DemoSandboxModal (+ bac/ : mesures, jauges, QR code),
                       showroom/ (carte phare, carte de la collection)
    sections/          Hero, Manifeste, Showroom, Formules (Éco et Premium),
                       FormulesHalo (préréglage halo), Methode, Equipe, Contact, PiedDePage
  styles/              sections.css, bac.css, polices.css
tests/
  paliers.test.mjs     adaptation des paliers de qualité (npm test)
  smoke.cjs            test de fumée du site construit (npm run test:smoke)
scripts/
  generer-apercus.mjs  vignettes .webp du showroom (public/apercus/)
  generer-icones.mjs   icône PNG à partir de public/icone.svg
public/                aperçus, icônes, images de partage (og.jpg, og-halo.jpg)
dist/                  le site construit, commité (voir « Déployer »)
```

Les textes du site s'écrivent normalement dans les sources. Les espaces insécables devant
« : ; ? ! » et dans les guillemets sont posées à l'affichage (`src/lib/typographie.js`).

## Changer de marque : `src/config/brand.js`

Tout ce qui relève de la marque vit dans ce fichier : nom, logo, domaine, signature, texte du héros,
titre et description pour les moteurs de recherche, image de partage, couleurs, coordonnées,
e-mail, point d'envoi du formulaire, équipe, liens sociaux, mentions légales. Les couleurs
alimentent les variables CSS **et** les uniformes des shaders : changer de marque recolore aussi la
3D.

Deux préréglages :

| Préréglage | Sélection | Particularités |
|---|---|---|
| `nexora` (par défaut) | rien à faire | palette « Orange Supernova & Deep Void », section « Formules » (Éco et Premium) |
| `halo` | `VITE_BRAND=halo npm run build`, ou `?marque=halo` pour un simple aperçu | nom « halo » dont le « o » est l'anneau ambre, palette Nuit / Ivoire / Ambre / Corail, section « Formules » |

`?marque=halo` change l'affichage dans le navigateur. Le titre, la description, l'image de partage et
les données structurées lus par les robots, eux, sont écrits au moment du build : pour publier
sous une autre marque, il faut construire avec `VITE_BRAND`.

> **Attention, préréglage `halo`.** Le nom, la palette et surtout les prix (Lueur 349 €, Éclat 690 €,
> Aura 1 290 €, Orbite 49 € / mois) viennent d'un document interne **non validé**. La section
> « Formules » n'existe que dans ce préréglage. Ne pas publier sous cette marque avant validation
> (nom, dépôt de marque, domaine, prix).

### Formules : prix et délai

La section « Formules » présente les deux formules du catalogue de démos, Éco et Premium
(`formules.offres` dans `brand.js`) : ce qu'elles contiennent, et pour chacune un lien vers ses
démos (la collection du showroom se filtre sur la formule) et un bouton qui ouvre le formulaire,
prérempli avec la formule. Deux champs par formule ne s'affichent que s'ils sont remplis :

| Champ | Rôle |
|---|---|
| `prix` | le tarif à afficher, par exemple « à partir de … € HT ». **Vide aujourd'hui** : aucun prix n'est inventé |
| `delai` | le délai de mise en ligne. Éco : « En ligne en 24 h, garanti » ; Premium : vide |

Le préréglage `halo` garde sa propre grille (Lueur, Éclat, Aura, Orbite) à la place de cette section.

Pour modifier un texte de marque (titre du héros, signature, section « Formules ») ou une
couleur : éditer le préréglage, puis `npm run build`. Pour une photo d'associé : déposer l'image
dans `public/` et renseigner `photo` dans `EQUIPE` (sans photo, l'initiale s'affiche).

## Modifier les démos : `src/data/demos.js`

Une entrée par démo. Pour en ajouter une : copier le modèle « VTC Prestige » placé en commentaire en
tête du fichier, le coller dans la liste `DEMOS`, puis adapter les champs.

| Champ | Rôle |
|---|---|
| `id` | identifiant unique ; sert au lien direct `#demo=<id>` |
| `nom`, `metier`, `accroche` | ce que la carte affiche |
| `secteur` | filtre du showroom (un des `SECTEURS`, ou un nouveau) |
| `formule` | `'premium'` ou `'eco'` |
| `aTester` | ce que le prospect peut essayer, rappelé dans le bac à sable |
| `chemin` ou `url` | chemin dans le catalogue de démos, ou adresse complète (prioritaire) |
| `apercu` | vignette embarquée, dans `public/apercus/` |
| `video` | facultatif : boucle lue au survol de la carte |
| `pile` | pile technique affichée dans le bac à sable |
| `lighthouse` | facultatif : scores **mesurés**, avec leur date |
| `phare` | `true` : carte mise en avant dans la grille bento (quatre au mieux) |
| `jumelle` | facultatif : `id` de la démo du même métier dans l'autre formule |

**Adresse des démos**, par ordre de priorité :

1. `VITE_DEMOS_BASE` si elle est définie au build ;
2. sinon, si le site est servi depuis `*.github.io`, le dossier voisin `../demos/` ;
3. sinon `https://wwhabiboshdz3a7.github.io/perso/demos/`.

**Aperçus.** Les vignettes sont embarquées avec le site (`public/apercus/`) : les cartes s'affichent
même si les démos sont injoignables. Pour les régénérer depuis le catalogue :

```bash
npm run apercus                                   # catalogue cherché à côté du dépôt
DEMOS_DIR=/chemin/vers/sites/demos npm run apercus
```

**Scores Lighthouse.** Ne renseigner `lighthouse` qu'avec des scores réellement mesurés, et leur
date. Sans ce champ, les jauges du bac à sable affichent un objectif, libellé « objectif » : jamais
un score inventé.

Après toute modification : `npm run build`, puis commiter `dist/`.

## Le bac à sable

Cliquer sur une démo l'ouvre dans un simulateur plein écran (`src/components/ui/DemoSandboxModal.jsx`,
chargé à la demande).

- **Trois gabarits** (`src/config/gabarits.js`) : ordinateur 1440 px, tablette 768 px, mobile
  393 px (iPhone 15 Pro). La démo est rendue à sa vraie largeur, puis l'appareil est mis à l'échelle
  pour tenir dans la fenêtre. Rotation paysage pour la tablette et le mobile.
- **Mesures honnêtes** : le temps de chargement est mesuré à l'instant dans le navigateur du
  visiteur. Quand la démo est servie depuis le même domaine que le site (publication GitHub
  Pages), une page en erreur est repérée et le temps s'affiche « Chargée en … ». Sur un autre
  domaine, le navigateur ne dit pas si la page a répondu sans erreur : le temps s'affiche
  « Page affichée en … », avec une note. Les scores Lighthouse ne s'affichent que s'ils sont
  renseignés dans `demos.js`.
- **Barre de contrôle** : recharger, nouvel onglet, QR code (pour ouvrir la démo sur son téléphone),
  « Commander une architecture similaire » (ferme le bac à sable et préremplit le formulaire).
- **Lien direct** : `#demo=<identifiant>` (par exemple `…/#demo=aurele`) ouvre le site directement
  sur une démo, sans attendre le préchargeur. Le trou noir s'allume quand le visiteur referme la
  démo. Le bouton « Copier le lien direct » donne ce lien. Une adresse mal encodée n'ouvre rien
  et le site s'affiche normalement.
- **Historique** : ouvrir une démo ajoute une entrée à l'historique du navigateur ; la refermer
  (Échap, bouton, « précédent ») revient à l'entrée d'avant, à la même position dans la page,
  le focus sur ce qui l'avait ouverte. Ouverte par un lien direct, elle se referme sans laisser
  d'entrée. La démo jumelle remplace la démo ouverte, sans nouvelle entrée.
- **Clavier** : `1` `2` `3` changent de gabarit, `P` pivote, `R` recharge, `Échap` ferme. Le focus
  reste dans le bac à sable tant qu'il est ouvert. Après un clic dans une démo servie depuis le
  même domaine, ces touches restent actives (sauf pendant une saisie dans la démo) ; sur un autre
  domaine, le navigateur réserve le clavier à la démo.
- **Téléphone tourné** pendant que le bac est ouvert : le gabarit suit l'orientation, tant que le
  visiteur ne l'a pas choisie lui-même.
- Si la démo ne répond pas, un message propose de réessayer ou de l'ouvrir dans un nouvel onglet.

## Le formulaire de contact

Champs : nom, entreprise, e-mail, téléphone, démo qui vous a plu, formule (Éco, Premium ou « Je ne
sais pas encore » ; aucun montant), message. Le formulaire est prérempli depuis le bac à sable (la
démo, et sa formule) et depuis la section Formules (« Choisir la formule … »). L'envoi suit
`FORMULAIRE` dans `brand.js` :

- `pointEnvoi` vide (réglage actuel) : le formulaire ouvre un e-mail prérempli vers l'adresse de
  l'agence, et propose de copier le message si rien ne s'ouvre. Rien n'est enregistré.
- `pointEnvoi: '/'` sur Netlify : Netlify Forms reçoit les messages. Les attributs nécessaires sont
  présents, et `index.html` contient la copie statique du formulaire que Netlify lit au déploiement.
- `pointEnvoi: 'https://formspree.io/f/…'` (ou une fonction maison) : envoi en POST à cette adresse.

Si l'envoi échoue, le visiteur garde son message et se voit proposer l'e-mail.

## La scène 3D

Un canevas fixe, plein écran, vit derrière tout le site ; le contenu reste du vrai HTML par-dessus.

- **Trou noir** (`Lentille.jsx`, `shaders/lentille.js`) : une marche de rayons écrite pour ce site.
  Chaque rayon part de la caméra et avance dans le champ de gravité, avec l'accélération des rayons
  lumineux autour d'une masse de Schwarzschild (a = −1,5 · Rs · h² · r / r⁵). On obtient l'horizon,
  d'un noir absolu, l'ombre (2,6 fois le rayon de l'horizon), l'arrière du disque rabattu en arc
  au-dessus et en dessous de l'ombre, et les étoiles de fond déformées près de l'horizon.
- **Disque d'accrétion** : fin et incandescent, du blanc doré au bord intérieur (la dernière orbite
  stable) vers l'ambre, l'orange puis un rouge profond qui se perd dans le vide. La matière tourne
  plus vite à l'intérieur (Kepler) ; un bruit transporté par cette rotation s'étire en spirales et en
  filaments. Effet Doppler relativiste : le côté qui vient vers nous est plus vif et plus chaud.
  À angle rasant, le disque s'épaissit. Les couleurs sont celles de la marque.
- **Anneau de photons** : un cercle fin et brillant au bord de l'ombre. C'est le halo de la marque.
- **Fluide visqueux** : une vraie simulation de fluide sur le GPU (advection, diffusion visqueuse,
  projection de pression, textures en ping-pong). Le pointeur et le défilement y déposent de la
  matière chaude ; un tourbillon calé sur le disque l'enroule et la fait tomber, l'horizon l'avale :
  de longues coulées lumineuses, comme du miel ou de la lave. La viscosité se règle dans
  `src/config/choregraphie.js` (`REGLAGES.viscosite`).
- **Matière accrétée** (`Particules.jsx`) : des milliers de filets de lumière qui spiralent vers
  l'horizon, de plus en plus vite, avec une traîne ; ils suivent le pointeur avec inertie et sont
  emportés par le fluide. Une poussière lointaine, ivoire et gris lune, tourne lentement autour.
- **Anneau halo** : posé sur l'anneau de photons, il sert de repère aux quatre étapes de la méthode
  (graduations et perle), puis encadre l'appel à l'action.
- **Deux trous noirs** (chapitre « Équipe ») : ils tournent l'un autour de l'autre avec leurs
  mini-disques, d'autant plus vite qu'ils se rapprochent, puis fusionnent. Les ondes
  gravitationnelles (une spirale à deux bras pendant l'approche, un train de fronts à la fusion)
  font onduler l'image ; il reste un trou noir plus grand.
- **Interactivité** : la vue suit le pointeur (parallaxe et inclinaison) ; le défilement accélère
  la rotation du disque et l'avive ; une pulsation lente l'anime.
- **Post-traitement** : lueur, aberration chromatique discrète, grain léger, vignette.

### Chapitres et poses

Chaque section du site est un **chapitre** ; chaque chapitre a une **pose** de scène (caméra, trou
noir, disque, particules, anneau…) décrite dans `src/config/choregraphie.js`. Au défilement, les poses de deux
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

### Chargement

- L'interface (React, Framer Motion, le site) pèse environ 165 Ko de JavaScript compressé et 18 Ko
  de styles. La scène 3D (three.js et la scène, environ 295 Ko compressés) est un module à part :
  un petit script en tête de `index.html` teste WebGL 2, puis l'annonce au navigateur pour qu'il
  se télécharge en parallèle, sans bloquer l'affichage. Sans WebGL (ou avec `?webgl=non`), elle
  n'est pas téléchargée du tout.
- Arrivée par un lien vers une section (`…/#contact`, ou rechargement après un clic dans le
  menu) : à la fin du préchargeur, la page s'ouvre sur cette section.
- Le préchargeur suit la progression réelle (interface, polices, aperçus, module 3D, première
  image). Les shaders de la scène sont compilés à ce moment-là, y compris ceux des calques encore
  cachés (`Prechauffage.jsx`) : pas d'à-coup de compilation au fil du défilement.
- Le bac à sable est chargé à la demande, et préchargé dès que le trou noir est allumé.
- Les bibliothèques sont rangées dans leurs propres fichiers (`react`, `motion`, `three`) : elles
  restent en cache quand le site est mis à jour.

## Paliers de qualité

Trois paliers règlent le coût de la scène (`src/lib/qualite.js`) :

| | `haute` | `moyenne` | `basse` |
|---|---|---|---|
| Résolution (plafond de densité de pixels) | 1,75 | 1,3 | 1 |
| Trou noir : résolution de la marche de rayons (part des pixels CSS) | 0,8 | 0,62 | 0,48 |
| Trou noir : pas au plus par rayon | 120 | 80 | 54 |
| Trou noir : longueur d'un pas (part de la distance à l'horizon) | 0,075 | 0,1 | 0,14 |
| Filets de matière (particules) | 30 000 | 18 000 | 9 000 |
| Grille du fluide (vitesse / teinture) | 160 / 512 | 112 / 320 | 72 / 192 |
| Itérations de pression / de viscosité | 22 / 10 | 14 / 6 | 8 / 3 |
| Lueur (niveaux) | 7 | 6 | 5 |
| Aberration chromatique | oui | non | non |
| Grain | oui | oui | non |

La marche de rayons est le poste le plus coûteux. Elle est rendue dans une texture à résolution
réduite, puis étirée sur l'écran : à 1440 × 900, cela fait 1152 × 720 rayons en `haute`, 893 × 558
en `moyenne` et 691 × 432 en `basse`. Seuls les rayons qui entrent dans la sphère d'influence du
trou noir sont suivis pas à pas ; les autres (et la fin de chaque trajet) sont déviés d'un coup,
par une formule exacte. Les pas sont longs loin du trou noir et courts près de l'horizon : un rayon
qui passe au large en fait une vingtaine, un rayon qui frôle l'anneau de photons quelques dizaines,
toujours sous le plafond du palier.

- **Palier de départ**, estimé sans mesure : `basse` sur mobile et en rendu logiciel ; `haute` avec
  au moins 8 cœurs et 8 Go de mémoire ; `moyenne` sinon.
- **Adaptation** : la cadence est mesurée par fenêtres de deux secondes. Deux fenêtres de suite
  sous 41 images/s (ou une seule sous 25) : on descend d'un palier, et on ne remontera plus à
  celui que l'on quitte. Quatre fenêtres de suite au-dessus de 57 images/s : on remonte d'un
  palier, au plus un cran au-dessus de l'estimation de départ. Trois secondes de repos suivent
  chaque changement.
- **Mobile** : particules réduites de 40 %, densité de pixels plafonnée à 1,5, marche de rayons
  à 0,6 des pixels CSS au plus et 20 % de pas en moins, pas d'aberration.
- **Pause** : le rendu 3D s'arrête quand l'onglet est masqué et quand une démo est ouverte dans
  le bac à sable. La boucle d'interface (`src/lib/boucle.js`) s'endort elle aussi quand rien ne
  bouge (bac à sable ouvert, mouvement réduit, fond sans WebGL) ; le moindre geste la réveille.
- **Mouvement réduit** : une image composée fixe, défilement natif, pas d'adaptation.
- **Sans WebGL** (ou si le contexte est perdu) : un fond CSS évoque le trou noir (ombre ronde,
  anneau, disque en ellipse, arc au-dessus de l'ombre).

Pour vérifier sur une machine, dans la console du navigateur :

```js
__vitrine.diagnostic            // palier, particules, densité de pixels, grille du fluide, rayons du trou noir, shaders compilés
__vitrine.ips                   // images par seconde mesurées
__vitrine.forcerPalier('haute') // impose un palier ; forcerPalier(null) rend la main à l'adaptation
```

Pour alléger ou enrichir un palier, modifier `PALIERS` ; pour changer les seuils, `SEUILS`. La
logique d'adaptation est couverte par `npm test`.

## Accessibilité

- Tout le contenu est dans le DOM, en vrai HTML ; le canevas 3D est décoratif (`aria-hidden`).
- Navigation au clavier complète : lien d'évitement, focus visibles, le focus suit les liens
  d'ancre, piège à focus dans le bac à sable, page inerte derrière le préchargeur, le menu mobile
  et le bac à sable.
- `prefers-reduced-motion` (ou `?mouvement=reduit`) : image fixe, défilement natif, textes
  affichés sans animation, aucune animation CSS décorative.
- Si l'interface plante, un message lisible (recharger la page, e-mail de l'agence) remplace
  l'écran noir (`src/components/ui/LimiteErreur.jsx`).
- Curseur personnalisé désactivé sur écran tactile.
- Le site a été passé à l'analyseur axe-core (règles WCAG 2.1 A et AA). Seul écart, voulu : les
  mots du manifeste sont estompés avant de s'allumer au défilement.

## Déployer

Le site construit est dans `dist/`, **commité**. `vite.config.js` utilise `base: './'` : le site
fonctionne à la racine d'un domaine comme dans un sous-dossier. Pas de routeur : une seule page et
des ancres.

Avant chaque publication :

```bash
npm test && npm run build && npm run test:smoke
git add -A && git commit -m "…" && git push origin vitrine
```

### Sur le système Quai du dépôt (GitHub Pages)

Rien à configurer : Quai publie chaque branche du dépôt sous son nom. Il lit `netlify.toml`, prend
le dossier `publish` (`dist`) et le met en ligne **sans lancer de build**. C'est pour cela que
`dist/` doit être à jour dans le commit.

1. Pousser la branche `vitrine` (commandes ci-dessus).
2. Attendre dix minutes au plus, ou lancer à la main le workflow « Quai · publication des projets »
   dans l'onglet Actions.
3. Le site est en ligne sur `https://wwhabiboshdz3a7.github.io/perso/vitrine/`. Les démos sont
   prises dans le dossier voisin, `…/perso/demos/`.

GitHub Pages ne sert que des fichiers : les formulaires Netlify n'y fonctionnent pas. Sur ce lien,
le formulaire de contact passe par l'e-mail prérempli (ou par un service comme Formspree si
`pointEnvoi` est renseigné).

### Sur Netlify

1. « Add new site » → « Import an existing project » → ce dépôt, branche `vitrine`.
2. Ne rien saisir : `netlify.toml` fournit la commande (`npm run build`) et le dossier (`dist`).
3. Variables d'environnement facultatives : `VITE_BRAND`, `VITE_DEMOS_BASE`.
4. Brancher le domaine `nexoraweb.fr` dans « Domain management ».
5. Pour recevoir les messages dans Netlify Forms : mettre `pointEnvoi: '/'` dans `brand.js`, puis
   activer la détection des formulaires dans « Forms ».

### Référencement et partage

Écrits dans `index.html` au moment du build, d'après la marque : titre, description, adresse
canonique, Open Graph et Twitter (image `public/og.jpg`, 1200 × 630, avec son texte alternatif),
données structurées JSON-LD `Organization`, icône (l'anneau : `public/icone.svg` et son PNG),
`robots.txt` et `sitemap.xml`. Les adresses absolues utilisent `url` de `brand.js`
(`https://nexoraweb.fr/`) : elles ne sont justes que lorsque ce domaine sert le site.

## Checklist avant la mise en ligne

- [ ] `brand.js` : téléphone, adresse, liens sociaux.
- [ ] `brand.js` : mentions légales (raison sociale, forme juridique, SIRET, responsable de la
      publication, hébergeur). Tant qu'elles sont vides, le pied de page affiche « à compléter ».
- [ ] Formulaire : choisir le point d'envoi (Netlify Forms, Formspree) ou garder l'e-mail prérempli,
      puis envoyer un vrai message de test. Si un service reçoit les messages, ajouter une phrase
      sur l'usage des données à côté du bouton d'envoi.
- [ ] Domaine : `nexoraweb.fr` pointe bien vers ce site (sinon corriger `url` dans `brand.js` et
      reconstruire : adresse canonique, image de partage et plan du site en dépendent).
- [ ] Cadence : ouvrir le site sur deux ou trois vraies machines (un portable récent, un portable
      modeste, un téléphone) et lire `__vitrine.ips` et `__vitrine.diagnostic` dans la console.
      Objectif : 60 images/s. Ajuster `PALIERS` au besoin.
- [ ] Démos : depuis le site en ligne, ouvrir trois démos, changer de gabarit, scanner un QR code
      avec un téléphone, envoyer un lien direct `#demo=…` à quelqu'un.
- [ ] Scores Lighthouse : soit les mesurer et les renseigner dans `demos.js` avec leur date, soit
      laisser les jauges sur « objectif ».
- [ ] Partage : coller l'adresse du site dans une messagerie et vérifier l'aperçu (titre,
      description, image).
- [ ] `npm test`, `npm run build`, `npm run test:smoke` : tout passe, `dist/` est commité.
- [ ] Préréglage `halo` : ne pas le publier tant que le nom et les prix ne sont pas validés.

## Limites connues

- La cadence réelle n'a pas été mesurée sur une carte graphique : le développement et les tests
  automatiques ont tourné en rendu logiciel. L'objectif de 60 images/s et les seuils des paliers
  restent à confirmer sur de vraies machines (voir la checklist).
- L'envoi du formulaire en POST n'a pas été essayé contre un vrai service.
- Dans le bac à sable, la touche Tab entre dans la démo affichée et parcourt ses éléments avant de
  revenir à la barre de contrôle : c'est le comportement normal d'un cadre intégré.
- Le temps de chargement affiché dans le bac à sable dépend de la connexion du visiteur et du cache
  de son navigateur. C'est une mesure, pas une promesse.

## Crédits

Les entreprises présentées dans les démos sont fictives. Polices : Syne, Inter, JetBrains Mono,
Instrument Serif (licence SIL Open Font).
