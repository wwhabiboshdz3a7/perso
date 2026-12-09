// Vérification de l'utilisateur appelant : jeton valide, MFA (aal2), rôle en base.
import { admin } from './db.ts';
import { HttpError } from './http.ts';
import { fromB64url } from './core/crypto.ts';

export type Caller = { id: string; email: string; roles: string[]; aal: string };

export async function caller(req: Request): Promise<Caller | null> {
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token || token.split('.').length !== 3) return null;
  const { data, error } = await admin.auth.getUser(token);   // vérifie la signature et l'expiration côté Auth
  if (error || !data.user) return null;
  let aal = 'aal1';
  try { aal = JSON.parse(new TextDecoder().decode(fromB64url(token.split('.')[1]))).aal ?? 'aal1'; } catch { /* jeton illisible */ }
  const { data: roles } = await admin.from('user_roles').select('role').eq('user_id', data.user.id);
  return { id: data.user.id, email: data.user.email ?? '', roles: (roles ?? []).map((r) => r.role as string), aal };
}

/** Back-office : rôle de gestion ET session MFA, sinon 401 / 403. */
export async function requireBackoffice(req: Request, allowed = ['admin', 'owner', 'staff']): Promise<Caller> {
  const c = await caller(req);
  if (!c) throw new HttpError(401, 'Connexion requise.');
  if (c.aal !== 'aal2') throw new HttpError(403, 'Double authentification requise.');
  if (!c.roles.some((r) => allowed.includes(r))) throw new HttpError(403, 'Accès refusé.');
  return c;
}

/** Le gestionnaire peut-il agir sur ce logement ? (admin : tous ; propriétaire : les siens) */
export async function assertManages(c: Caller, propertyId: string) {
  if (c.roles.includes('admin')) return;
  if (!c.roles.includes('owner')) throw new HttpError(403, 'Accès refusé.');
  const { data } = await admin.from('properties').select('id').eq('id', propertyId).eq('owner_id', c.id).maybeSingle();
  if (!data) throw new HttpError(403, 'Accès refusé.');
}

export async function audit(c: Caller | null, action: string, entity: string, entityId: string | null, propertyId: string | null, after?: unknown) {
  await admin.from('audit_log').insert({ actor: c?.id ?? null, action, entity, entity_id: entityId, property_id: propertyId, after: after ?? null });
}
