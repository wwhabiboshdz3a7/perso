# Refonte : proposition à valider avant d'écrire du code

Ce document répond au point 5 (« Méthode ») de ton brief : (a) le storyboard, (b) la liste des
assets, (c) le schéma de base et la matrice de droits. Tant que tu ne l'as pas validé, aucun code
n'est écrit. L'ancien échafaudage `villa-duranne/` n'a jamais été commité : il sera supprimé.

Règle appliquée partout : **rien d'inventé**. Pas de prix, d'adresse, de surface, de note, d'avis
ni de statistique. Tout chiffre affiché vient de la base, saisi par le propriétaire. Un champ vide
ne s'affiche pas : on ne voit jamais « 0 € » ni « 4,9 ★ ».

---

## 0. Points à trancher (ils changent ce que je construis)

1. **« 5 univers, un par villa » alors qu'il n'y a que 2 logements** (la villa et l'appartement).
   En inventer 3 serait du contenu bidon. Ma proposition : la structure est **pilotée par la base**,
   un univers par logement publié. Aujourd'hui, 2 univers « logement » encadrés par 3 écrans qui ne
   sont pas des logements : ouverture, le lieu (la Duranne, le jardin), réserver. Cela fait bien
   5 écrans pleins. Un 3e logement ajouté au back-office crée son univers tout seul.
2. **Deux sites sur GitHub Pages, sur deux sous-domaines** : un dépôt GitHub n'a qu'**un** site
   Pages. Le monorepo construit les deux sites, puis le workflow publie le back-office dans un
   **second dépôt** (`<projet>-console`, rempli seulement par la CI avec une clé de déploiement) qui
   porte le sous-domaine. Il me faut **le nom de domaine** (ex. `villa-duranne.fr` et
   `console.villa-duranne.fr`).
3. **Limites de GitHub Pages à connaître** :
   - les conditions de GitHub interdisent d'y faire tourner un site de transactions commerciales.
     Je livre le workflow Pages comme demandé, mais avant d'encaisser de vrais paiements, la vitrine
     doit passer derrière Cloudflare (Pages, ou simple proxy DNS devant GitHub Pages) ;
   - pas d'en-têtes HTTP : la CSP passe par `<meta>`, et `frame-ancestors` / `X-Frame-Options` y
     sont impossibles. Pour le back-office, c'est une vraie faiblesse (clickjacking). Parade sans
     Cloudflare : script anti-iframe + actions sensibles toujours confirmées par une saisie.
     Avec Cloudflare devant, les vrais en-têtes sont posés. **Je recommande Cloudflare en proxy
     devant les deux sites** (gratuit, le code reste sur GitHub Pages).
4. **Le brief précédent** (synchronisation iCal Airbnb/Booking, serrure Bold, espace voyageur,
   PWA iPhone, livraison samedi) reste-t-il dans le périmètre ? Je propose : oui côté
   back-office et Supabase, mais derrière la refonte de la vitrine et la sécurité.
5. **Comptes voyageurs** : ton brief parle d'inscription (rôle `guest`). Le précédent voulait une
   réservation sans compte. Je propose : réservation possible sans compte (lien privé par
   séjour), compte facultatif pour retrouver ses séjours. À confirmer.

---

## 1. Concept

Trois propositions, une seule phrase chacune. Ma recommandation est la première.

- **« Chaque maison est un cadran : on la découvre à son heure. »**
  Chaque univers est une heure de la journée provençale (chaux du matin, ombre de midi, ambre du
  soir). La couleur, la lumière et le mouvement de chaque écran découlent de cette heure. Le fil
  conducteur est une aiguille d'ombre (l'ombre portée de l'objet héros) qui tourne au scroll.
  Référence directe à l'horlogerie (Cartier Watches & Wonders) sans la singer.
- « Chaque maison se révèle comme un tirage photographique » (révélateur, chambre noire).
- « Chaque maison se lit comme un plan d'architecte qui prend corps. »

La suite du document suit le **cadran**.

---

## 2. Storyboard (a)

Typographie : serif fine italique (Fraunces 300 italique, chiffres elzéviriens) en titres
énormes (clamp 12–22 vw), contre une sans grasse (Manrope 700, capitales espacées, petite taille)
pour les repères. Une phrase maximum par écran. Aucune étiquette « N° / FIG. », aucune pastille,
aucune carte, aucune grille de points.

Rythme : **L** = lent (silence, image qui respire), **R** = rapide (transition franche).
Tous les mouvements en `transform` / `opacity` / `clip-path`, défilement doux par Lenis,
ScrollTrigger pour l'épinglage.

| # | Écran | Couleur / lumière | Cadrage | Mouvement signature | Transition d'entrée | Rythme |
|---|---|---|---|---|---|---|
| 0 | **Chargeur** | encre `#14181B` | plein écran vide | une aiguille fine fait un tour pendant que les rendus se chargent (progression réelle, pas un minuteur) | — | L |
| 1 | **Ouverture** | chaux `#F3F0EA`, lumière du matin | objet héros (maquette de la villa, rendu détouré) au centre-bas, petit, beaucoup d'air ; titre en deux lignes, serif italique / sans grasse, calé à gauche | séquence d'images sur canvas : la maquette tourne de 0 à 90° au scroll, son ombre portée douce tourne comme une aiguille | sortie du chargeur : le noir se retire en **iris** (masque circulaire qui s'ouvre depuis l'aiguille) | L |
| 2 | **Univers « La villa »** — midi | chaux → ombre portée nette, accent ipé `#8A5A3C` | photo plein cadre (façade et baies) ; une phrase en bas à droite | **parallaxe en profondeur** : la photo est découpée en 2 plans (premier plan terrasse / fond façade), décalés au scroll | **zoom recadrage** : l'objet héros grossit jusqu'à devenir la photo (le cadre de l'objet s'ouvre sur l'image réelle) | R puis L |
| 3 | **Univers « La villa »** — le bassin, crépuscule | vert de piscine nuit `#0D2A2E`, touche ambre `#E2A55B` | cadrage serré à fleur d'eau | une vidéo courte en boucle (reflets), ou à défaut une lente translation horizontale de la photo | **wipe vertical** : un bloc vert plein descend comme une marée et dévoile l'image | R puis L |
| 4 | **Univers « L'appartement »** — fin d'après-midi | olive `#5E6650` en bloc plein, puis photo | photo cadrée haut, texte dans le bloc de couleur | le **recadrage** : la fenêtre de l'image se resserre au scroll (clip-path rectangle qui se rétrécit vers un détail) | **masque par la lettre** : le titre géant sert de fenêtre sur la photo, puis s'élargit jusqu'au plein cadre | R puis L |
| 5 | **Le lieu** — soir | encre, lumière ambre rare | rendu du jardin (cyprès, cèdre, pool house) en grand, légende minuscule | **séquence d'images** : le jour tombe sur la maquette (24 images, du jour au crépuscule) | **split horizontal** : l'écran précédent se fend en deux volets qui s'écartent | R puis L |
| 6 | **Réserver** | chaux, retour au matin (la boucle du cadran se ferme) | calendrier des disponibilités réelles, prix « à partir de » lu en base (masqué s'il est vide) | rien ne bouge : écran calme, outil | **fondu par l'ombre** : l'aiguille d'ombre balaie l'écran et laisse le calendrier derrière elle | L |

Partout :
- **Tache d'encre** qui suit le doigt ou le curseur : canvas 2D (métaballes floutées + seuil),
  20–30 particules, couleur liée à l'univers en cours, mode `multiply` sur fond clair. Sur
  mobile, elle naît au toucher et s'étale puis se résorbe. Désactivée en `prefers-reduced-motion`.
- Titres : révélation ligne par ligne (chaque ligne monte dans son propre masque), une seule fois.
- `prefers-reduced-motion` : pas de séquence ni de parallaxe ; chaque univers est une image fixe,
  les transitions deviennent des fondus de 200 ms.
- Mobile : mêmes univers, titres recomposés (pas réduits), séquences d'images en résolution
  divisée par deux, chargées une à une selon la position.

Pages intérieures (une par logement) : même grammaire, en plus calme. Galerie plein écran,
capacité et équipements saisis par le propriétaire, calendrier, réservation.

---

## 3. Assets (b)

### Ce que je peux produire moi-même (rendus de la maquette 3D, pré-calculés)

Je modélise la maison à partir de la description (volumes blancs, toits plats, annexe en bois,
baies noires, terrasse en ipé, piscine vert-noir, cyprès, cèdre, pool house). Tous ces rendus
portent la mention « Image de synthèse » tant que de vraies photos ne les remplacent pas.

| Rendu | Format | Usage |
|---|---|---|
| Tour de la maquette, 72 images (5° par image), fond transparent, ombre séparée | WebP avec alpha, 1600 px (800 px mobile) | objet héros, écran 1 |
| Ombre portée seule, 72 images | WebP alpha, niveaux de gris | aiguille d'ombre |
| Passage jour → crépuscule, 24 images, point de vue fixe sur le jardin | WebP 2400 px | écran 5 |
| 3 vues fixes (matin, midi, crépuscule) | JPEG + WebP 2400 px | repli `reduced-motion` et partage (Open Graph) |

Limite honnête : je n'ai pas Blender ici ; je rends avec three.js en local (éclairage physique,
ombres douces, tone mapping ACES). Le résultat est propre mais pas photoréaliste au niveau d'un
rendu Cycles. Si tu veux ce niveau, un graphiste 3D peut refaire ces mêmes plans dans Blender : je
fournis la liste exacte des caméras et des durées.

### Ce qu'il me faut de toi ou du propriétaire (je ne peux pas l'inventer)

- **Photos réelles**, à l'horizontale, au moins 3000 px de large :
  villa — façade et baies (midi), terrasse, piscine à fleur d'eau (crépuscule), annexe avec
  appliques allumées (nuit tombante), jardin (cyprès, cèdre, pool house), 4 à 6 intérieurs ;
  appartement — pièce de vie, chambres, salle de bain, terrasse, vue.
- **Vidéo** facultative : 6 à 8 s de reflets sur la piscine, plan fixe, au crépuscule.
- **Faits** : nombre de chambres et de lits, capacité, surface, équipements, heures d'arrivée et de
  départ, prix, taxe de séjour, numéro d'enregistrement en mairie, mentions légales (nom, SIRET).
- **Nom de domaine** et sous-domaine du back-office.

Sans les photos, les écrans 2, 3 et 4 utilisent les rendus de la maquette (villa) et, pour
l'appartement, un écran typographique sur bloc de couleur, sans fausse photo.

---

## 4. Schéma de base et matrice de droits (c)

### Tables (Postgres, RLS active sur toutes)

| Table | Contenu |
|---|---|
| `profiles` | id (= `auth.users.id`), nom affiché, téléphone. Créée par déclencheur à l'inscription. |
| `user_roles` | user_id, rôle (`guest`, `owner`, `staff`, `admin`), accordé par, date. **Aucune politique d'écriture** : seuls la fonction `grant_role` (réservée aux admins) et le seed écrivent. |
| `properties` | logement : `owner_id`, nom, textes FR/EN, capacité, équipements, quartier public, adresse précise (privée), publié oui/non |
| `property_staff` | personnel affecté à un logement (ménage, maintenance) |
| `rates`, `rate_periods` | prix de base et périodes (saisons, événements, ajustements en %) |
| `bookings` | logement, dates, `guest_id` (facultatif), statut, source (direct, Airbnb, Booking, blocage), montants **écrits par le serveur seulement**, contrainte d'exclusion `no_overlap` (btree_gist, `daterange` `[)`) |
| `idempotency_keys` | clé, utilisateur ou IP hachée, empreinte de la requête, réponse enregistrée, expiration |
| `payments` | réservation, session et intention Stripe, montant, statut, remboursements |
| `payment_events` | identifiant d'événement Stripe (clé primaire : traité une seule fois) |
| `cleaning_tasks`, `maintenance_tickets` | ménage et maintenance par logement, assignés au personnel |
| `channel_feeds` | liens iCal Airbnb / Booking, dernier état |
| `property_photos`, `reviews` | photos publiques ; avis réels uniquement (séjour terminé ou saisi par le propriétaire avec sa source) |
| `rate_limits` | compteur par (action, identifiant haché), fenêtre, niveau de blocage progressif |
| `audit_log` | qui, quoi, quand, avant / après, IP hachée. **Ajout seulement** : ni modification ni suppression, même pour un admin. |

Fonctions publiques minimales : disponibilités d'un logement (dates seules, aucune donnée
personnelle), prix « à partir de », logements publiés, avis publiés.

### Matrice de droits

L = lire, É = écrire (créer/modifier), — = aucun accès. « siens » = ses propres lignes ;
« ses biens » = les logements dont il est propriétaire ; « affectés » = les logements où il est
affecté comme personnel.

| Ressource | anon | guest | staff | owner | admin |
|---|---|---|---|---|---|
| Logements publiés (fiche publique) | L | L | L | L | L |
| Logement : adresse précise, réglages | — | L (pendant son séjour confirmé) | L affectés | L É ses biens | L É |
| Prix (`rates`, `rate_periods`) | via fonction publique | via fonction publique | — | L É ses biens | L É |
| Disponibilités (dates seules) | L | L | L | L | L |
| Réservations | — | L siennes | L affectés, sans montants ni coordonnées bancaires | L ses biens ; annuler, rembourser via fonction serveur | L, actions via fonction serveur |
| Création de réservation | via Edge Function | via Edge Function | — | blocage de dates sur ses biens | L É |
| Montants, statut de paiement | — | L siens | — | L ses biens | L |
| `payments`, `payment_events` | — | — | — | L ses biens | L |
| Ménage / maintenance | — | — | L É affectés | L É ses biens | L É |
| Photos, avis | L publiés | É son avis après séjour | — | L É ses biens | L É |
| `profiles` | — | L É le sien (nom, téléphone) | idem | idem | L |
| `user_roles` | — | L le sien | L le sien | L le sien | L ; É via `grant_role` |
| `audit_log` | — | — | — | L ses biens | L |
| `rate_limits`, `idempotency_keys` | — | — | — | — | — (fonctions serveur uniquement) |

Le back-office n'est utilisable qu'avec un rôle `staff`, `owner` ou `admin` **et** une session
MFA (`aal2`). Ces deux conditions sont dans les politiques RLS elles-mêmes : un jeton sans MFA ne
lit rien, même en appelant l'API directement.

### Défenses côté serveur (résumé)

- **Inscription** : Edge Function avec schéma zod strict (`email`, `password`, `name`, rien
  d'autre ; tout champ en plus fait échouer la requête). L'inscription publique directe de
  Supabase est désactivée. Le déclencheur de création de profil ignore les métadonnées et donne
  toujours le rôle `guest`.
- **Connexion, réinitialisation** : limites intégrées de Supabase Auth, plus un *hook* de
  vérification du mot de passe côté serveur qui bloque progressivement (1 min, 5 min, 1 h)
  après des échecs répétés sur un même compte.
- **Réservation et paiement** : prix recalculé par l'Edge Function ; clé d'idempotence
  obligatoire (requête refusée sans elle), réponse rejouée à l'identique pour la même clé,
  `Idempotency-Key` transmise à Stripe ; insertion dans une transaction avec la contrainte
  d'exclusion ; dates retenues 35 min pendant le paiement.
- **Webhook Stripe** : signature vérifiée à temps constant, tolérance 5 min, événement inscrit
  dans `payment_events` avant traitement, paiement relu chez Stripe avant confirmation.
- **Back-office** : MFA TOTP obligatoire, jeton d'accès de 15 min, déconnexion après 20 min
  d'inactivité, confirmation explicite et ligne d'audit pour chaque action sensible.
- **Front** : clé `anon` seulement, CSP stricte sans script en ligne, aucun `innerHTML` de
  données non échappées.

### Tests d'attaque (CI GitHub Actions, Supabase local en Docker)

Chaque test doit **échouer côté attaquant** pour que la CI passe :

1. s'inscrire avec `role: "admin"` / `isAdmin: true` → refusé, rôle `guest` en base ;
2. un `guest` écrit dans `user_roles` ou appelle `grant_role` → refusé ;
3. 50 requêtes de réservation simultanées avec la même clé → 1 réservation, 1 session Stripe ;
   50 webhooks identiques → 1 confirmation ;
4. ouvrir le back-office (lecture de `bookings`) avec un `guest`, ou un `owner` sans MFA → 0 ligne ;
5. un `guest` lit la réservation d'un autre `guest` → 0 ligne ;
6. un `guest` (ou le navigateur) envoie un prix ou modifie `rates` / `amount_total` → ignoré ou refusé ;
7. deux réservations sur des nuits qui se chevauchent → la seconde est refusée par la base ;
8. dépasser la limite de connexion / réservation → 429, puis blocage progressif.

---

## 5. Ce qui suit ton accord

1. Monorepo : `apps/vitrine`, `apps/backoffice`, `supabase/`, `packages/shared` (prix, schémas zod).
2. Supabase : migrations, RLS, fonctions, tests d'attaque en CI.
3. Rendus de la maquette, puis vitrine (univers, transitions, encre, chargeur).
4. Back-office : calendrier, réservations, paiements, propriétaires, ménage / maintenance, audit.
5. Workflow GitHub Actions : tests, puis publication des deux sites.
6. Captures ordinateur + mobile, liste de 5 éléments qui sentent encore l'IA, corrections.
