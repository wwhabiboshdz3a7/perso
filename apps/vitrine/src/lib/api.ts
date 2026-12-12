// Accès au serveur. Le navigateur n'envoie que des dates, des voyageurs et des coordonnées :
// prix, disponibilité et confirmation sont toujours décidés par les Edge Functions.
// Sans VITE_SUPABASE_URL (démo publique), un serveur simulé local répond, avec le même code de calcul,
// et chaque écran l'annonce : aucune réservation réelle, aucun paiement.
import type { Quote, QuoteError } from '@core/pricing.ts';

const URL_ = (import.meta.env.VITE_SUPABASE_URL ?? '').replace(/\/$/, '');
const ANON = import.meta.env.VITE_SUPABASE_ANON_KEY ?? '';
export const DEMO = !URL_ || !ANON;

export type Property = {
  id: string; position: number; name_fr: string; name_en: string; line_fr: string; line_en: string;
  description_fr: string; description_en: string; capacity: number | null; bedrooms: number | null; bathrooms: number | null;
  surface_m2: number | null; amenities_fr: string[]; amenities_en: string[]; district: string; checkin_time: string; checkout_time: string;
  color: string; price_from: number | null; min_nights: number;
};
export type Photo = { property_id: string; path: string; alt_fr: string; alt_en: string; position: number; is_cover: boolean; width: number | null; height: number | null };
export type Review = { property_id: string; source: string; author_name: string; rating: number; text: string; stay_month: string };
export type Catalog = { properties: Property[]; photos: Photo[]; reviews: Review[]; policy: { cancellation_fr: string | null; cancellation_en: string | null } | null };
export type QuoteResult = { available: boolean; payment: 'stripe' | 'request'; quote?: Quote; error?: QuoteError };
export type CreateResult = { mode: 'redirect'; ref: string; url: string } | { mode: 'request'; ref: string; status_url: string };
export type Status = {
  ref: string; property_id: string; check_in: string; check_out: string; adults: number; children: number; kind: string; status: string;
  amount_total: number | null; amount_paid: number; balance_due_date: string | null; balance_paid: boolean; guest_url: string | null;
  address: string | null; district: string | null;
};

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

async function call<T>(fn: string, body?: unknown): Promise<T> {
  if (DEMO) {
    const demo = await import('./demo.ts');
    return demo.handle(fn, body) as Promise<T>;
  }
  const r = await fetch(`${URL_}/functions/v1/${fn}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { apikey: ANON, Authorization: `Bearer ${ANON}`, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).catch(() => { throw new ApiError(0, 'Connexion impossible. Vérifiez votre réseau.'); });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiError(r.status, j.error ?? 'Erreur inattendue.');
  return j as T;
}

export const api = {
  catalog: () => call<Catalog>('catalog'),
  quote: (b: { property_id: string; check_in: string; check_out: string; adults: number; children: number }) => call<QuoteResult>('quote', b),
  create: (b: Record<string, unknown>) => call<CreateResult>('create-booking', b),
  status: (b: { ref: string; key: string; action?: 'status' | 'pay_balance' | 'checkout' }) => call<Status & { url?: string; client_secret?: string }>('booking-status', b),
  guest: <T = unknown>(b: Record<string, unknown>) => call<T>('guest', b),
  /** Nuits occupées (dates seules, aucune donnée personnelle). */
  async unavailable(property: string, from: string, to: string): Promise<{ check_in: string; check_out: string }[]> {
    if (DEMO) return (await import('./demo.ts')).handle('unavailable', { property, from, to }) as never;
    const r = await fetch(`${URL_}/rest/v1/rpc/public_unavailable`, {
      method: 'POST', headers: { apikey: ANON, Authorization: `Bearer ${ANON}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_property: property, p_from: from, p_to: to }),
    });
    if (!r.ok) throw new ApiError(r.status, 'Calendrier indisponible.');
    return r.json();
  },
  photoUrl: (path: string) => DEMO ? '' : `${URL_}/storage/v1/object/public/photos/${path}`,
};

/** Clé d'idempotence : une par formulaire, gardée tant que son contenu ne change pas. 50 clics = 1 réservation. */
export function idempotencyKeyFor(content: string): string {
  const k = 'idem:' + content;
  let v = sessionStorage.getItem(k);
  if (!v) {
    const b = crypto.getRandomValues(new Uint8Array(24));
    v = btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    sessionStorage.setItem(k, v);
  }
  return v;
}
