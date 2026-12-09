// Logique de réservation côté serveur, indépendante de Deno et de Supabase (dépendances injectées) :
// la fonction Edge fournit l'accès base et Stripe, les tests fournissent des doublures.
//
// Anti double réservation, quatre niveaux :
//  1. navigateur : bouton bloqué au premier clic (confort, pas une sécurité) ;
//  2. clé d'idempotence obligatoire, index unique en base, transmise à Stripe (Idempotency-Key) ;
//  3. contrainte d'exclusion no_overlap en base, dans la même transaction ;
//  4. dates retenues 35 minutes pendant le paiement, page Stripe expirée à 31 minutes.
import { b64url, bookingRef, hmacSha256, safeEqual, sha256Hex } from './crypto.ts';
import { quote, toCents, type Quote, type RatePeriod, type Rates } from './pricing.ts';
import type { CreateBookingInputT } from './schemas.ts';
import type { ISODate } from './dates.ts';

export type PropertyForBooking = { id: string; published: boolean; capacity: number | null; name_fr: string; name_en: string };

export type TxResult =
  | { error: 'dates_taken' | 'idempotency_mismatch' }
  | { error?: undefined; replay: boolean; id: string; ref: string; status: string; kind: 'payment' | 'request'; checkout_url?: string | null; stripe_session_id?: string | null };

export type BookingDeps = {
  secret: string;                 // TOKEN_ENC_KEY : dérive les jetons privés
  siteUrl: string;
  today: ISODate;
  termsVersion: string;
  stripeEnabled: boolean;
  load(propertyId: string): Promise<{ property: PropertyForBooking; rates: Rates; periods: RatePeriod[] } | null>;
  createTx(p: Record<string, unknown>): Promise<TxResult>;
  stripeCheckout(o: { bookingId: string; ref: string; amountCents: number; email: string; description: string; successUrl: string; cancelUrl: string; idempotencyKey: string; lang: 'fr' | 'en' }): Promise<{ id: string; url: string }>;
  attachCheckout(bookingId: string, kind: 'initial' | 'balance', sessionId: string, url: string, amount: number): Promise<{ stripe_session_id: string; checkout_url: string }>;
};

export class BookingError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}

/** Jeton privé dérivé (128 bits) : reproductible par le serveur seul, sans le stocker en clair. */
export async function derivedToken(secret: string, purpose: 'status' | 'guest', seed: string): Promise<string> {
  return b64url((await hmacSha256(secret, `${purpose}:${seed}`)).slice(0, 16));
}

/** Empreinte du contenu d'une demande : même clé + autre contenu = refus. */
export async function requestHash(i: CreateBookingInputT): Promise<string> {
  const { idempotency_key: _k, website: _w, ...rest } = i;
  return sha256Hex(JSON.stringify(Object.keys(rest).sort().map((k) => [k, (rest as Record<string, unknown>)[k]])));
}

export type CreateResult =
  | { mode: 'redirect'; ref: string; url: string }
  | { mode: 'request'; ref: string; status_url: string };

export async function createBooking(input: CreateBookingInputT, deps: BookingDeps, guestId: string | null = null): Promise<CreateResult> {
  if (input.check_in < deps.today) throw new BookingError(400, 'past', 'La date d’arrivée est passée.');
  const data = await deps.load(input.property_id);
  if (!data || !data.property.published) throw new BookingError(404, 'unknown_property', 'Logement inconnu.');
  const guests = input.adults + input.children;
  if (data.property.capacity != null && guests > data.property.capacity) {
    throw new BookingError(400, 'capacity', `${data.property.capacity} voyageurs au maximum.`);
  }
  // Prix TOUJOURS recalculé ici. Le navigateur n'a envoyé que les dates, le logement et les voyageurs.
  const q = quote(data.rates, data.periods, { check_in: input.check_in, check_out: input.check_out, adults: input.adults, today: deps.today });
  if (!q.ok && q.error.code === 'min_nights') throw new BookingError(400, 'min_nights', `Séjour minimum : ${q.error.min} nuits.`);
  if (!q.ok && q.error.code === 'max_nights') throw new BookingError(400, 'max_nights', `Séjour maximum : ${q.error.max} nuits.`);
  const priced: Quote | null = q.ok ? q.quote : null;
  const kind: 'payment' | 'request' = priced && deps.stripeEnabled ? 'payment' : 'request';

  const statusKey = await derivedToken(deps.secret, 'status', input.idempotency_key);
  const guestToken = await derivedToken(deps.secret, 'guest', input.idempotency_key);
  const tx = await deps.createTx({
    ref: bookingRef(), property_id: input.property_id, guest_id: guestId, check_in: input.check_in, check_out: input.check_out,
    adults: input.adults, children: input.children, kind, guest_name: input.guest_name, guest_email: input.guest_email,
    guest_phone: input.guest_phone, message: input.message, lang: input.lang, quote: priced,
    amount_total: priced?.total ?? null, amount_due_now: kind === 'payment' ? priced!.due_now : null,
    balance_due_date: kind === 'payment' ? priced!.balance_due_date : null, terms_version: deps.termsVersion,
    idempotency_key: input.idempotency_key, request_hash: await requestHash(input),
    status_key_hash: await sha256Hex(statusKey), guest_token_hash: await sha256Hex(guestToken),
  });
  if (tx.error === 'dates_taken') throw new BookingError(409, 'dates_taken', 'Ces dates viennent d’être réservées. Choisissez-en d’autres.');
  if (tx.error === 'idempotency_mismatch') throw new BookingError(409, 'idempotency_mismatch', 'Demande déjà envoyée avec d’autres informations. Rechargez la page.');
  if (tx.error) throw new BookingError(500, 'unexpected', 'Erreur inattendue.');

  const statusUrl = `${deps.siteUrl}/${input.lang === 'en' ? 'en/booking' : 'reservation'}/?ref=${tx.ref}&k=${statusKey}`;
  if (tx.kind === 'request') return { mode: 'request', ref: tx.ref, status_url: statusUrl };
  if (tx.replay && tx.checkout_url) return { mode: 'redirect', ref: tx.ref, url: tx.checkout_url };
  if (tx.status !== 'pending') return { mode: 'request', ref: tx.ref, status_url: statusUrl };

  // La même réservation produit toujours la même session Stripe (Idempotency-Key = id de réservation).
  const amount = priced!.due_now;
  const name = input.lang === 'en' ? data.property.name_en || data.property.name_fr : data.property.name_fr;
  const session = await deps.stripeCheckout({
    bookingId: tx.id, ref: tx.ref, amountCents: toCents(amount), email: input.guest_email, lang: input.lang,
    description: `${name} · ${input.check_in} → ${input.check_out}`.slice(0, 200),
    successUrl: statusUrl, cancelUrl: statusUrl + '&annule=1', idempotencyKey: `checkout-${tx.id}`,
  });
  const attached = await deps.attachCheckout(tx.id, 'initial', session.id, session.url, amount);
  return { mode: 'redirect', ref: tx.ref, url: attached.checkout_url };
}

/** Vérifie la clé de la page de retour (comparaison à temps constant des empreintes). */
export async function statusKeyMatches(key: string, hash: string | null): Promise<boolean> {
  return !!hash && safeEqual(await sha256Hex(key), hash);
}
