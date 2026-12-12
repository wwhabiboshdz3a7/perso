# Stripe : ce qu'il reste à faire

Intégration : **formulaire de paiement intégré** (Checkout, `ui_mode: "form"`, API `2026-03-25.dahlia`).
Le paiement se fait sur la page de suivi de la réservation du site, plus sur une page Stripe à part.

## Valeurs à remplacer

Aucune valeur d'exemple dans le code : `mode`, `line_items` et `return_url` existaient déjà avec de vraies valeurs et ont été gardés.

**Fichier concerné :**
- [supabase/functions/_shared/stripe.ts](supabase/functions/_shared/stripe.ts)

| Champ | Valeur actuelle | À faire |
|-------|-----------------|---------|
| mode | `payment` | Rien : paiement unique d'un séjour (acompte ou total, puis solde). |
| return_url | page de suivi de la réservation (`/reservation/?ref=…&k=…`, ou `/en/booking/…`) | Rien : c'est l'ancienne `success_url`, réutilisée. |
| line_items | `price_data` calculé par le serveur (montant du séjour en EUR) | Rien : pas de Price ID, chaque séjour a son propre prix. |

## Paramètres configurés

Ces paramètres viennent de Checkout Studio et sont déjà réglés.

**Fichier concerné :**
- [supabase/functions/_shared/stripe.ts](supabase/functions/_shared/stripe.ts)

| Paramètre | Valeur |
|-----------|--------|
| ui_mode | `form` |
| billing_address_collection | `auto` |
| phone_number_collection | `{ enabled: false }` |
| automatic_tax | `{ enabled: false }` |
| submit_type | `auto` |
| integration_identifier | `custom_embedded_web_0001` |
| payment_method_collection | non envoyé (réservé au mode `subscription`) |

Paramètres retirés de l'appel : `success_url` (déplacée dans `return_url`), `cancel_url` (sans objet avec le formulaire intégré) et `locale` (`fr`/`en`, réglage géré par Checkout Studio).
Paramètres gardés : `customer_email`, `client_reference_id`, `metadata`, `payment_intent_data`, `expires_at`.

## Mise en place

1. **Clés** (Dashboard → Développeurs → Clés API). Ne jamais les mettre dans le dépôt.
   - Vitrine : `VITE_STRIPE_PUBLISHABLE_KEY=pk_test_…` dans `.env.local` (ignoré par git) ou dans les variables de l'hébergeur.
   - Serveur (fonctions Supabase) :
     ```bash
     supabase secrets set STRIPE_SECRET_KEY=sk_test_… STRIPE_WEBHOOK_SECRET=whsec_…
     ```
2. **Webhook** (Dashboard → Développeurs → Webhooks) :
   - adresse : `https://<projet>.supabase.co/functions/v1/stripe-webhook`
   - événements : `checkout.session.completed`, `checkout.session.expired`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `charge.refunded`
   - version d'API du point de terminaison : `2026-03-25.dahlia`
3. **Redéployer** les fonctions (`supabase functions deploy`) et reconstruire la vitrine avec la clé publiable : la CSP n'autorise `js.stripe.com` que si cette clé est présente.

## Fichiers modifiés

- `supabase/functions/_shared/stripe.ts` : paramètres Studio, API Dahlia, lecture du `client_secret`.
- `supabase/functions/booking-status/index.ts` et `_shared/core/schemas.ts` : action `checkout`, qui renvoie le `client_secret` de la session ouverte d'une réservation (accès par référence + clé privée).
- `apps/vitrine/src/status.ts` : charge Stripe.js depuis `https://js.stripe.com/dahlia/stripe.js` et monte le formulaire (`initCheckoutFormSdk`, `createForm`, `confirm`).
- `apps/vitrine/vite.config.ts` : CSP ouverte à Stripe (script, iframe, connexions) seulement si la clé publiable est configurée.
- `.env.example` : nouvelle variable `VITE_STRIPE_PUBLISHABLE_KEY`.

## Comment ça marche

1. Le voyageur réserve. Le serveur calcule le prix, crée la réservation et la session Checkout (`ui_mode: form`), puis renvoie l'adresse de la page de suivi avec `&payer=1`.
2. Cette page demande le `client_secret` au serveur (action `checkout`). Il n'est jamais stocké en base ni mis dans une URL. La page monte ensuite le formulaire Stripe dans une iframe.
3. Après le paiement, Stripe renvoie vers `return_url` (la page de suivi). La réservation n'est confirmée que par le webhook signé, ou par une relecture de la session côté serveur, jamais par le navigateur.
4. Le solde éventuel suit le même chemin, avec le bouton « Régler le solde ».

## Tester (mode test)

- Paiement accepté : `4242 4242 4242 4242`, date future, CVC quelconque.
- 3D Secure : `4000 0025 0000 3155`.
- Refusé : `4000 0000 0000 9995`.
- Voir https://docs.stripe.com/testing

## Prochaines étapes

- **Facturation (Invoicing)** : pour une facture PDF automatique après paiement, ajouter `invoice_creation: { enabled: true }` à la session (mode `payment`).
- **Taxes (Tax)** : `automatic_tax` est désactivé dans Studio. Pour l'activer, configurer Stripe Tax (adresse d'origine, enregistrement TVA), puis passer `automatic_tax.enabled` à `true` dans Studio et dans le code. La taxe de séjour reste calculée par le serveur.
- **Mise en ligne** : remplacer les clés `pk_test_`/`sk_test_` par les clés live, recréer le webhook en mode live.
- **Sécurité** : la clé secrète de test a circulé en clair dans une conversation. La régénérer (Dashboard → Clés API → « Faire pivoter ») avant de s'en servir.

## Ressources

- https://support.stripe.com
- https://docs.stripe.com/mcp
