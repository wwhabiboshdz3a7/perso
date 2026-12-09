#!/usr/bin/env node
// Création d'un compte de gestion (admin, propriétaire, personnel) hors de la console :
// sert au premier administrateur, ou en secours. Ensuite, un admin invite depuis la console (écran Comptes).
//
//   SUPABASE_URL=https://<projet>.supabase.co SUPABASE_SERVICE_ROLE_KEY=... \
//     node scripts/create-user.mjs --email nom@domaine.fr --name "Nom Prénom" --role admin [--property villa --property appartement]
//
// La clé service_role se passe par l'environnement du terminal, jamais dans un fichier du dépôt.
// La personne reçoit un e-mail pour choisir son mot de passe ; la double authentification lui est imposée à la première connexion.
import { createClient } from '@supabase/supabase-js';
import { parseArgs } from 'node:util';

const { values: a } = parseArgs({ options: {
  email: { type: 'string' }, name: { type: 'string' }, role: { type: 'string' }, property: { type: 'string', multiple: true, default: [] },
  redirect: { type: 'string' },
} });
const fail = (m) => { console.error(m); process.exit(1); };
const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) fail('Variables SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY requises (dans le terminal, pas dans un fichier).');
const email = String(a.email ?? '').trim().toLowerCase();
if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fail('--email invalide.');
if (!['admin', 'owner', 'staff'].includes(a.role)) fail('--role : admin, owner ou staff.');
const name = String(a.name ?? '').trim().slice(0, 120);
if (!name) fail('--name requis.');
for (const p of a.property) if (!/^[a-z0-9-]{2,40}$/.test(p)) fail(`--property invalide : ${p}`);

const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const { data, error } = await db.auth.admin.inviteUserByEmail(email, { data: { name }, redirectTo: a.redirect || process.env.BACKOFFICE_URL || undefined });
if (error) fail(`Invitation impossible : ${error.message}`);
const id = data.user.id;
const step = async (label, q) => { const { error: e } = await q; if (e) fail(`${label} : ${e.message}`); };
await step('profil', db.from('profiles').upsert({ id, display_name: name }));
await step('rôle', db.from('user_roles').upsert({ user_id: id, role: a.role }));
for (const p of a.property) {
  if (a.role === 'owner') await step(`logement ${p}`, db.from('properties').update({ owner_id: id }).eq('id', p));
  if (a.role === 'staff') await step(`logement ${p}`, db.from('property_staff').upsert({ property_id: p, user_id: id }));
}
await step('journal', db.from('audit_log').insert({ actor: null, action: 'create_user', entity: 'user_roles', entity_id: id, after: { role: a.role, properties: a.property, via: 'script' } }));
console.log(`Invitation envoyée à ${email} (rôle ${a.role}${a.property.length ? ', logements ' + a.property.join(', ') : ''}).`);
