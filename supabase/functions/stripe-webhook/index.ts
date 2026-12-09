// Webhook Stripe : signature vérifiée à temps constant (tolérance 5 min), événement traité une seule
// fois (table payment_events), paiement relu chez Stripe avant toute confirmation.
// Événements : checkout.session.completed, checkout.session.async_payment_succeeded, checkout.session.expired
import { rpc, env } from '../_shared/db.ts';
import { sessionState } from '../_shared/stripe.ts';
import { verifyStripeSignature } from '../_shared/core/crypto.ts';
import { admin } from '../_shared/db.ts';

const text = (msg: string, status = 200) => new Response(msg, { status, headers: { 'Content-Type': 'text/plain' } });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return text('Méthode non autorisée', 405);
  const raw = await req.text();
  if (raw.length > 256_000) return text('Trop volumineux', 413);
  const ev = await verifyStripeSignature(raw, req.headers.get('Stripe-Signature'), env('STRIPE_WEBHOOK_SECRET'));
  if (!ev) return text('Signature invalide', 400);
  const obj = ev.data?.object as { id?: string; object?: string };
  if (obj?.object !== 'checkout.session' || !obj.id) return text('ignoré');
  if (!(await rpc<boolean>('claim_event', { p_id: ev.id, p_type: ev.type }))) return text('déjà traité');
  try {
    if (ev.type === 'checkout.session.expired') { await rpc('expire_checkout', { p_session: obj.id }); return text('ok'); }
    if (ev.type === 'checkout.session.completed' || ev.type === 'checkout.session.async_payment_succeeded') {
      const st = await sessionState(obj.id);                      // on ne croit pas le contenu du webhook : on relit
      if (st.paid) await rpc('settle_payment', { p_session: obj.id, p_intent: st.intent, p_amount_cents: st.amountCents });
    }
    return text('ok');
  } catch (e) {
    console.error(e);
    await admin.from('payment_events').delete().eq('id', ev.id);   // Stripe renverra l'événement : on le rejouera
    return text('Erreur', 500);
  }
});
