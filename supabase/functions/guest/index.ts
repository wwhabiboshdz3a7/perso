// Espace voyageur : accès par le lien privé du séjour (jeton 128 bits, seule son empreinte est en base).
// Tout ce qui est affiché ou déclenché est vérifié ici : statut, dates, heure de Paris, module activé.
import { HttpError, readJson, serve } from '../_shared/http.ts';
import { limit } from '../_shared/guard.ts';
import { admin, secret } from '../_shared/db.ts';
import { notify } from '../_shared/notify.ts';
import { renewStayCode } from '../_shared/lockcodes.ts';
import { GuestInput, firstIssue } from '../_shared/core/schemas.ts';
import { sha256Hex, unseal } from '../_shared/core/crypto.ts';
import { canReveal, meters, nearEnough, phaseOf } from '../_shared/core/access.ts';
import { parisNow } from '../_shared/core/dates.ts';

type Mod = { module: string; enabled: boolean; settings: Record<string, unknown> };

async function load(token: string) {
  const { data: b } = await admin.from('bookings')
    .select('*, properties(name_fr, name_en, district, address, lat, lng, geofence_m, checkin_time, checkout_time)')
    .eq('guest_token_hash', await sha256Hex(token)).maybeSingle();
  if (!b || !['confirmed', 'pending'].includes(b.status) || b.source !== 'direct') throw new HttpError(404, 'Ce lien n’est pas (ou plus) valable.');
  const { data: mods } = await admin.from('guest_modules').select('module, enabled, settings').eq('property_id', b.property_id);
  const on = (m: string) => (mods as Mod[] ?? []).find((x) => x.module === m && x.enabled);
  const p = b.properties;
  const phase = phaseOf({ check_in: b.check_in, check_out: b.check_out, checkin_time: p.checkin_time, checkout_time: p.checkout_time }, parisNow().key);
  return { b, p, on, phase };
}

