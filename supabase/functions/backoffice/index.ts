// Actions sensibles du back-office : celles qui touchent l'argent, un secret ou un compte.
// Le reste (calendrier, ménage, prix, guide…) passe par la base, sous RLS, avec la même exigence de MFA.
// Chaque action : session MFA + rôle (requireBackoffice), droit sur le logement (assertManages), journal (audit).
import { z } from 'zod';
import { HttpError, readJson, serve } from '../_shared/http.ts';
import { limit } from '../_shared/guard.ts';
import { admin, secret, siteUrl } from '../_shared/db.ts';
import { assertManages, audit, requireBackoffice } from '../_shared/auth.ts';
import { refund, stripeEnabled } from '../_shared/stripe.ts';
import { sendEmail } from '../_shared/notify.ts';
import { fetchFeed, syncFeed } from '../_shared/jobs.ts';
import { firstIssue } from '../_shared/core/schemas.ts';
import { derivedToken } from '../_shared/core/booking.ts';
import { icalExportToken, seal, unseal } from '../_shared/core/crypto.ts';
import { lockPosition } from '../_shared/nuki.ts';
import { nukiLock, renewStayCode } from '../_shared/lockcodes.ts';

const uuid = z.string().uuid();
const prop = z.string().regex(/^[a-z0-9-]{2,40}$/);
const httpsUrl = z.string().trim().url().max(1000).refine((u) => u.startsWith('https://'), 'Adresse https:// requise.');

const Input = z.discriminatedUnion('action', [
  // Annulation par le propriétaire, avec remboursement choisi (jamais plus que ce qui a été payé).
  z.strictObject({ action: z.literal('cancel'), booking_id: uuid, refund_eur: z.number().min(0).max(100_000), reason: z.string().trim().min(2).max(300) }),
  z.strictObject({ action: z.literal('decide_request'), booking_id: uuid, accept: z.boolean(), message: z.string().trim().max(1000).default('') }),
  z.strictObject({ action: z.literal('feed_test'), url: httpsUrl }),
  z.strictObject({ action: z.literal('feed_sync'), feed_id: uuid }),
  z.strictObject({ action: z.literal('export_links'), property_id: prop }),
  z.strictObject({ action: z.literal('regen_export'), property_id: prop }),
  z.strictObject({ action: z.literal('set_backup_code'), property_id: prop, code: z.string().trim().max(40) }),
  z.strictObject({ action: z.literal('smart_create'), property_id: prop, label: z.string().trim().min(2).max(60), method: z.enum(['GET', 'POST']), url: httpsUrl, token: z.string().max(500).default(''),
    kind: z.enum(['tv', 'climate', 'light', 'pool', 'gate', 'music', 'other']).default('other') }),
  // Serrure connectée : jeton d'API (écrit, jamais relu), position lue sur la serrure, code du séjour renouvelé.
  z.strictObject({ action: z.literal('lock_token'), property_id: prop, token: z.string().trim().max(400) }),
  z.strictObject({ action: z.literal('lock_locate'), property_id: prop }),
  z.strictObject({ action: z.literal('lock_code'), booking_id: uuid }),
  z.strictObject({ action: z.literal('smart_test'), id: uuid }),
  z.strictObject({ action: z.literal('guest_link'), booking_id: uuid }),
  z.strictObject({ action: z.literal('create_user'), email: z.string().trim().toLowerCase().email().max(160), role: z.enum(['owner', 'staff', 'admin']),
    display_name: z.string().trim().min(1).max(120), property_ids: z.array(prop).max(20).default([]) }),
  z.strictObject({ action: z.literal('export_guest'), booking_id: uuid }),
  // Réglages généraux : admin uniquement ; le secret des tâches planifiées n'est ni lu ni modifiable ici.
  z.strictObject({ action: z.literal('save_settings'), settings: z.strictObject({
    cancellation_fr: z.string().trim().max(3000), cancellation_en: z.string().trim().max(3000),
    refund_full_days: z.number().int().min(0).max(365), refund_half_days: z.number().int().min(0).max(365),
    photo_retention_days: z.number().int().min(7).max(730), guest_data_months: z.number().int().min(12).max(120),
    notify_email: z.string().trim().toLowerCase().email().max(160).nullable(), mail_from: z.string().trim().max(160).nullable(),
  }).refine((x) => x.refund_half_days <= x.refund_full_days, 'Le remboursement partiel doit commencer après le remboursement total.') }),
]);

async function booking(id: string) {
  const { data } = await admin.from('bookings').select('*').eq('id', id).maybeSingle();
  if (!data) throw new HttpError(404, 'Réservation introuvable.');
  return data;
}

