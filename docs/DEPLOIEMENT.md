# Mise en ligne

Ordre conseillé : base → fonctions → Stripe → les deux sites → premier compte. Compter une heure.
Aucun secret n'est jamais écrit dans un fichier du dépôt : ils vont dans les réglages de Supabase, de Stripe et de l'hébergeur.

## 0. Où héberger

- **Démo** : GitHub Pages (déjà en place, via Quai). Les conditions d'utilisation de GitHub Pages excluent un usage principalement commercial ou transactionnel, et Pages ne permet pas d'envoyer des en-têtes HTTP de sécurité. Il ne sert donc qu'à montrer la démo.
- **Production** : Netlify, Vercel ou Cloudflare Pages. Les fichiers `apps/*/netlify.toml` et `apps/*/vercel.json` sont prêts, en-têtes compris. Cloudflare Pages est le plus généreux en offre gratuite : mêmes réglages que Netlify (commande, dossier, variables), en-têtes à recopier dans un fichier `_headers`.
- La console vit sur **son propre sous-domaine** (par exemple `console.votre-domaine.fr`), comme un second site. Elle n'est liée nulle part depuis la vitrine et demande aux moteurs de ne pas l'indexer.

## 1. Supabase

1. Créer un projet (région Europe). Noter l'adresse `https://<ref>.supabase.co` et la clé `anon` (publique).
2. Dans *Database → Extensions*, activer `pg_cron` et `pg_net` (tâches planifiées). `btree_gist` et `pgcrypto` sont activées par les migrations.
3. Depuis ce dépôt :

```bash
npx supabase login
```

```bash
npx supabase link --project-ref <ref>
```

```bash
npx supabase db push --include-seed
```

(migrations + `supabase/seed.sql` : les deux logements, leurs réglages vides, aucun compte, aucun prix)

```bash
npx supabase config push
```

`config.toml` règle : jetons de 15 minutes, inscription publique fermée, TOTP, blocage après 5 mots de passe faux. Les durées de session (20 minutes d'inactivité, 12 heures au plus) demandent l'offre Pro ; sans elle, la console ferme quand même la session après 20 minutes d'inactivité côté navigateur.

4. Renseigner les adresses utilisées par les tâches planifiées et les e-mails (*SQL Editor*) :

```sql
update app_settings set site_url = 'https://votre-domaine.fr', functions_url = 'https://<ref>.supabase.co/functions/v1' where id = 1;
```

5. Secrets des fonctions (liste complète et commentée dans `supabase/.env.example`) :

```bash
npx supabase secrets set SITE_URL=https://votre-domaine.fr BACKOFFICE_URL=https://console.votre-domaine.fr ALLOWED_ORIGINS=https://votre-domaine.fr,https://console.votre-domaine.fr
```

```bash
npx supabase secrets set TOKEN_ENC_KEY="$(openssl rand -base64 48)"
```

```bash
node scripts/vapid.mjs
```

(copier les deux lignes affichées dans `npx supabase secrets set …`, avec `VAPID_SUBJECT=mailto:vous@domaine.fr`)

**Ne jamais changer `TOKEN_ENC_KEY` une fois en service** : les liens voyageurs, codes de secours et adresses de webhooks chiffrés deviendraient illisibles.

6. Déployer les fonctions :

```bash
npx supabase functions deploy
```

7. *Authentication → URL Configuration* : vérifier l'adresse du site et ajouter celle de la console dans les redirections autorisées.

## 2. Stripe

1. *Développeurs → Clés API* : copier la clé secrète.

```bash
npx supabase secrets set STRIPE_SECRET_KEY=sk_live_...
```

2. *Développeurs → Webhooks → Ajouter un point de terminaison* : `https://<ref>.supabase.co/functions/v1/stripe-webhook`, événements `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.expired`. Copier le secret de signature :

```bash
npx supabase secrets set STRIPE_WEBHOOK_SECRET=whsec_...
```

Sans clé Stripe, la vitrine propose des **demandes** (sans paiement) que le propriétaire accepte ou refuse dans la console.

## 3. E-mails (facultatif)

Créer un compte Resend, vérifier le domaine d'envoi, puis :

```bash
npx supabase secrets set RESEND_API_KEY=re_...
```

Régler l'expéditeur et l'adresse des alertes dans la console (*Réglages*). Sans clé, aucun e-mail ne part et la console le dit à chaque décision.

## 4. Les deux sites

Sur Netlify (ou Vercel), créer **deux sites** depuis ce dépôt :

| Site | Base directory / Root directory | Variables |
|---|---|---|
| Vitrine | `apps/vitrine` | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` |
| Console | `apps/backoffice` | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_VAPID_PUBLIC_KEY` |

Commande, dossier publié et en-têtes sont lus dans le `netlify.toml` / `vercel.json` de chaque dossier. Brancher le domaine sur la vitrine et le sous-domaine sur la console. La politique de sécurité du contenu (CSP) est écrite dans chaque page à la construction, avec l'adresse Supabase : reconstruire après tout changement d'adresse.

## 5. Premier compte administrateur

Les comptes de gestion ne s'inscrivent jamais seuls. Le premier se crée depuis un terminal (la clé `service_role` reste dans le terminal, jamais dans un fichier) :

```bash
SUPABASE_URL=https://<ref>.supabase.co SUPABASE_SERVICE_ROLE_KEY=... node scripts/create-user.mjs --email vous@domaine.fr --name "Prénom Nom" --role admin
```

La personne reçoit un lien pour choisir son mot de passe, puis active la double authentification à la première connexion. Les comptes suivants (propriétaire, personnel) se créent dans la console, écran *Comptes*.

## 6. Vérifications avant d'ouvrir

- Une réservation test en mode Stripe test (`sk_test_…`) : paiement, e-mail, apparition dans la console, lien de l'espace séjour.
- *Logements → Calendriers* : coller les adresses iCal d'Airbnb et de Booking, et donner à chaque plateforme son adresse d'export.
- *Logements → Fiche* : chiffres, adresse, coordonnées, numéro d'enregistrement ; *Prix* ; *Espace voyageur*.
- Pages légales : remplacer chaque mention « à compléter » (éditeur, hébergeur, SIRET éventuel, médiateur de la consommation).
