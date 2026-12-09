// Tâches planifiées (pg_cron toutes les 15 minutes, et chaque nuit).
import { admin, rpc, settings, secret, siteUrl } from './db.ts';
import { notify, sendEmail } from './notify.ts';
import { sessionState, stripeEnabled } from './stripe.ts';
import { parseIcal, reconcile, channelOf, type Imported } from './core/ical.ts';
import { addDays, parisNow } from './core/dates.ts';
import { derivedToken } from './core/booking.ts';
import { bookingRef } from './core/crypto.ts';

const fr = (d: string) => d.split('-').reverse().slice(0, 2).join('/');
const label = (c: string) => (c === 'airbnb' ? 'Airbnb' : c === 'booking' ? 'Booking' : 'externe');

/** Lit un flux iCal (5 s max, 2 Mo max). */
export async function fetchFeed(url: string) {
  const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (calendar sync)', Accept: 'text/calendar' }, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`Le calendrier a répondu ${r.status}.`);
  const text = await r.text();
  if (text.length > 2_000_000) throw new Error('Calendrier trop volumineux.');
  return parseIcal(text);
}

/** Synchronise un flux : créations, annulations (2 passages), changements de dates, conflits. */
export async function syncFeed(feed: { id: string; property_id: string; channel: string; url: string }) {
  const today = parisNow().date;
  const counts = { created: 0, cancelled: 0, changed: 0, conflicts: 0 };
  try {
    const events = await fetchFeed(feed.url);
    const { data: rows } = await admin.from('bookings').select('id, ical_uid, check_in, check_out, status, ical_missing, pending_start, pending_end, orig_start, orig_end')
      .eq('ical_feed_id', feed.id);
    const source = feed.channel === 'other' ? 'other' : feed.channel;
    for (const a of reconcile((rows ?? []) as Imported[], events, today)) {
      if (a.type === 'create' || a.type === 'reactivate') {
        const row = { property_id: feed.property_id, check_in: a.ev.start, check_out: a.ev.end, source, kind: 'import', status: 'confirmed',
          ical_feed_id: feed.id, ical_uid: a.ev.uid, ical_missing: 0, guest_name: a.ev.blocked ? `Bloqué sur ${label(feed.channel)}` : `Réservation ${label(feed.channel)}` };
        const res = a.type === 'create'
          ? await admin.from('bookings').insert({ ...row, ref: bookingRef() }).select('id').single()
          : await admin.from('bookings').update(row).eq('id', a.id).select('id').single();
        if (res.error?.code === '23P01') {
          // Chevauche une réservation existante (souvent une réservation directe) : alerte immédiate.
          counts.conflicts++;
          if (a.type === 'create') await admin.from('bookings').insert({ ...row, status: 'conflict', ref: bookingRef() });
          await notify({ kind: 'conflict', property_id: feed.property_id, title: `Double réservation : ${label(feed.channel)} chevauche une réservation`,
            body: `${fr(a.ev.start)} → ${fr(a.ev.end)}. Vérifiez votre calendrier et contactez le voyageur.` });
        } else if (!res.error && !a.ev.blocked) {
          counts.created++;
          await notify({ kind: 'booking_imported', property_id: feed.property_id, booking_id: res.data?.id, title: `Nouvelle réservation ${label(feed.channel)}`, body: `${fr(a.ev.start)} → ${fr(a.ev.end)}` });
        } else if (res.error) console.error(res.error.message);
      } else if (a.type === 'seen') {
        await admin.from('bookings').update({ ical_missing: 0 }).eq('id', a.id).neq('ical_missing', 0);
      } else if (a.type === 'missing') {
        await admin.from('bookings').update({ ical_missing: a.count }).eq('id', a.id);
      } else if (a.type === 'cancel') {
        counts.cancelled++;
        await admin.from('bookings').update({ status: 'cancelled', cancelled_at: new Date().toISOString(), cancel_reason: `Disparue du calendrier ${label(feed.channel)}` }).eq('id', a.id);
        await notify({ kind: 'booking_cancelled', property_id: feed.property_id, booking_id: a.id, title: `Réservation ${label(feed.channel)} du ${fr(a.check_in)} au ${fr(a.check_out)} annulée`, body: 'Les dates sont de nouveau libres sur la vitrine.' });
      } else if (a.type === 'change_pending') {
        const r = await admin.from('bookings').update({ check_in: a.block_start, check_out: a.block_end, pending_start: a.start, pending_end: a.end, orig_start: a.orig_start, orig_end: a.orig_end }).eq('id', a.id);
        if (r.error?.code === '23P01') await notify({ kind: 'conflict', property_id: feed.property_id, title: `Dates modifiées sur ${label(feed.channel)} : conflit`, body: `${fr(a.start)} → ${fr(a.end)} chevauche une autre réservation.` });
      } else if (a.type === 'change_apply') {
        counts.changed++;
        await admin.from('bookings').update({ check_in: a.start, check_out: a.end, pending_start: null, pending_end: null, orig_start: null, orig_end: null }).eq('id', a.id);
        await notify({ kind: 'booking_changed', property_id: feed.property_id, booking_id: a.id, title: `Réservation ${label(feed.channel)} modifiée`, body: `${fr(a.from_start)} → ${fr(a.from_end)} devient ${fr(a.start)} → ${fr(a.end)}` });
      } else if (a.type === 'change_revert') {
        await admin.from('bookings').update({ check_in: a.start, check_out: a.end, pending_start: null, pending_end: null, orig_start: null, orig_end: null }).eq('id', a.id);
      }
    }
    await admin.from('channel_feeds').update({ last_sync_at: new Date().toISOString(), last_status: 'ok', last_error: null, last_count: events.length }).eq('id', feed.id);
    return { ok: true, events: events.length, ...counts };
  } catch (e) {
    const msg = (e as Error).message.slice(0, 300);
    await admin.from('channel_feeds').update({ last_sync_at: new Date().toISOString(), last_status: 'error', last_error: msg }).eq('id', feed.id);
    return { ok: false, error: msg, ...counts };
  }
}

