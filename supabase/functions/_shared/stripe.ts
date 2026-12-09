// Stripe Checkout par l'API REST (aucune donnée de carte ne passe par nos serveurs).
// Clés : STRIPE_SECRET_KEY (sk_test_… puis sk_live_…), STRIPE_WEBHOOK_SECRET (whsec_…).
import { env } from './db.ts';

export const stripeEnabled = () => env('STRIPE_SECRET_KEY').startsWith('sk_') && env('STRIPE_WEBHOOK_SECRET').startsWith('whsec_');

function form(obj: Record<string, unknown>, prefix = '', out = new URLSearchParams()) {
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (typeof v === 'object') form(v as Record<string, unknown>, key, out); else out.append(key, String(v));
  }
  return out;
}

// deno-lint-ignore no-explicit-any
export async function stripe(method: 'GET' | 'POST', path: string, body?: Record<string, unknown>, idem?: string): Promise<any> {
  const headers: Record<string, string> = { Authorization: `Bearer ${env('STRIPE_SECRET_KEY')}`, 'Stripe-Version': '2024-06-20' };
  if (body) headers['Content-Type'] = 'application/x-www-form-urlencoded';
  if (idem) headers['Idempotency-Key'] = idem;
  const r = await fetch('https://api.stripe.com/v1' + path, { method, headers, body: body ? form(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Stripe ${r.status} ${j?.error?.type ?? ''} ${j?.error?.message ?? ''}`);
  return j;
}

export async function createCheckout(o: { bookingId: string; ref: string; amountCents: number; email: string; description: string; successUrl: string; cancelUrl: string; idempotencyKey: string; lang: 'fr' | 'en'; kind?: string }) {
  const s = await stripe('POST', '/checkout/sessions', {
    mode: 'payment',
    customer_email: o.email,
    client_reference_id: o.bookingId,
    metadata: { booking_id: o.bookingId, ref: o.ref, kind: o.kind ?? 'initial' },
    payment_intent_data: { metadata: { booking_id: o.bookingId, ref: o.ref }, description: o.description },
    line_items: { 0: { quantity: 1, price_data: { currency: 'eur', unit_amount: o.amountCents, product_data: { name: o.description } } } },
    success_url: o.successUrl, cancel_url: o.cancelUrl,
    expires_at: Math.floor(Date.now() / 1000) + 31 * 60,     // 31 min ; les dates restent retenues 35 min
    locale: o.lang,
  }, o.idempotencyKey);
  return { id: s.id as string, url: s.url as string };
}

export async function sessionState(id: string) {
  const s = await stripe('GET', `/checkout/sessions/${encodeURIComponent(id)}`);
  return { paid: s.payment_status === 'paid', expired: s.status === 'expired', amountCents: Number(s.amount_total ?? 0), intent: (s.payment_intent ?? '') as string, bookingId: s.metadata?.booking_id as string | undefined };
}

export async function refund(intent: string, amountCents: number, idem: string) {
  return await stripe('POST', '/refunds', { payment_intent: intent, amount: amountCents }, idem);
}