serve(async (req) => {
  const c = await requireBackoffice(req, ['admin', 'owner']);
  await limit(req, 'backoffice', 120, 600, c.id);
  const parsed = Input.safeParse(await readJson(req));
  if (!parsed.success) throw new HttpError(400, firstIssue(parsed.error));
  const i = parsed.data;

  switch (i.action) {
    case 'cancel': {
      await limit(req, 'refund', 10, 3600, c.id);
      const b = await booking(i.booking_id);
      await assertManages(c, b.property_id);
      if (b.source !== 'direct') throw new HttpError(400, 'Une réservation Airbnb ou Booking s’annule sur la plateforme ; elle disparaîtra ici à la synchronisation.');
      if (!['pending', 'confirmed'].includes(b.status)) throw new HttpError(409, 'Cette réservation n’est plus active.');
      const refundable = Math.round((Number(b.amount_paid) - Number(b.amount_refunded)) * 100);
      const wanted = Math.round(i.refund_eur * 100);
      if (wanted > refundable) throw new HttpError(400, `Remboursement maximum : ${(refundable / 100).toFixed(2)} €.`);
      // Statut d'abord (les dates se libèrent), remboursement ensuite, paiement par paiement.
      const { data: upd } = await admin.from('bookings').update({ status: 'cancelled', cancelled_at: new Date().toISOString(), cancel_reason: i.reason })
        .eq('id', b.id).in('status', ['pending', 'confirmed']).select('id');
      if (!upd?.length) throw new HttpError(409, 'Déjà annulée.');
      let left = wanted, done = 0;
      if (left > 0) {
        if (!stripeEnabled()) throw new HttpError(503, 'Stripe n’est pas configuré : remboursez depuis votre tableau Stripe.');
        const { data: pays } = await admin.from('payments').select('*').eq('booking_id', b.id).in('status', ['paid', 'partially_refunded']).order('created_at', { ascending: false });
        for (const p of pays ?? []) {
          if (left <= 0) break;
          const avail = Math.round((Number(p.amount) - Number(p.refunded_amount)) * 100);
          const part = Math.min(avail, left);
          if (part <= 0 || !p.payment_intent) continue;
          await refund(p.payment_intent, part, `refund-${b.id}-${p.id}-${part}`);   // même clic répété = même remboursement
          const total = Number(p.refunded_amount) + part / 100;
          await admin.from('payments').update({ refunded_amount: total, status: total >= Number(p.amount) ? 'refunded' : 'partially_refunded' }).eq('id', p.id);
          left -= part; done += part;
        }
        await admin.from('bookings').update({ amount_refunded: Number(b.amount_refunded) + done / 100 }).eq('id', b.id);
      }
      await audit(c, 'cancel_booking', 'bookings', b.id, b.property_id, { reason: i.reason, refunded_eur: done / 100 });
      if (b.guest_email) {
        const en = b.lang === 'en';
        await sendEmail([b.guest_email], en ? `Booking ${b.ref} cancelled` : `Réservation ${b.ref} annulée`,
          (en ? `Hello,\n\nYour booking ${b.ref} (${b.check_in} → ${b.check_out}) has been cancelled.` : `Bonjour,\n\nVotre réservation ${b.ref} (${b.check_in} → ${b.check_out}) est annulée.`)
          + (done ? (en ? `\nA refund of ${(done / 100).toFixed(2)} € is on its way (5 to 10 days).` : `\nUn remboursement de ${(done / 100).toFixed(2)} € est en cours (5 à 10 jours).`) : ''));
      }
      return { ok: true, refunded_eur: done / 100 };
    }

    case 'decide_request': {
      const b = await booking(i.booking_id);
      await assertManages(c, b.property_id);
      if (b.kind !== 'request' || b.status !== 'pending') throw new HttpError(409, 'Cette demande a déjà été traitée.');
      const { error } = await admin.from('bookings').update(i.accept ? { status: 'confirmed', hold_expires_at: null } : { status: 'cancelled', cancelled_at: new Date().toISOString(), cancel_reason: 'Demande refusée' })
        .eq('id', b.id).eq('status', 'pending');
      if (error?.code === '23P01') throw new HttpError(409, 'Ces dates sont prises entre-temps.');
      if (error) throw error;
      await audit(c, i.accept ? 'accept_request' : 'refuse_request', 'bookings', b.id, b.property_id);
      const en = b.lang === 'en';
      const link = i.accept ? `${await siteUrl()}/sejour/#t=${await derivedToken(secret(), 'guest', b.idempotency_key)}` : '';
      const mailed = await sendEmail([b.guest_email], en ? `Your request ${b.ref}` : `Votre demande ${b.ref}`,
        (i.accept ? (en ? `Hello,\n\nYour stay from ${b.check_in} to ${b.check_out} is confirmed.\nYour stay page: ${link}` : `Bonjour,\n\nVotre séjour du ${b.check_in} au ${b.check_out} est confirmé.\nVotre espace séjour : ${link}`)
          : (en ? `Hello,\n\nUnfortunately we cannot host you from ${b.check_in} to ${b.check_out}.` : `Bonjour,\n\nNous ne pouvons malheureusement pas vous accueillir du ${b.check_in} au ${b.check_out}.`))
        + (i.message ? `\n\n${i.message}` : ''));
      return { ok: true, mailed };
    }

    case 'feed_test': {
      await limit(req, 'feed-test', 20, 600, c.id);
      try {
        const ev = await fetchFeed(i.url);
        return { ok: true, events: ev.length, next: ev.filter((e) => e.end >= new Date().toISOString().slice(0, 10)).slice(0, 5).map((e) => ({ start: e.start, end: e.end, blocked: e.blocked })) };
      } catch (e) { return { ok: false, error: (e as Error).message.slice(0, 200) }; }
    }

    case 'feed_sync': {
      await limit(req, 'feed-sync', 20, 600, c.id);
      const { data: f } = await admin.from('channel_feeds').select('id, property_id, channel, url').eq('id', i.feed_id).maybeSingle();
      if (!f) throw new HttpError(404, 'Calendrier introuvable.');
      await assertManages(c, f.property_id);
      return await syncFeed(f);
    }

    case 'export_links':
    case 'regen_export': {
      await assertManages(c, i.property_id);
      const { data: p } = await admin.from('properties').select('id, ical_export_version').eq('id', i.property_id).single();
      let version = p!.ical_export_version as number;
      if (i.action === 'regen_export') {
        version++;
        await admin.from('properties').update({ ical_export_version: version }).eq('id', p!.id);
        await audit(c, 'regen_ical_export', 'properties', p!.id, p!.id, { version });
      }
      const base = `${Deno.env.get('SUPABASE_URL')}/functions/v1/ical-export`;
      const out: Record<string, string> = {};
      for (const ch of ['airbnb', 'booking', 'other']) out[ch] = `${base}?p=${p!.id}&c=${ch}&t=${await icalExportToken(secret(), p!.id, ch, version)}`;
      return { links: out };
    }

    case 'set_backup_code': {
      await assertManages(c, i.property_id);
      const enc = i.code ? await seal(i.code, secret(), `backup:${i.property_id}`) : null;
      await admin.from('locks').upsert({ property_id: i.property_id, backup_code_enc: enc, updated_at: new Date().toISOString() }, { onConflict: 'property_id' });
      await audit(c, i.code ? 'set_backup_code' : 'clear_backup_code', 'locks', i.property_id, i.property_id);
      return { ok: true };
    }

    case 'smart_create': {
      await assertManages(c, i.property_id);
      const id = crypto.randomUUID();
      const { error } = await admin.from('smart_actions').insert({ id, property_id: i.property_id, label: i.label, method: i.method, kind: i.kind,
        url_enc: await seal(i.url, secret(), `smart:${id}`), token_enc: i.token ? await seal(i.token, secret(), `smart-token:${id}`) : null });
      if (error) throw error;
      await audit(c, 'smart_create', 'smart_actions', id, i.property_id, { label: i.label });
      return { id };
    }

    case 'lock_token': {
      await assertManages(c, i.property_id);
      const enc = i.token ? await seal(i.token, secret(), `lock-token:${i.property_id}`) : null;
      await admin.from('locks').upsert({ property_id: i.property_id, api_token_enc: enc, updated_at: new Date().toISOString() }, { onConflict: 'property_id' });
      await audit(c, i.token ? 'set_lock_token' : 'clear_lock_token', 'locks', i.property_id, i.property_id);
      return { ok: true };
    }

    case 'lock_locate': {
      await assertManages(c, i.property_id);
      await limit(req, 'lock-api', 20, 600, c.id);
      const lock = await nukiLock(i.property_id);
      const pos = await lockPosition(lock.token, lock.device_id).catch((e) => { throw new HttpError(502, (e as Error).message); });
      await admin.from('properties').update({ lat: pos.lat, lng: pos.lng }).eq('id', i.property_id);
      await audit(c, 'lock_locate', 'properties', i.property_id, i.property_id);
      return pos;
    }

    case 'lock_code': {
      await limit(req, 'lock-api', 20, 600, c.id);
      const b = await booking(i.booking_id);
      await assertManages(c, b.property_id);
      const code = await renewStayCode(b);
      await audit(c, 'lock_code', 'bookings', b.id, b.property_id);
      return { code };
    }

    case 'smart_test': {
      await limit(req, 'smart-test', 20, 600, c.id);
      const { data: a } = await admin.from('smart_actions').select('*').eq('id', i.id).maybeSingle();
      if (!a) throw new HttpError(404, 'Commande introuvable.');
      await assertManages(c, a.property_id);
      const url = await unseal(a.url_enc, secret(), `smart:${a.id}`);
      const token = a.token_enc ? await unseal(a.token_enc, secret(), `smart-token:${a.id}`) : null;
      try {
        const r = await fetch(url, { method: a.method, headers: token ? { Authorization: `Bearer ${token}` } : {}, signal: AbortSignal.timeout(6000) });
        return { ok: r.ok, status: r.status };
      } catch (e) { return { ok: false, error: (e as Error).message.slice(0, 200) }; }
    }

    case 'guest_link': {
      const b = await booking(i.booking_id);
      await assertManages(c, b.property_id);
      if (b.source !== 'direct' || !b.idempotency_key) throw new HttpError(400, 'Pas d’espace séjour pour une réservation importée.');
      await audit(c, 'view_guest_link', 'bookings', b.id, b.property_id);
      return { url: `${await siteUrl()}/sejour/#t=${await derivedToken(secret(), 'guest', b.idempotency_key)}` };
    }

    case 'create_user': {
      // Seul un admin crée des comptes et attribue des rôles. Le compte reçoit un lien pour choisir son mot de passe.
      if (!c.roles.includes('admin')) throw new HttpError(403, 'Réservé à l’administrateur.');
      await limit(req, 'create-user', 10, 3600, c.id);
      const { data, error } = await admin.auth.admin.inviteUserByEmail(i.email, { data: { display_name: i.display_name }, redirectTo: Deno.env.get('BACKOFFICE_URL') || undefined });
      if (error) throw new HttpError(400, 'Impossible de créer ce compte (adresse déjà utilisée ?).');
      const uid = data.user!.id;
      await admin.from('profiles').upsert({ id: uid, display_name: i.display_name });
      await admin.from('user_roles').insert({ user_id: uid, role: i.role, granted_by: c.id });
      for (const p of i.property_ids) {
        if (i.role === 'owner') await admin.from('properties').update({ owner_id: uid }).eq('id', p);
        else if (i.role === 'staff') await admin.from('property_staff').upsert({ property_id: p, user_id: uid });
      }
      await audit(c, 'create_user', 'user_roles', uid, null, { role: i.role, properties: i.property_ids });
      return { id: uid };
    }

    case 'save_settings': {
      if (!c.roles.includes('admin')) throw new HttpError(403, 'Réservé à l’administrateur.');
      const { error } = await admin.from('app_settings').update(i.settings).eq('id', 1);
      if (error) throw new HttpError(400, 'Réglages refusés.');
      await audit(c, 'save_settings', 'app_settings', '1', null, i.settings);   // en plus du déclencheur (avant / après)
      return { ok: true };
    }

    case 'export_guest': {
      // Droit d'accès RGPD : toutes les données d'un voyageur pour cette réservation.
      const b = await booking(i.booking_id);
      await assertManages(c, b.property_id);
      const [{ data: pays }, { data: msgs }, { data: insp }, { data: rev }] = await Promise.all([
        admin.from('payments').select('kind, amount, status, refunded_amount, created_at, paid_at').eq('booking_id', b.id),
        admin.from('guest_messages').select('text, created_at').eq('booking_id', b.id),
        admin.from('inspections').select('phase, rooms, signer, signed_at').eq('booking_id', b.id),
        admin.from('reviews').select('rating, text, created_at').eq('booking_id', b.id),
      ]);
      const { guest_token_hash: _a, guest_token_enc: _b, status_key_hash: _c, idempotency_key: _d, request_hash: _e, webkey_enc: _f, bold_share_id: _g, lock_code_enc: _h, lock_auth_id: _k, ...safe } = b;
      await audit(c, 'export_guest_data', 'bookings', b.id, b.property_id);
      return { booking: safe, payments: pays, messages: msgs, inspections: insp, reviews: rev };
    }
  }
}, { maxBytes: 20_000 });