export async function runIcal() {
  const { data } = await admin.from('channel_feeds').select('id, property_id, channel, url').eq('active', true);
  const out = [];
  for (const f of data ?? []) out.push(await syncFeed(f));
  return out;
}

/** Paiements : retenues expirées libérées, webhooks perdus rattrapés (relecture chez Stripe). */
export async function runPayments() {
  await admin.from('bookings').update({ status: 'expired' }).eq('status', 'pending').eq('kind', 'payment').lt('hold_expires_at', new Date().toISOString());
  if (!stripeEnabled()) return { checked: 0 };
  const since = new Date(Date.now() - 2 * 864e5).toISOString(), before = new Date(Date.now() - 5 * 60e3).toISOString();
  const { data } = await admin.from('payments').select('stripe_session_id').eq('status', 'open').gte('created_at', since).lte('created_at', before).limit(50);
  let settled = 0;
  for (const p of data ?? []) {
    try {
      const st = await sessionState(p.stripe_session_id);
      if (st.paid && (await rpc('settle_payment', { p_session: p.stripe_session_id, p_intent: st.intent, p_amount_cents: st.amountCents })) === 'confirmed') settled++;
      else if (st.expired) await rpc('expire_checkout', { p_session: p.stripe_session_id });
    } catch (e) { console.error(e); }
  }
  return { checked: data?.length ?? 0, settled };
}

/** Solde : lien de paiement envoyé automatiquement à la date prévue (une seule fois). */
export async function runBalances() {
  const today = parisNow().date;
  const { data } = await admin.from('bookings').select('id, ref, lang, guest_email, guest_name, amount_total, amount_paid, idempotency_key, balance_due_date, check_in')
    .eq('status', 'confirmed').is('balance_paid_at', null).not('balance_due_date', 'is', null).lte('balance_due_date', today).gte('check_in', today);
  let sent = 0;
  for (const b of data ?? []) {
    if (Number(b.amount_total) <= Number(b.amount_paid)) continue;
    const { count } = await admin.from('notifications').select('id', { count: 'exact', head: true }).eq('booking_id', b.id).eq('kind', 'balance_link');
    if (count) continue;
    const key = await derivedToken(secret(), 'status', b.idempotency_key);
    const url = `${await siteUrl()}/${b.lang === 'en' ? 'en/booking' : 'reservation'}/?ref=${b.ref}&k=${key}&solde=1`;
    const due = (Number(b.amount_total) - Number(b.amount_paid)).toFixed(2);
    const ok = await sendEmail([b.guest_email], b.lang === 'en' ? 'Balance of your stay' : 'Solde de votre séjour',
      b.lang === 'en' ? `Hello ${b.guest_name},\n\nThe balance of your stay (${due} €) is now due. Pay it securely here:\n${url}`
        : `Bonjour ${b.guest_name},\n\nLe solde de votre séjour (${due} €) est à régler. Paiement sécurisé :\n${url}`);
    await notify({ kind: 'balance_link', booking_id: b.id, title: `Lien de solde ${ok ? 'envoyé' : 'à envoyer à la main'} : ${b.ref}`, body: `${due} €` });
    sent++;
  }
  return { sent };
}

