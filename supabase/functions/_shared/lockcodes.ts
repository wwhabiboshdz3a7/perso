// Codes de serrure par séjour (Nuki) : partagé par la console (renouveler) et l'espace voyageur (premier affichage).
import { HttpError } from './http.ts';
import { admin, secret } from './db.ts';
import { seal, unseal } from './core/crypto.ts';
import { createStayCode, removeStayCode } from './nuki.ts';

/** Serrure Nuki du logement, avec son jeton déchiffré (serveur seulement). */
export async function nukiLock(pid: string) {
  const { data: l } = await admin.from('locks').select('provider, device_id, api_token_enc').eq('property_id', pid).maybeSingle();
  if (l?.provider !== 'nuki' || !l.device_id || !l.api_token_enc) throw new HttpError(400, 'Choisissez « Nuki », renseignez l’identifiant de la serrure et son jeton d’API.');
  return { device_id: String(l.device_id), token: await unseal(l.api_token_enc, secret(), `lock-token:${pid}`) };
}

/** Nouveau code pour le séjour : l'ancien est retiré de la serrure. Validité : du jour d'arrivée à l'heure de départ (+ marge). */
// deno-lint-ignore no-explicit-any
export async function renewStayCode(b: any): Promise<string> {
  if (!['confirmed'].includes(b.status)) throw new HttpError(400, 'Le code se crée pour un séjour confirmé.');
  const lock = await nukiLock(b.property_id);
  const { data: p } = await admin.from('properties').select('checkout_time').eq('id', b.property_id).single();
  if (b.lock_auth_id) await removeStayCode(lock.token, lock.device_id, b.lock_auth_id);
  const r = await createStayCode(lock.token, lock.device_id, { ref: b.ref, from: `${b.check_in}T00:00:00.000Z`, until: `${b.check_out}T${p?.checkout_time ?? '11:00'}:00.000Z` })
    .catch((e) => { throw new HttpError(502, (e as Error).message); });
  await admin.from('bookings').update({ lock_code_enc: await seal(r.code, secret(), `lock-code:${b.id}`), lock_auth_id: r.authId }).eq('id', b.id);
  return r.code;
}

