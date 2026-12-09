# Décisions

Les choix qui engagent, et pourquoi. Chacun peut être revu ; les conséquences sont notées.

**Monorepo à trois dossiers, un noyau partagé.** `supabase/functions/_shared/core` contient le calcul des prix, des dates, l'iCal, les jetons et le chiffrement, en TypeScript pur. Il sert aux fonctions (Deno), à la démo (navigateur) et à l'aperçu des prix de la console. Un seul calcul, testé une fois : l'aperçu ne peut pas contredire ce que le serveur facture.

**Supabase plutôt qu'un serveur à soi.** Postgres apporte ce qui compte ici : RLS, contrainte d'exclusion contre les doubles réservations, verrous, déclencheurs d'audit, tâches planifiées. Les règles de sécurité vivent dans la base, là où un oubli côté code ne peut pas les contourner.

**Pas de mise à jour directe des réservations.** Ni le propriétaire ni l'admin n'ont le droit `UPDATE` sur `bookings` : accepter, annuler, rembourser passent par la fonction `backoffice`, qui vérifie, journalise et agit chez Stripe. Seuls les blocages se créent et se suppriment en direct.

**Stripe Checkout, sans compte voyageur obligatoire.** Le voyageur réserve sans s'inscrire ; il reçoit un lien privé (jeton dérivé de la clé d'idempotence, jamais stocké en clair). Le compte reste possible, facultatif. Sans clé Stripe, le site bascule en demandes de séjour.

**Prix vides plutôt qu'inventés.** Aucun prix, chiffre, avis ou adresse n'est inventé : la base est livrée vide, et un champ vide n'est pas affiché. Les images sont des rendus de la maquette, signalés « Image de synthèse ».

**Visite 3D en direct, avec repli.** Décision révisée à la demande du propriétaire : l'accueil est une scène three.js (WebGL) de nuit, bleu et or, où la caméra suit le défilement, du jardin jusqu'au séjour par la baie ouverte. La 3D (environ 150 ko compressés) ne se charge qu'après la page. Trois niveaux de qualité selon l'appareil (miroir d'eau et halo seulement sur les appareils puissants) ; si les premières images sont trop lentes, la définition baisse, puis la scène cède la place à une image fixe. Sans WebGL ou en mouvement réduit : image fixe et textes à la suite. Les mêmes modules produisent les images fixes (`npm run renders`), si bien que la scène en direct et les images ne divergent jamais.

**Vite sans framework, DOM construit sans `innerHTML`.** Deux sites statiques légers, aucune injection HTML possible depuis une donnée. GSAP + ScrollTrigger pour piloter la visite, Lenis pour le défilement.

**CSP stricte, styles posés par script.** `script-src 'self'` et `style-src 'self'` sans `unsafe-inline`. Les positions calculées (calendrier, barres de prix) passent par le CSSOM, que la CSP autorise, et non par des attributs `style`. Conséquence : la CSP est générée à la construction avec l'adresse Supabase ; il faut reconstruire si elle change.

**Console sur un sous-domaine, pas une route.** Pas de `/admin` à deviner, des en-têtes plus stricts (aucune permission, `no-referrer`, `noindex`), une session et un stockage séparés de la vitrine.

**Démo statique sur GitHub Pages.** Publiée par Quai depuis le dossier `demo/` versionné (Quai ne construit pas). La démo tourne sur un faux serveur local qui réutilise le vrai noyau ; tout est signalé à l'écran. En production : Netlify, Vercel ou Cloudflare Pages (voir DEPLOIEMENT).

**E-mails par Resend, notifications par Web Push.** Pas de SDK : appels HTTP simples. Web Push est chiffré de bout en bout (RFC 8291) et signé (VAPID) par notre propre code, testé.

**Personnes, pas profils techniques.** Trois rôles de gestion : admin (tout), propriétaire (ses logements), personnel (ménage et maintenance de ses logements, sans argent ni coordonnées). Le rôle `guest` est celui de tout compte voyageur.
