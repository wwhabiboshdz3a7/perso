// Devis détaillé d'un séjour, calculé par le serveur. Le navigateur n'envoie que dates et voyageurs.
import { HttpError, readJson, serve } from '../_shared/http.ts';
import { limit } from '../_shared/guard.ts';
import { loadPricing } from '../_shared/booking-deps.ts';
import { rpc } from '../_shared/db.ts';
import { stripeEnabled } from '../_shared/stripe.ts';
import { QuoteInput, firstIssue } from '../_shared/core/schemas.ts';
import { quote } from '../_shared/core/pricing.ts';
import { overlaps, parisNow } from '../_shared/core/dates.ts';

serve(async (req) => {
  await limit(req, 'quote', 120, 600);
  const parsed = QuoteInput.safeParse(await readJson(req));
  if (!parsed.success) throw new HttpError(400, firstIssue(parsed.error));
  const i = parsed.data, today = parisNow().date;
  if (i.check_in < today) throw new HttpError(400, 'La date d’arrivée est passée.');
  const data = await loadPricing(i.property_id);
  if (!data?.property.published) throw new HttpError(404, 'Logement inconnu.');
  if (data.property.capacity != null && i.adults + i.children > data.property.capacity) throw new HttpError(400, `${data.property.capacity} voyageurs au maximum.`);
  const busy = await rpc<{ check_in: string; check_out: string }[]>('public_unavailable', { p_property: i.property_id, p_from: i.check_in, p_to: i.check_out });
  const available = !busy.some((b) => overlaps(i.check_in, i.check_out, b.check_in, b.check_out));
  const q = quote(data.rates, data.periods, { ...i, today });
  return { available, payment: q.ok && stripeEnabled() ? 'stripe' : 'request', ...(q.ok ? { quote: q.quote } : { error: q.error }) };
});
