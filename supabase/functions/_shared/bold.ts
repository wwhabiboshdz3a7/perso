// Serrure Bold avec la clé API du portail Bold Pro (BOLD_API_KEY_ID / BOLD_API_KEY_SECRET).
// La clé ne peut pas ouvrir la porte elle-même : elle crée pour chaque séjour un utilisateur Bold
// jetable, un partage limité aux dates et sa « webkey », un lien d'ouverture utilisable depuis le
// navigateur du voyageur. Documentation : sesamsolutions.gitlab.io/public-documentation/integration
import { env } from './db.ts';

const API = 'https://api.boldsmartlock.com';
export const boldEnabled = () => env('BOLD_API_KEY_ID') !== '' && env('BOLD_API_KEY_SECRET') !== '';

// deno-lint-ignore no-explicit-any
async function api(method: string, path: string, body?: unknown): Promise<any> {
  const r = await fetch(API + path, {
    method,
    headers: { Authorization: 'Basic ' + btoa(`${env('BOLD_API_KEY_ID')}:${env('BOLD_API_KEY_SECRET')}`), Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(10_000),
  });
  const text = await r.text();
  if (!r.ok) throw new Error(`Bold a répondu ${r.status}.`);
  return text ? JSON.parse(text) : {};
}

let org: number | null = null;
async function organizationId(): Promise<number> {
  if (org) return org;
  const j = await api('GET', '/v1/organization');
  const id = Number(j?.id ?? j?.organizationId ?? (Array.isArray(j) ? j[0]?.id : NaN));
  if (!Number.isFinite(id)) throw new Error('Organisation Bold introuvable : la clé vient-elle du portail Bold Pro ?');
  return (org = id);
}

/** Accès d'un séjour : utilisateur jetable (sans e-mail réel), partage limité aux dates, lien d'ouverture. */
export async function createStayWebkey(deviceId: string, b: { id: string; ref: string; check_in: string; check_out: string }) {
  const orgId = await organizationId();
  const pattern = env('BOLD_GUEST_EMAIL');
  if (!pattern.includes('@')) throw new Error('Renseignez BOLD_GUEST_EMAIL (ex. acces+{ref}@votre-domaine.fr).');
  const user = await api('POST', '/v2/users', { organizationId: orgId, firstName: 'Voyageur', lastName: b.ref, externalId: b.id,
    emailAddress: pattern.replace('{ref}', b.ref.toLowerCase()), invitation: { sendEmail: false, expiration: `${b.check_out}T23:59:59Z` }, autoRemove: 'WEEK' });
  const userId = user?.userId ?? user?.id;
  if (!userId) throw new Error('Bold n’a pas créé l’utilisateur du séjour.');
  const share = await api('POST', '/v2/shares', { organizationId: orgId, source: { deviceId: Number(deviceId) }, receiver: { userId },
    permissions: { administrate: false, remoteActivate: true, assignKeyfob: false }, startDate: b.check_in, endDate: b.check_out, autoRemove: 'WEEK' });
  const shareId = share?.shareId ?? share?.id;
  if (!shareId) throw new Error('Bold n’a pas créé l’accès du séjour.');
  const url: string | undefined = share?.webKey ?? share?.webkey ?? (await api('POST', `/v2/shares/${shareId}/webkey`))?.webkey;
  if (!url || !/^https:\/\/[a-z0-9.-]*boldsmartlock\.com\//i.test(url)) throw new Error('Bold n’a pas renvoyé de lien d’ouverture.');
  return { shareId: String(shareId), url };
}

export async function removeStayAccess(shareId: string) {
  try { await api('DELETE', `/v2/shares/${encodeURIComponent(shareId)}/webkey`); } catch { /* déjà retiré */ }
  try { await api('DELETE', `/v2/shares/${encodeURIComponent(shareId)}`); } catch { /* déjà retiré */ }
}
