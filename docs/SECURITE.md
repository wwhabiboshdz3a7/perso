# Sécurité

Principe : le navigateur n'est jamais cru. Chaque garantie est appliquée par la base ou par une fonction serveur, et prouvée par un test qui tourne en CI (`.github/workflows/ci.yml`, sur un vrai Postgres 17).

## Garanties et preuves

| Exigence | Où c'est appliqué | Preuve (test) |
|---|---|---|
| Aucun secret dans le dépôt ; le front n'a que la clé `anon` | Variables d'hébergement / secrets Supabase ; garde-fou dans `scripts/build-demo.sh` et la CI (recherche de clés Supabase, JWT, `sk_`, `rk_`, `whsec_`, clés privées, fichiers `.env`) | CI, étape « Aucun secret dans le dépôt » |
| Rôles non modifiables par l'utilisateur | `user_roles` : RLS sans écriture ; `grant_role` / `revoke_role` réservées à un admin en MFA, jamais sur soi-même ; inscription → toujours `guest` (déclencheur), champs en trop refusés (zod strict) | « inscription avec role=admin : seul le rôle guest est créé », « insert user_roles refusé », « grant_role refusé à un admin sans MFA », « un admin ne peut pas se donner de rôle » |
| Admins créés par seed/script ou par un admin | Inscription publique fermée (`config.toml`), `scripts/create-user.mjs`, action `create_user` (admin seulement, limitée à 10/heure) | idem ci-dessus |
| Lecture limitée à ce qu'on gère, et seulement en MFA | `app.manages()` / `app.works_on()` exigent `aal2` ; le personnel passe par `staff_schedule` (ni montants ni coordonnées) | « propriétaire sans MFA (aal1) : aucune réservation lisible », « seulement les réservations de SON logement », « personnel : ni montants ni coordonnées » |
| Prix et totaux calculés côté serveur | `quote` / `create-booking` recalculent tout depuis `rates` et `rate_periods` ; montants non modifiables (pas de droit UPDATE sur `bookings`) | « le prix de base ne change pas », « montants d'une réservation non modifiables », « même le propriétaire ne modifie pas un montant en direct » |
| 50 clics = 1 réservation, 1 paiement | Clé d'idempotence (navigateur) + verrou consultatif + contrainte d'exclusion `no_overlap` ; Stripe appelé avec `Idempotency-Key` ; session de paiement réutilisée | « 50 clics -> 1 réservation, la même référence renvoyée 50 fois », « 50 voyageurs… -> 1 seule réservation », « deuxième demande de paiement : la même session Stripe », e2e « cinquante clics : une seule demande » |
| Jamais deux séjours sur les mêmes nuits | Contrainte d'exclusion Postgres (`btree_gist`) sur les séjours actifs | « chevauchement refusé par la contrainte no_overlap », « arrivée le jour du départ précédent : accepté » |
| Webhook Stripe signé et traité une fois | Signature HMAC vérifiée à temps constant (5 min de tolérance), `claim_event` (une ligne par événement), paiement relu chez Stripe, montant comparé | « webhook rejoué : traité une seule fois », « montant insuffisant : non confirmé », « 50 webhooks identiques -> 1 confirmation » |
| Limitation de débit progressive | `rate_hit` : fenêtre glissante puis blocage croissant en cas de récidive ; en cas de doute (base indisponible), refus | « 6e essai bloqué », « récidive : niveau de blocage supérieur » |
| Comptes protégés contre la force brute | Crochet `hook_password_verification` : blocage après 5 échecs | « compte bloqué après 5 échecs, même avec le bon mot de passe » |
| Journal inaltérable | `audit_log` : déclencheurs sur les tables sensibles + actions serveur ; ni UPDATE ni DELETE, même pour un admin | « audit_log non effaçable / non modifiable », e2e « accepter une demande… » (entrée visible dans le Journal) |
| Secrets jamais lus par un navigateur | Code de secours, adresses et jetons des webhooks, jetons voyageurs : chiffrés AES-GCM (`TOKEN_ENC_KEY`), contexte lié à l'objet ; colonnes chiffrées retirées des droits de lecture | « cron_secret illisible, même pour l'admin », « adresses des webhooks illisibles », « code de secours chiffré illisible » |
| Entrées validées | zod strict sur chaque fonction (champ inconnu = refus), taille de corps limitée, origines autorisées (`ALLOWED_ORIGINS`) | tests unitaires `tests/unit/server.test.ts` |
| En-têtes de sécurité | CSP par page (`script-src 'self'`, sans `unsafe-inline`), plus en-têtes HTTP dans `netlify.toml` / `vercel.json` : `frame-ancestors 'none'`, HSTS, `nosniff`, `Referrer-Policy`, `Permissions-Policy` | e2e « CSP stricte et aucun lien vers la console », « la console refuse de s'afficher dans un cadre » |
| Console séparée | Sous-domaine à part, aucun lien depuis la vitrine, `noindex`, refus d'affichage en cadre, MFA obligatoire, déconnexion après 20 minutes d'inactivité | e2e « mauvais mot de passe puis mauvais code : refusés » |
| Actions sensibles confirmées | Annuler, rembourser, accepter, refuser, changer les adresses iCal, nommer un admin : saisie d'un mot (souvent la référence) puis action serveur journalisée | e2e « accepter une demande exige de saisir sa référence » |
| Données personnelles (RGPD) | Export complet par réservation ; purge nocturne : photos d'état des lieux après 60 jours, coordonnées, messages et signataire après 36 mois (réglables) ; aucune donnée personnelle dans les journaux | fonction `cron` (tâche `nightly`) |

## Liste complète des tests de la base

`npm run test:db` (migrations, seed, puis chaque attaque jouée sous le rôle concerné) :

- inscription avec role=admin : seul le rôle guest est créé
- insert / update de user_roles refusés ; grant_role refusé à un guest, à un propriétaire, à un admin sans MFA, à soi-même
- un admin en MFA peut attribuer un rôle, et c'est tracé
- guest : aucune réservation, aucun paiement, aucun prix, aucun audit lisible ; `my_bookings` ne renvoie que ses séjours
- anon : seulement les dates indisponibles
- propriétaire : rien sans MFA, seulement son logement avec MFA ; ne change ni de propriétaire ni les montants
- personnel : planning de son logement, sans montants ni coordonnées
- prix : un guest ou un autre propriétaire ne les change pas ; le propriétaire du logement oui, tracé avant/après
- `create_booking_tx` et `settle_payment` réservés au serveur
- chevauchement refusé ; arrivée le jour du départ acceptée ; retenue de 35 minutes qui expire et libère les dates
- même clé d'idempotence avec une autre demande : refus ; même session Stripe renvoyée
- webhook rejoué sans effet ; montant compté une fois ; montant insuffisant non confirmé
- limitation de débit : 5 essais, blocage, récidive plus longue ; compte bloqué après 5 mots de passe faux
- journal non effaçable, non modifiable, cloisonné par logement
- RLS active sur toutes les tables ; secrets (cron, webhooks, code de secours) illisibles même pour l'admin
- concurrence : 50 clics → 1 réservation ; 50 voyageurs → 1 réservation ; 50 webhooks → 1 confirmation

## Signaler une faille

Écrire au propriétaire du dépôt (pas d'issue publique). Ne pas tester sur le site en production : la démo et `npm run test:db` suffisent.
