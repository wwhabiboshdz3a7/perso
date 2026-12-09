# Autocritique

Relecture faite sur les captures (`docs/captures/`, ordinateur et téléphone) avant livraison. D'abord ce qui sentait le site fait à la chaîne, puis les défauts trouvés en chemin, enfin les limites qui restent.

## Cinq tics corrigés

1. **Des énumérations à trois temps.** « Des volumes blancs, des baies noires, l'ombre nette de midi. », « Cyprès, cèdre, pool house : le jardin du jour au soir. » : trois images empilées, le rythme que tout générateur produit, et une liste qui décrit au lieu de montrer (les rendus le font déjà). Remplacées par une phrase courte qui légende l'image : « La villa, à midi. », « Le jardin, jusqu'à la nuit. ».
2. **Le tiret cadratin comme ponctuation universelle.** Titres de page, libellés du calendrier, légendes, badges de la console : une quarantaine d'occurrences. Remplacés selon le cas par un point médian (titres), une virgule, deux-points ou une nouvelle phrase.
3. **Les micro-libellés en capitales espacées.** Douze règles CSS mettaient en `UPPERCASE` avec `letter-spacing: .2em` des étiquettes de formulaire, des légendes et des sous-titres. Passés en casse normale, graisse 600, sans espacement ; les capitales restent pour la navigation et le sélecteur de langue, où elles servent.
4. **Le chargement rejoué à chaque visite.** L'introduction de l'accueil (cadran, puis ouverture en iris) revenait à chaque passage sur la page, retour compris. Elle ne joue plus qu'une fois par session ; ensuite, la page s'affiche directement.
5. **L'encre qui suit tout.** La tache d'encre du curseur passait sous les champs de formulaire et restait collée sur écran tactile après un toucher. Elle n'existe plus que sur souris (`hover: hover` et `pointer: fine`) et s'efface au-dessus des formulaires, du calendrier et du bandeau de démo.

## Défauts trouvés sur les captures, corrigés

- **Titres rognés** : le `overflow: hidden` de l'animation coupait les jambages (g, p, j) et le glissement horizontal. Remplacé par un `clip-path` qui ne coupe que le haut.
- **En-tête par-dessus le formulaire** sur téléphone, dans les pages intérieures : il n'y est plus fixé à l'écran et défile avec la page.
- **Bandeau de démo masquant le bouton de réservation** sur téléphone : il devient un petit bouton « Démo » repliable, en bas à gauche, et la page lui réserve sa hauteur.
- **Calendrier de la console décalé** une fois publié : la CSP refusait les attributs `style`. Les positions passent maintenant par le CSSOM.
- **Fenêtre de réservation restée ouverte** en changeant d'écran dans la console : toute navigation ferme les fenêtres.
- **Code de double authentification de la démo** montré seulement à la première connexion : il est affiché à chaque demande.
- **Promesse non tenue dans la purge** : l'écran disait « messages et signature effacés », la tâche nocturne ne le faisait pas. Elle le fait désormais.
- **Message trompeur** : « la console vous le signale » quand les e-mails ne sont pas configurés n'était pas vrai. Elle le signale désormais après chaque acceptation ou refus.

## Refonte bleu et or (accueil en 3D)

Le propriétaire trouvait l'accueil générique. Ce qui a changé :

- **Les couleurs** : bleu nuit `#0C1626`, or `#C9A45C` (or foncé `#7A5A22` pour le texte sur ivoire, contraste suffisant), ivoire `#F3EEE4`. Les anciens noms de variables pointent vers ces teintes, donc toutes les pages ont suivi.
- **L'en-tête** : une barre bleu nuit en cases, séparées par des filets or, avec le nom au centre et « Réserver » en or, toujours visible.
- **Les titres** : capitales droites en serif, petits mots en italique (« *Les* CYPRÈS *et le* CÈDRE »), composés automatiquement par `fancyTitle`.
- **L'accueil** : une visite 3D en direct (voir DECISIONS). La maquette a gagné des cyprès, un cèdre et des oliviers modelés feuille à feuille, des haies de lavande et de buis, des transats, un parasol, un pool house avec pergola, et surtout un rez-de-chaussée creux et meublé, dans lequel on entre.
- **Supprimés** : la tache d'encre du curseur, le chargeur à cadran, la maquette tournante à 72 images. La refonte a rendu les tics 4 et 5 ci-dessus sans objet.

Défauts vus sur les captures de la visite, corrigés : une ouverture trop lointaine et trop sombre (caméra rapprochée), des rayures d'ombre sur les murs intérieurs (décalage d'ombre), des baies éclairées en aplat d'or (dégradé de lumière), une lavande bleu vif, un parasol sur la trajectoire de la caméra (déplacé), une barre de progression verticale qui grandissait en largeur.

## Ce qui reste à savoir

- **L'intérieur de la visite est imaginé** pour la maquette : le texte du chapitre 4 le dit, et la mention « Image de synthèse · maquette d'intention » reste affichée. Les photos de la maison le remplaceront dans les fiches dès qu'elles seront ajoutées dans la console.
- **La 3D n'a été vérifiée qu'en rendu logiciel** (sans carte graphique). Sur un vrai téléphone, la fluidité est à constater ; le garde-fou bascule de lui-même en image fixe si l'appareil est trop lent.

- **Les images fixes sont des rendus de la maquette**, signalés comme tels. Elles sont à remplacer par des photos avant la mise en ligne.
- **Les pages légales** (mentions, confidentialité, conditions) ont leur structure ; les blancs (SIRET, hébergeur, médiateur) sont à remplir par le propriétaire.
- **La démo garde tout dans le navigateur** (stockage local). Rien n'est envoyé nulle part ; vider le cache remet la démo à zéro.
- **GitHub Pages n'envoie aucun en-tête HTTP.** La démo s'appuie sur la CSP en balise `meta` ; `frame-ancestors`, HSTS et les autres en-têtes n'existent qu'avec Netlify, Vercel ou Cloudflare, configurés dans le dépôt.
- **La durée maximale de session** (12 heures) demande l'offre Supabase Pro. Sans elle, restent le jeton de 15 minutes et la déconnexion après 20 minutes d'inactivité côté console.
- **Les tests de bout en bout** tournent sur la démo. Les fonctions serveur sont vérifiées par les tests du noyau et ceux de la base ; un essai réel avec Stripe en mode test reste à faire après déploiement (liste dans DEPLOIEMENT).
