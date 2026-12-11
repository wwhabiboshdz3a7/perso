# La Duranne : réservation en direct, la villa

Développé par wwhabiboshdz3a7.

Deux sites et une base :

| Dossier | Rôle | Adresse en production |
|---|---|---|
| `apps/vitrine` | Le site public : visite 3D de la villa au défilement, fiches logement, réservation, suivi, espace séjour, pages légales, FR/EN. | domaine principal |
| `apps/backoffice` | La console du propriétaire et du personnel : calendrier, réservations, paiements, prix, iCal, ménage, messages, comptes, journal. PWA, double authentification obligatoire. | **sous-domaine séparé**, aucun lien depuis la vitrine |
| `supabase/` | Base Postgres (RLS partout), fonctions Edge (Deno), tâches planifiées, tests d'attaque. | projet Supabase |

Tout ce qui touche à l'argent, aux droits ou à un secret est décidé **par le serveur** : prix et totaux (fonction `quote` / `create-booking`), confirmation (webhook Stripe signé, traité une fois), rôles (table `user_roles`, inaccessible en écriture), secrets (chiffrés AES-GCM, jamais lus par un navigateur). Le navigateur ne détient que la clé publique `anon`, protégée par RLS.

## Démo en ligne

- Vitrine : https://wwhabiboshdz3a7.github.io/perso/villa-duranne/
- Console : même adresse suivie de `console-98r1aq3x/` (non liée depuis la vitrine). Connexion de démo : `demo@console.test` / `demonstration`, puis le code à 6 chiffres affiché (en production, il vient de l'application d'authentification).

La démo n'est reliée à **aucune base** : c'est écrit à l'écran. Les réservations faites sur la vitrine restent dans le navigateur et apparaissent dans la console du même navigateur, calculées par le même code que le serveur. Rien n'est envoyé, rien n'est payé.

## Commandes

```bash
npm ci
```

```bash
npm run build          # les deux sites (dist/ de chaque app)
```

```bash
npm test               # noyau partagé : prix, dates, iCal, jetons, chiffrement, schémas (vitest)
```

```bash
npm run test:db        # migrations + tests d'attaque + 50 réservations simultanées (Postgres local)
```

```bash
npm run test:e2e       # construit la démo puis parcours complets dans Chromium (ordinateur + téléphone)
```

```bash
npm run demo           # démo statique dans demo/ (publiée par Quai sur GitHub Pages)
```

```bash
node scripts/captures.mjs   # captures d'écran dans docs/captures/
```

Développement : `npx vite apps/vitrine` et `npx vite apps/backoffice` (sans variables : mode démo).

## Documents

- [DEPLOIEMENT.md](DEPLOIEMENT.md) : mise en ligne pas à pas (Supabase, Stripe, Netlify ou Vercel, premier compte admin).
- [SECURITE.md](SECURITE.md) : chaque garantie, où elle est appliquée, quel test la prouve.
- [GUIDE_PROPRIETAIRE.md](GUIDE_PROPRIETAIRE.md) : la console expliquée, sans jargon.
- [DECISIONS.md](DECISIONS.md) : choix techniques et pourquoi.
- [AUTOCRITIQUE.md](AUTOCRITIQUE.md) : cinq défauts « faits par une IA » repérés et corrigés, et les limites connues.
- [captures/](captures/) : ordinateur et téléphone.
- `REFONTE_PROPOSITION.md` (racine) : la proposition validée avant la refonte (storyboard, matrice des droits).
