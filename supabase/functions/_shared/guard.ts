// Limitation de débit par IP hachée (jamais stockée en clair), avec blocage progressif en base.
import { rpc, env } from './db.ts';
import { HttpError } from './http.ts';
import { sha256Hex } from './core/crypto.ts';

export function clientIp(req: Request): string {
  return req.headers.get('cf-connecting-ip') ?? ((req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'inconnue');
}

/** Au plus `max` appels par `windowS` secondes pour cette action et cette IP (ou cet identifiant). */
export async function limit(req: Request, scope: string, max: number, windowS: number, subject?: string) {
  const key = `${scope}:${(await sha256Hex((subject ?? clientIp(req)) + '|' + env('TOKEN_ENC_KEY'))).slice(0, 32)}`;
  let r: { allowed: boolean; retry_after?: number };
  try { r = await rpc('rate_hit', { p_key: key, p_max: max, p_window: windowS }); }
  catch (e) { console.error(e); throw new HttpError(503, 'Service momentanément indisponible.'); }   // en cas de doute, on refuse
  if (!r.allowed) throw new HttpError(429, 'Trop de tentatives. Réessayez plus tard.', r.retry_after);
}
