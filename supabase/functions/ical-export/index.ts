// Flux iCal d'un logement, à coller dans Airbnb ou Booking (« Importer un calendrier »).
// Un lien par canal : le flux destiné à Airbnb contient nos réservations directes, nos blocages et
// les réservations Booking (et inversement), jamais les réservations du canal lui-même (pas de boucle).
// Jeton signé (HMAC, 128 bits), régénérable. Aucune donnée personnelle dans le flux.
import { admin, secret, siteUrl } from '../_shared/db.ts';
import { exportIcal } from '../_shared/core/ical.ts';
import { icalExportToken, safeEqual } from '../_shared/core/crypto.ts';
import { addDays, parisNow } from '../_shared/core/dates.ts';

const notFound = () => new Response('Not found', { status: 404 });

Deno.serve(async (req) => {
  if (req.method !== 'GET') return new Response('Méthode non autorisée', { status: 405 });
  const u = new URL(req.url);
  const id = u.searchParams.get('p') ?? '', channel = u.searchParams.get('c') ?? '', token = u.searchParams.get('t') ?? '';
  if (!/^[a-z0-9-]{2,40}$/.test(id) || !['airbnb', 'booking', 'other'].includes(channel) || !/^[A-Za-z0-9_-]{22}$/.test(token)) return notFound();
  const { data: p } = await admin.from('properties').select('id, name_fr, ical_export_version').eq('id', id).maybeSingle();
  if (!p || !safeEqual(token, await icalExportToken(secret(), p.id, channel, p.ical_export_version))) return notFound();
  const since = addDays(parisNow().date, -30);
  const { data: rows } = await admin.from('bookings').select('id, check_in, check_out, source, status, kind')
    .eq('property_id', p.id).eq('status', 'confirmed').gte('check_out', since).neq('source', channel);
  const body = exportIcal({ host: new URL(await siteUrl()).host, name: p.name_fr, ranges: (rows ?? []).map((b) => ({ id: b.id, start: b.check_in, end: b.check_out })) });
  return new Response(body, { headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Cache-Control': 'public, max-age=300', 'X-Content-Type-Options': 'nosniff' } });
});
