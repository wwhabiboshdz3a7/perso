// Inscription d'un voyageur. Liste blanche stricte (email, mot de passe, nom) : tout autre champ,
// dont « role » ou « isAdmin », fait échouer la requête. Le rôle est toujours « guest » (déclencheur en base).
// L'inscription publique directe de Supabase Auth est désactivée : ce point d'entrée est le seul.
import { HttpError, readJson, serve } from '../_shared/http.ts';
import { limit } from '../_shared/guard.ts';
import { admin } from '../_shared/db.ts';
import { SignupInput, firstIssue } from '../_shared/core/schemas.ts';

serve(async (req) => {
  await limit(req, 'signup', 5, 3600);
  const parsed = SignupInput.safeParse(await readJson(req));
  if (!parsed.success) throw new HttpError(400, firstIssue(parsed.error));
  const { email, password, name } = parsed.data;
  await limit(req, 'signup-email', 3, 86400, email);
  const { error } = await admin.auth.admin.createUser({ email, password, email_confirm: false, user_metadata: { name } });
  // Même réponse que l'adresse existe ou non : on ne révèle pas quels comptes existent.
  if (error && !/already|registered|exists/i.test(error.message)) { console.error(error.message); throw new HttpError(400, 'Inscription impossible.'); }
  if (!error) await admin.auth.resend({ type: 'signup', email }).catch(() => undefined);
  return { ok: true, message: 'Si cette adresse est valide, un e-mail de confirmation vient de partir.' };
});
