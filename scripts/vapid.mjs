#!/usr/bin/env node
// Génère la paire de clés des notifications sur téléphone (Web Push, VAPID).
// Affiche les valeurs à copier ; n'écrit aucun fichier.
//   VAPID_PUBLIC_KEY   → secret des fonctions Supabase ET variable VITE_VAPID_PUBLIC_KEY de la console
//   VAPID_PRIVATE_JWK  → secret des fonctions Supabase uniquement
const { publicKey, privateKey } = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const raw = new Uint8Array(await crypto.subtle.exportKey('raw', publicKey));
const b64u = (u) => Buffer.from(u).toString('base64url');
const jwk = await crypto.subtle.exportKey('jwk', privateKey);
console.log(`VAPID_PUBLIC_KEY=${b64u(raw)}`);
console.log(`VAPID_PRIVATE_JWK='${JSON.stringify(jwk)}'`);
console.error('\nÀ enregistrer avec : npx supabase secrets set VAPID_PUBLIC_KEY=... VAPID_PRIVATE_JWK=\'...\' VAPID_SUBJECT=mailto:vous@domaine.fr');