/** Nuit : purge RGPD et nettoyage. */
export async function runNightly() {
  const s = await settings();
  const today = parisNow().date;
  // Photos d'état des lieux supprimées après le délai (60 jours par défaut).
  const cutoff = addDays(today, -s.photo_retention_days);
  const { data: old } = await admin.from('bookings').select('id').lt('check_out', cutoff).gte('check_out', addDays(cutoff, -30));
  let photos = 0;
  for (const b of old ?? []) {
    const { data: files } = await admin.storage.from('inspections').list(b.id, { limit: 1000 });
    const paths = (files ?? []).map((f) => `${b.id}/${f.name}`);
    if (paths.length) { await admin.storage.from('inspections').remove(paths); photos += paths.length; }
  }
  // Données des voyageurs effacées après 36 mois.
  const months = new Date(today + 'T00:00:00Z'); months.setUTCMonth(months.getUTCMonth() - s.guest_data_months);
  const { data: stale } = await admin.from('bookings').select('id').lt('check_out', months.toISOString().slice(0, 10)).not('guest_email', 'is', null).limit(500);
  const ids = (stale ?? []).map((b) => b.id);
  if (ids.length) {
    // Messages, signataire des états des lieux, puis coordonnées : il ne reste que dates et montants (comptabilité).
    await admin.from('guest_messages').delete().in('booking_id', ids);
    await admin.from('inspections').update({ signer: null }).in('booking_id', ids);
    await admin.from('bookings').update({ guest_email: null, guest_phone: null, message: null, arrival_form: null, guest_name: 'Voyageur' }).in('id', ids);
  }
  await admin.from('rate_limits').delete().lt('window_start', new Date(Date.now() - 2 * 864e5).toISOString()).or('blocked_until.is.null,blocked_until.lt.' + new Date().toISOString());
  await admin.from('payment_events').delete().lt('received_at', new Date(Date.now() - 90 * 864e5).toISOString());
  await admin.from('bookings').delete().eq('status', 'expired').lt('created_at', new Date(Date.now() - 30 * 864e5).toISOString());
  return { photos_removed: photos };
}

export { channelOf };

/** Liens d'ouverture Bold : créés 48 h avant l'arrivée, refaits si les dates changent, retirés si annulé. */
export async function runWebkeys() {
  const { boldEnabled, createStayWebkey, removeStayAccess } = await import('./bold.ts');
  const { seal } = await import('./core/crypto.ts');
  if (!boldEnabled()) return { skipped: 'Bold non configuré' };
  const today = parisNow().date;
  const { data: locks } = await admin.from('locks').select('property_id, device_id').eq('provider', 'bold').not('device_id', 'is', null);
  const device = Object.fromEntries((locks ?? []).map((l) => [l.property_id, l.device_id as string]));
  let created = 0, removed = 0;
  const { data: stale } = await admin.from('bookings').select('id, status, check_in, check_out, bold_share_id, webkey_for').not('bold_share_id', 'is', null);
  for (const b of stale ?? []) {
    if (b.status === 'confirmed' && b.webkey_for === `${b.check_in}|${b.check_out}` && b.check_out >= addDays(today, -1)) continue;
    await removeStayAccess(b.bold_share_id);
    await admin.from('bookings').update({ bold_share_id: null, webkey_enc: null, webkey_for: null }).eq('id', b.id);
    removed++;
  }
  const { data: due } = await admin.from('bookings').select('id, ref, property_id, check_in, check_out, webkey_error')
    .eq('status', 'confirmed').in('kind', ['payment', 'request']).is('bold_share_id', null).gte('check_out', today).lte('check_in', addDays(today, 2));
  for (const b of due ?? []) {
    if (!device[b.property_id]) continue;
    try {
      const r = await createStayWebkey(device[b.property_id], b);
      await admin.from('bookings').update({ bold_share_id: r.shareId, webkey_enc: await seal(r.url, secret(), `webkey:${b.id}`), webkey_for: `${b.check_in}|${b.check_out}`, webkey_error: null }).eq('id', b.id);
      created++;
    } catch (e) {
      const msg = (e as Error).message.slice(0, 300);
      if (msg !== b.webkey_error) {
        await admin.from('bookings').update({ webkey_error: msg }).eq('id', b.id);
        await notify({ kind: 'lock_problem', property_id: b.property_id, booking_id: b.id, title: 'Serrure : lien d’ouverture non créé', body: `${b.ref} · ${msg}` });
      }
    }
  }
  return { created, removed };
}