serve(async (req) => {
  await limit(req, 'guest', 120, 600);
  const parsed = GuestInput.safeParse(await readJson(req, 2_200_000));
  if (!parsed.success) throw new HttpError(400, firstIssue(parsed.error));
  const i = parsed.data;
  const { b, p, on, phase } = await load(i.token);
  const confirmed = b.status === 'confirmed';

  if (i.action === 'get') {
    const [{ data: g }, { data: lock }, { data: smart }, { data: insp }, { data: rev }] = await Promise.all([
      admin.from('property_guides').select('*').eq('property_id', b.property_id).maybeSingle(),
      admin.from('locks').select('provider, label, backup_code_enc, rotate_codes, has_api_token').eq('property_id', b.property_id).maybeSingle(),
      admin.from('smart_actions').select('id, label, kind').eq('property_id', b.property_id).eq('enabled', true).order('position'),
      admin.from('inspections').select('phase, signed_at').eq('booking_id', b.id),
      admin.from('reviews').select('rating').eq('booking_id', b.id).maybeSingle(),
    ]);
    const reveal = canReveal({ status: b.status, phase, geofence: p.geofence_m != null && p.lat != null, revealedAt: b.access_revealed_at });
    // Serrure Nuki : le code du séjour est créé sur la serrure au premier affichage, puis relu chiffré.
    let stayCode: string | null = null;
    if (reveal === 'yes' && lock?.provider === 'nuki' && lock.has_api_token) {
      stayCode = b.lock_code_enc ? await unseal(b.lock_code_enc, secret(), `lock-code:${b.id}`).catch(() => null)
        : lock.rotate_codes ? await renewStayCode(b).then(async (c) => {
          await admin.from('access_events').insert({ property_id: b.property_id, booking_id: b.id, kind: 'code', result: 'ok' });
          return c;
        }).catch(() => null) : null;
    }
    const access = on('access') && lock?.provider !== 'none' ? {
      label: lock?.label ?? null, provider: lock?.provider, state: reveal,
      webkey: reveal === 'yes' && b.webkey_enc ? await unseal(b.webkey_enc, secret(), `webkey:${b.id}`).catch(() => null) : null,
      stay_code: stayCode,
      code: reveal === 'yes' && lock?.backup_code_enc ? await unseal(lock.backup_code_enc, secret(), `backup:${b.property_id}`).catch(() => null) : null,
      from: `${b.check_in} ${p.checkin_time}`, to: `${b.check_out} ${p.checkout_time}`,
    } : null;
    return {
      phase, now: parisNow().key,
      booking: { ref: b.ref, status: b.status, property_id: b.property_id, property: b.lang === 'en' ? p.name_en || p.name_fr : p.name_fr,
        check_in: b.check_in, check_out: b.check_out, checkin_time: p.checkin_time, checkout_time: p.checkout_time, adults: b.adults, children: b.children,
        first_name: String(b.guest_name ?? '').split(' ')[0], form_done: !!b.arrival_form },
      // Adresse précise seulement pour un séjour confirmé ; sinon le quartier.
      place: { district: p.district, address: confirmed ? p.address : null, lat: confirmed ? p.lat : null, lng: confirmed ? p.lng : null },
      modules: {
        before_arrival: on('before_arrival') && phase === 'before' ? { rules: g?.rules ?? null } : null,
        access,
        guide: on('guide') && confirmed ? { wifi_name: g?.wifi_name, wifi_password: phase === 'during' ? g?.wifi_password : null, bt_name: g?.bt_name, bt_pin: phase === 'during' ? g?.bt_pin : null, tv_notes: g?.tv_notes, equipment: g?.equipment, pool: g?.pool, trash: g?.trash, addresses: g?.addresses, departure: g?.departure, rules: g?.rules } : null,
        call: on('call') && confirmed && g?.owner_phone ? { phone: g.owner_phone, whatsapp: g.whatsapp } : null,
        smart: on('smart') && phase === 'during' && confirmed ? smart ?? [] : null,
        inspection: on('inspection') && confirmed && phase !== 'before' ? { done: (insp ?? []).filter((x) => x.signed_at).map((x) => x.phase) } : null,
        review: on('review') && phase === 'after' && confirmed ? { done: !!rev } : null,
      },
    };
  }

  if (i.action === 'form') {
    if (!on('before_arrival') || phase === 'after') throw new HttpError(403, 'Formulaire indisponible.');
    await admin.from('bookings').update({ arrival_form: { arrival_time: i.arrival_time, adults: i.adults, children: i.children, plate: i.plate, phone: i.phone, note: i.note } }).eq('id', b.id);
    await notify({ kind: 'arrival_form', property_id: b.property_id, booking_id: b.id, title: `Formulaire d’arrivée rempli : ${b.ref}`, body: `Arrivée prévue ${b.check_in} vers ${i.arrival_time}` });
    return { ok: true };
  }

  if (i.action === 'near') {
    await limit(req, 'near', 12, 600);
    if (!on('access') || canReveal({ status: b.status, phase, geofence: false, revealedAt: null }) === 'no') throw new HttpError(403, 'Le code s’affiche pendant votre séjour, à partir de l’heure d’arrivée.');
    if (p.geofence_m == null || p.lat == null) return { ok: true };
    const d = meters(i.lat, i.lng, p.lat, p.lng);
    if (!nearEnough(d, p.geofence_m, i.accuracy)) {
      await admin.from('access_events').insert({ property_id: b.property_id, booking_id: b.id, kind: 'near', result: 'refused', detail: `${Math.round(d)} m` });
      throw new HttpError(403, `Vous semblez être à ${d >= 1000 ? (d / 1000).toFixed(1).replace('.', ',') + ' km' : Math.round(d / 10) * 10 + ' m'} du logement. Réessayez devant l’entrée.`);
    }
    await admin.from('bookings').update({ access_revealed_at: new Date().toISOString() }).eq('id', b.id).is('access_revealed_at', null);
    await admin.from('access_events').insert({ property_id: b.property_id, booking_id: b.id, kind: 'near', result: 'ok' });
    return { ok: true };
  }

  if (i.action === 'smart') {
    if (!on('smart') || phase !== 'during' || !confirmed) throw new HttpError(403, 'Disponible pendant votre séjour.');
    const { data: a } = await admin.from('smart_actions').select('*').eq('id', i.id).eq('property_id', b.property_id).eq('enabled', true).maybeSingle();
    if (!a) throw new HttpError(404, 'Commande inconnue.');
    const { count } = await admin.from('access_events').select('id', { count: 'exact', head: true }).eq('booking_id', b.id).eq('kind', 'smart')
      .gte('created_at', new Date(Date.now() - 864e5).toISOString());
    if ((count ?? 0) >= a.max_per_day) throw new HttpError(429, 'Limite du jour atteinte.');
    const url = await unseal(a.url_enc, secret(), `smart:${a.id}`);
    const token = a.token_enc ? await unseal(a.token_enc, secret(), `smart-token:${a.id}`) : null;
    let ok = false;
    try {
      const r = await fetch(url, { method: a.method, headers: token ? { Authorization: `Bearer ${token}` } : {}, signal: AbortSignal.timeout(6000) });
      ok = r.ok;
    } catch { ok = false; }
    await admin.from('access_events').insert({ property_id: b.property_id, booking_id: b.id, kind: 'smart', result: ok ? 'ok' : 'error', detail: a.label });
    if (!ok) throw new HttpError(502, 'L’équipement n’a pas répondu.');
    return { ok: true };
  }

  if (i.action === 'message') {
    await limit(req, 'guest-msg', 10, 3600, b.id);
    await admin.from('guest_messages').insert({ booking_id: b.id, text: i.text });
    await notify({ kind: 'guest_message', property_id: b.property_id, booking_id: b.id, title: `Message de ${String(b.guest_name ?? '').split(' ')[0]} (${b.ref})`, body: i.text.slice(0, 140) });
    return { ok: true };
  }

  if (i.action === 'photo') {
    if (!on('inspection') || !confirmed || phase === 'before') throw new HttpError(403, 'État des lieux indisponible.');
    await limit(req, 'guest-photo', 60, 3600, b.id);
    const bin = Uint8Array.from(atob(i.image.split(',')[1]), (c) => c.charCodeAt(0));
    if (bin[0] !== 0xff || bin[1] !== 0xd8) throw new HttpError(400, 'Image invalide.');      // vrai JPEG
    const path = `${b.id}/${i.phase}/${crypto.randomUUID()}.jpg`;
    const { error } = await admin.storage.from('inspections').upload(path, bin, { contentType: 'image/jpeg' });
    if (error) throw error;
    return { path };
  }

  if (i.action === 'inspection') {
    if (!on('inspection') || !confirmed || phase === 'before') throw new HttpError(403, 'État des lieux indisponible.');
    const { data: cur } = await admin.from('inspections').select('signed_at').eq('booking_id', b.id).eq('phase', i.phase).maybeSingle();
    if (cur?.signed_at) throw new HttpError(409, 'Cet état des lieux est déjà signé.');
    const rooms = i.rooms.map((r) => ({ ...r, photos: r.photos.filter((x) => x.startsWith(`${b.id}/${i.phase}/`)) }));
    const sig = Uint8Array.from(atob(i.signature.split(',')[1]), (c) => c.charCodeAt(0));
    const sigPath = `${b.id}/${i.phase}/signature.png`;
    await admin.storage.from('inspections').upload(sigPath, sig, { contentType: 'image/png', upsert: true });
    await admin.from('inspections').upsert({ booking_id: b.id, phase: i.phase, rooms, signer: i.signer, signature_path: sigPath, signed_at: new Date().toISOString() }, { onConflict: 'booking_id,phase' });
    await notify({ kind: 'inspection', property_id: b.property_id, booking_id: b.id, title: `État des lieux ${i.phase === 'arrival' ? 'd’arrivée' : 'de départ'} signé : ${b.ref}` });
    return { ok: true };
  }

  if (i.action === 'review') {
    if (!on('review') || phase !== 'after' || !confirmed) throw new HttpError(403, 'Vous pourrez laisser un avis après votre départ.');
    const { error } = await admin.from('reviews').insert({ property_id: b.property_id, booking_id: b.id, source: 'site', rating: i.rating, text: i.text,
      author_name: String(b.guest_name ?? 'Voyageur').split(' ')[0].slice(0, 60), stay_month: b.check_in.slice(0, 8) + '01', published: false });
    if (error?.code === '23505') throw new HttpError(409, 'Vous avez déjà laissé un avis. Merci !');
    if (error) throw error;
    await notify({ kind: 'review', property_id: b.property_id, booking_id: b.id, title: `Nouvel avis (${i.rating}/5) à relire`, body: i.text.slice(0, 140) });
    return { ok: true };
  }
  throw new HttpError(400, 'Action inconnue.');
}, { maxBytes: 2_200_000 });
