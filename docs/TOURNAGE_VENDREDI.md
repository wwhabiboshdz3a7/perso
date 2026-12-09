# Vendredi à la villa : photos et vidéo pour la visite

But : remplacer la maquette 3D par une visite **filmée**, réaliste et fluide. On commence dans le jardin, on voit la villa de trois quarts depuis la droite, on longe le bassin, on entre par la baie et on traverse le séjour.

## Comment je fabrique la visite

Les images de la visite viendront d'une **vidéo**, pas de photos isolées.

1. Je découpe ta vidéo en 150 à 250 images.
2. Le défilement de la page les fait avancer une par une, comme sur les sites de produits Apple.

Comme ce sont de vraies images de la villa, c'est réaliste, fluide sur téléphone et gratuit. Je n'ai besoin que de `ffmpeg`, qui est déjà installé.

Pourquoi ne pas fabriquer les images entre deux photos avec une IA : elle invente ce qu'elle ne voit pas. Ça donne des murs, des meubles et des vues qui n'existent pas, ce qui est trompeur pour des voyageurs qui réservent. Les outils qui le font bien sont en plus payants. Les photos servent donc à la galerie et à la couverture, et la vidéo sert à la visite.

## Avant de filmer (10 minutes)

- [ ] **Baie du séjour** : grande ouverte, rideaux tirés sur les côtés.
- [ ] **Toutes les lumières allumées**, dedans et dehors, y compris l'éclairage de la piscine.
- [ ] **Piscine** : sans bâche, propre. Transats alignés, parasol ouvert ou rangé, au choix.
- [ ] **Rien qui traîne** : poubelles, câbles, serviettes, chaussures, papiers, voiture devant la maison.
- [ ] **Vitres propres**, surtout celles de la baie : on passe tout près.
- [ ] **Rien de privé dans le champ** : numéro de rue, boîte aux lettres, digicode, alarme, courrier, photos de famille, maisons voisines en gros plan.
- [ ] **Personne dans le champ**, ni animal.

## Réglages du téléphone

- **Vidéo** : 4K à 60 images par seconde (30 si 60 n'est pas proposé).
- **Stabilisation à fond** : « Mode Action » sur iPhone, « Super stable » ou « Super steady » sur Android.
- **Exposition et mise au point verrouillées** : appui long sur l'écran (« Verrouillage AE/AF » sur iPhone), sinon l'image change de luminosité en passant de dehors à dedans.
- **Un seul objectif pendant toute la prise.** Le grand-angle 0,5× est idéal pour entrer dans la maison. Ne zoome jamais pendant la prise, sinon l'image saute.
- **Téléphone à l'horizontale**, à hauteur de poitrine (environ 1,40 m), bien droit et sans pencher.
- **Mode avion**, pour ne pas être coupé par un appel.

## La prise principale : le trajet (1 à 2 minutes)

Marche **deux fois plus lentement que d'habitude**, à vitesse constante, sans t'arrêter et sans tourner brusquement. Les virages se font en marchant, très doucement.

1. **Départ dans le jardin, côté droit de la villa.** Elle est vue de trois quarts. Reste 3 secondes immobile au départ.
2. Avance vers la maison en longeant le bassin. On doit voir l'eau, la terrasse et la façade.
3. Arrive face à la baie ouverte, puis **entre** sans t'arrêter sur le seuil.
4. Traverse le séjour vers le canapé, puis tourne lentement vers la salle à manger et la cuisine.
5. **Fin** : retourne-toi doucement vers la baie, pour voir le jardin et la piscine depuis l'intérieur. Reste 3 secondes immobile.

Fais **3 fois** le même trajet, je garderai la meilleure prise. Si tu as un stabilisateur (gimbal), utilise-le, mais ce n'est pas obligatoire.

## Deux moments de la journée

| Moment | Heure à Aix vendredi 11 décembre | Ce que ça donne |
|---|---|---|
| Plein jour | entre 11 h et 14 h | Les couleurs vraies, l'image la plus nette |
| Heure bleue | environ **17 h à 17 h 25** (coucher du soleil vers 16 h 50) | Ciel bleu nuit, intérieur doré : le « bleu et or » du site |

Fais la prise principale aux deux moments si tu peux. Si tu n'en fais qu'un, choisis **l'heure bleue**, avec toutes les lumières allumées. Elle ne dure qu'une vingtaine de minutes : sois prêt avant.

## En bonus : la même prise en vertical

Fais une prise du même trajet, téléphone **à la verticale**. Elle servira aux téléphones. Sans elle, je recadre la prise horizontale, ça marche aussi.

## Les photos (pour la galerie et les fiches)

Téléphone à l'horizontale, objectif 1×, HDR activé, à 1,20 ou 1,50 m de haut. Les lignes verticales des murs doivent rester droites : ne pas pencher le téléphone vers le haut ou vers le bas. Fais 2 ou 3 photos par vue.

**Dehors**
- [ ] La villa de trois quarts depuis la droite, la vue d'ouverture du site
- [ ] La façade de face, côté jardin
- [ ] Le bassin dans sa longueur, avec la maison au fond
- [ ] La terrasse, et le pool house s'il y en a un
- [ ] Le jardin : arbres, allée
- [ ] La vue depuis la terrasse vers le jardin

**Dedans**, chaque pièce prise depuis la porte ou depuis un coin, pour en voir le plus possible :
- [ ] Le séjour, dans les deux sens
- [ ] La salle à manger et la cuisine
- [ ] Chaque chambre
- [ ] Chaque salle de bain
- [ ] Quelques détails : matières, objets, la vue depuis une fenêtre

Refais les vues de dehors à l'heure bleue, lumières allumées.

## Option : un scan 3D réaliste (gratuit)

Si tu veux une vraie 3D réaliste qu'on parcourt librement, l'application gratuite **Scaniverse** (iPhone et Android) le fait.

1. Choisis le mode « Splat ».
2. Marche lentement autour de la villa, puis fais un scan séparé du séjour.
3. Exporte en `.ply` ou `.spz`.

Le résultat dépend beaucoup du scan : c'est un essai, et **la vidéo reste la base**.

## Pour m'envoyer les fichiers

- **Jamais par WhatsApp ni par Messenger** : ils compressent et abîment l'image.
- Mets les originaux (vidéos et photos) dans **un dossier Google Drive** nommé « Villa vendredi », puis dis-le-moi : je le récupère de mon côté.
- Si un fichier est trop gros, passe par WeTransfer et envoie-moi le lien.

## Ce que je fais ensuite

1. Je choisis la meilleure prise, je la stabilise si besoin et je corrige la lumière légèrement, sans rien inventer.
2. J'en tire 150 à 250 images en WebP : une série horizontale pour ordinateur, une verticale pour téléphone.
3. Elles remplacent la 3D dans la visite. Les textes des étapes restent les mêmes et se calent sur la vidéo.
4. Les photos vont dans la galerie de la fiche villa, par la console : les fiches et la couverture du site s'en servent directement.
5. Je retire la mention « image de synthèse » des écrans qui montrent de vraies images.
