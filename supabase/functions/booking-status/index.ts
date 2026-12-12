// Page de retour du paiement : relit l'état (et Stripe si besoin), ne confirme jamais sur la foi du
// navigateur. Accès par référence + clé privée (128 bits) reçue dans l'adresse de retour.
// Action « pay_balance » : ouvre (ou rouvre) le paiement du solde ; « checkout » : client_secret du formulaire intégré.
import { HttpError, readJson, serve } from '../_shared/http.ts';
import { limit } from '../_shared/guard.ts';
import { admin, rpc, secret, siteUrl } from '../_shared/db.ts';
import { createCheckout, sessionClientSecret, sessionState, stripeEnabled } from '../_shared/stripe.ts';
import { BookingStatusInput, firstIssue } from '../_shared/core/schemas.ts';
import { derivedToken, statusKeyMatches } from '../_shared/core/booking.ts';
import { toCents } from '../_shared/core/pricing.ts';

serve(async (req) => {
  await limit(req, 'status', 60, 600);
  const parsed = BookingStatusInput.safeParse(await readJson(req));
  if (!parsed.success) throw new HttpError(400, firstIssue(parsed.error));
  const { ref, key, action } = parsed.data;
  const { data: b } = await admin.from('bookings').select('*, properties(name_fr, name_en, district, address, checkin_time, checkout_time)').eq('ref', ref).maybeSingle();
  if (!b || b.source !== 'direct' || !(await statusKeyMatches(key, b.status_key_hash))) throw new HttpError(404, 'Réservation introuvable.');

  // Filet de sécurité si le webhook n'est pas encore arrivé : on relit la session chez Stripe.
  if (b.status === 'pending' && b.kind === 'payment' && stripeEnabled()) {
    const { data: pay } = await admin.from('payments').select('stripe_session_id').eq('booking_id', b.id).eq('kind', 'initial').eq('status', 'open').maybeSingle();
    if (pay?.stripe_session_id) {
      const st = await sessionState(pay.stripe_session_id).catch(() => null);
      if (st?.paid) await rpc('settle_payment', { p_session: pay.stripe_session_id, p_intent: st.intent, p_amount_cents: st.amountCents });
    }
  }
  const { data: f } = await admin.from('bookings').select('status, amount_paid, amount_total, balance_due_date, balance_paid_at').eq('id', b.id).single();

  // Formulaire de paiement intégré : client_secret de la dernière session ouverte de cette réservation.
  if (action === 'checkout') {
    const { data: pay } = await admin.from('payments').select('stripe_session_id').eq('booking_id', b.id).eq('status', 'open').order('created_at', { ascending: false }).limit(1).maybeSingle();
    const cs = pay?.stripe_session_id && stripeEnabled() ? await sessionClientSecret(pay.stripe_session_id).catch(() => null) : null;
    if (!cs) throw new HttpError(410, 'Cette page de paiement a expiré. Reprenez la réservation.');
    return { client_secret: cs };
  }

  if (action === 'pay_balance') {
    const due = Number(f!.amount_total ?? 0) - Number(f!.amount_paid);
    if (f!.status !== 'confirmed' || due <= 0 || !stripeEnabled()) throw new HttpError(400, 'Aucun solde à régler.');
    const back = `${await siteUrl()}/${b.lang === 'en' ? 'en/booking' : 'reservation'}/?ref=${ref}&k=${key}`;
    const s = await createCheckout({ bookingId: b.id, ref, amountCents: toCents(due), email: b.guest_email, lang: b.lang, kind: 'balance',
      description: `Solde · ${b.properties?.name_fr ?? ''} · ${b.check_in} → ${b.check_out}`, successUrl: back, cancelUrl: back, idempotencyKey: `balance-${b.id}-${toCents(due)}` });
    const att = await rpc<{ checkout_url: string }>('attach_checkout', { p_booking: b.id, p_kind: 'balance', p_session: s.id, p_url: s.url, p_amount: due });
    return { url: att.checkout_url };
  }

  const confirmed = f!.status === 'confirmed';
  return {
    ref, property_id: b.property_id, check_in: b.check_in, check_out: b.check_out, adults: b.adults, children: b.children,
    kind: b.kind, status: f!.status, amount_total: f!.amount_total, amount_paid: Number(f!.amount_paid),
    balance_due_date: f!.balance_due_date, balance_paid: !!f!.balance_paid_at,
    // Lien de l'espace voyageur et adresse précise : seulement une fois la réservation confirmée.
    guest_url: confirmed ? `${await siteUrl()}/sejour/#t=${await derivedToken(secret(), 'guest', b.idempotency_key)}` : null,
    address: confirmed ? b.properties?.address ?? null : null,
    district: b.properties?.district ?? null,
  };
});
