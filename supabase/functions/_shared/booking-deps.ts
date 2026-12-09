// Branche la logique de réservation (core/booking.ts) sur la vraie base et le vrai Stripe.
import { admin, rpc, secret, settings, siteUrl } from './db.ts';
import { createCheckout, stripeEnabled } from './stripe.ts';
import { parisNow } from './core/dates.ts';
import type { BookingDeps, TxResult } from './core/booking.ts';
import type { RatePeriod, Rates } from './core/pricing.ts';

const num = (v: unknown) => (v == null ? null : Number(v));

export async function loadPricing(id: string) {
  const [{ data: p }, { data: r }, { data: per }] = await Promise.all([
    admin.from('properties').select('id, published, capacity, name_fr, name_en').eq('id', id).maybeSingle(),
    admin.from('rates').select('*').eq('property_id', id).maybeSingle(),
    admin.from('rate_periods').select('*').eq('property_id', id),
  ]);
  if (!p || !r) return null;
  const rates: Rates = { ...r, base_price: num(r.base_price), weekend_price: num(r.weekend_price), cleaning_fee: Number(r.cleaning_fee),
    tourist_tax_per_adult_night: Number(r.tourist_tax_per_adult_night), deposit_rate: Number(r.deposit_rate) };
  const periods = (per ?? []).map((x) => ({ ...x, price_night: num(x.price_night), weekend_price: num(x.weekend_price), adjust_pct: num(x.adjust_pct) })) as RatePeriod[];
  return { property: p, rates, periods };
}

export async function bookingDeps(): Promise<BookingDeps> {
  return {
    secret: secret(), siteUrl: await siteUrl(), today: parisNow().date, termsVersion: (await settings()).terms_version, stripeEnabled: stripeEnabled(),
    load: loadPricing,
    createTx: (p) => rpc<TxResult>('create_booking_tx', { p }),
    stripeCheckout: createCheckout,
    attachCheckout: (b, k, s, u, a) => rpc('attach_checkout', { p_booking: b, p_kind: k, p_session: s, p_url: u, p_amount: a }),
  };
}
