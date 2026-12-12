// Serveur simulé de la démo publique (aucune base reliée). Il réutilise le code serveur réel
// (calcul des prix, création idempotente, règles de l'espace voyageur) avec un stockage local.
// Les logements de la démo sont ceux du seed : sans prix ni capacité saisis, donc la réservation
// passe en « demande », comme elle le ferait en production tant que le propriétaire n'a rien saisi.
import { createBooking, derivedToken, BookingError, type BookingDeps } from '@core/booking.ts';
import { quote } from '@core/pricing.ts';
import { CreateBookingInput, QuoteInput, firstIssue } from '@core/schemas.ts';
import { overlaps, parisNow } from '@core/dates.ts';
import { sha256Hex } from '@core/crypto.ts';
import { meters, nearEnough, phaseOf } from '@core/access.ts';
import { ApiError, type Property } from './api.ts';
import { siteRoot } from './dom.ts';

type Row = Record<string, unknown> & { id: string; ref: string; property_id: string; check_in: string; check_out: string; status: string; kind: string; idempotency_key: string };
const KEY = 'demo-bookings-v1';
const SECRET = 'demo-only-secret-not-used-in-production';
const load = (): Row[] => JSON.parse(localStorage.getItem(KEY) ?? '[]');
const save = (r: Row[]) => localStorage.setItem(KEY, JSON.stringify(r));

const base = { line_fr: '', line_en: '', description_fr: '', description_en: '', capacity: null, bedrooms: null, bathrooms: null, surface_m2: null,
  amenities_fr: [], amenities_en: [], district: 'La Duranne, Aix-en-Provence', checkin_time: '16:00', checkout_time: '11:00', price_from: null, min_nights: 1 };
const PROPS: Property[] = [
  { ...base, id: 'villa', position: 1, name_fr: 'La villa', name_en: 'The villa', color: '#F3F0EA' },
];
const RATES = (property_id: string) => ({ property_id, base_price: null, weekend_price: null, min_nights: 1, max_nights: 30, cleaning_fee: 0, tourist_tax_per_adult_night: 0, payment_mode: 'full' as const, deposit_rate: 0.3, balance_days_before: 30 });

const deps = (): BookingDeps => ({
  secret: SECRET, siteUrl: siteRoot().replace(/\/$/, ''), today: parisNow().date, termsVersion: 'demo', stripeEnabled: false,
  async load(id) {
    const p = PROPS.find((x) => x.id === id);
    return p ? { property: { id: p.id, published: true, capacity: p.capacity, name_fr: p.name_fr, name_en: p.name_en }, rates: RATES(p.id), periods: [] } : null;
  },
  async createTx(p) {
    const rows = load();
    const same = rows.find((r) => r.idempotency_key === p.idempotency_key);
    if (same) return same.request_hash === p.request_hash ? { replay: true, id: same.id, ref: same.ref, status: same.status, kind: same.kind as 'request' } : { error: 'idempotency_mismatch' };
    const active = rows.filter((r) => r.property_id === p.property_id && ['pending', 'confirmed'].includes(r.status));
    if (active.some((r) => overlaps(r.check_in, r.check_out, p.check_in as string, p.check_out as string))) return { error: 'dates_taken' };
    const row = { ...p, id: crypto.randomUUID(), status: 'pending', kind: p.kind as string, created_at: new Date().toISOString() } as unknown as Row;
    save([...rows, row]);
    return { replay: false, id: row.id, ref: row.ref, status: 'pending', kind: 'request' };
  },
  async stripeCheckout() { throw new Error('Pas de paiement dans la démo.'); },
  async attachCheckout() { throw new Error('Pas de paiement dans la démo.'); },
});

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function handle(fn: string, body: unknown): Promise<unknown> {
  await wait(260);          // la démo répond au rythme d'un vrai serveur, pas instantanément
  const b = (body ?? {}) as Record<string, unknown>;
  switch (fn) {
    case 'catalog': return { properties: PROPS, photos: [], reviews: [], policy: null };
    case 'unavailable':
      return load().filter((r) => r.property_id === b.property && ['pending', 'confirmed'].includes(r.status)).map((r) => ({ check_in: r.check_in, check_out: r.check_out }));
    case 'quote': {
      const p = QuoteInput.safeParse(b);
      if (!p.success) throw new ApiError(400, firstIssue(p.error));
      const busy = load().filter((r) => r.property_id === p.data.property_id && ['pending', 'confirmed'].includes(r.status));
      const q = quote(RATES(p.data.property_id), [], { ...p.data, today: parisNow().date });
      return { available: !busy.some((r) => overlaps(p.data.check_in, p.data.check_out, r.check_in, r.check_out)), payment: 'request', ...(q.ok ? { quote: q.quote } : { error: q.error }) };
    }
    case 'create-booking': {
      const p = CreateBookingInput.safeParse(b);
      if (!p.success) throw new ApiError(400, firstIssue(p.error));
      try { return await createBooking(p.data, deps()); }
      catch (e) { if (e instanceof BookingError) throw new ApiError(e.status, e.message); throw e; }
    }
    case 'booking-status': {
      const r = await findByStatusKey(String(b.ref), String(b.key));
      return { ref: r.ref, property_id: r.property_id, check_in: r.check_in, check_out: r.check_out, adults: r.adults, children: r.children, kind: r.kind,
        status: r.status, amount_total: null, amount_paid: 0, balance_due_date: null, balance_paid: false,
        guest_url: r.status === 'confirmed' ? `${siteRoot()}sejour/#t=${await derivedToken(SECRET, 'guest', r.idempotency_key)}` : null, address: null, district: 'La Duranne, Aix-en-Provence' };
    }
    case 'demo-confirm': {
      // Démo seulement : jouer le rôle du propriétaire qui accepte la demande.
      const rows = load(); const r = rows.find((x) => x.ref === b.ref);
      if (r) { r.status = 'confirmed'; save(rows); }
      return { ok: !!r };
    }
    case 'guest': return demoGuest(b);
  }
  throw new ApiError(404, 'Inconnu.');
}

async function findByStatusKey(ref: string, key: string): Promise<Row> {
  const r = load().find((x) => x.ref === ref);
  if (!r || (await sha256Hex(key)) !== r.status_key_hash) throw new ApiError(404, 'Réservation introuvable.');
  return r;
}

// ------------------------------------------------------------------ espace séjour de démonstration
// Lit ce que le propriétaire a saisi dans la console de démo (même navigateur). `#t=demo` ouvre un séjour
// en cours sans réserver. Rien n'est envoyé : ni serrure, ni télé, ni message.
type ConsoleDB = Record<string, Record<string, unknown>[]>;
const consoleDb = (): ConsoleDB => { try { return JSON.parse(localStorage.getItem('console-demo-v1') ?? '{}'); } catch { return {}; } };
const NEAR = 'demo-guest-near';

async function demoGuest(b: Record<string, unknown>) {
  const rows = load();
  let row: Row | undefined;
  if (b.token === 'demo') {
    const d = parisNow().date, out = new Date(Date.parse(d) + 3 * 864e5).toISOString().slice(0, 10);
    row = { id: 'demo', ref: 'DEMO', property_id: 'villa', check_in: d, check_out: out, status: 'confirmed', kind: 'stay', idempotency_key: 'demo', adults: 2, children: 0, guest_name: 'Invité de démonstration' };
  } else for (const r of rows) if ((await derivedToken(SECRET, 'guest', r.idempotency_key)) === b.token) row = r;
  if (!row || row.status !== 'confirmed') throw new ApiError(404, 'Ce lien n’est pas (ou plus) valable.');
  const p = PROPS.find((x) => x.id === row!.property_id)!;
  const db = consoleDb();
  const pick = (t: string) => (db[t] ?? []).find((x) => x.property_id === row!.property_id) ?? {};
  const place = (db.properties ?? []).find((x) => x.id === row!.property_id) ?? {};
  const lat = place.lat as number | null ?? null, lng = place.lng as number | null ?? null, radius = place.geofence_m as number | null ?? null;
  const fenced = lat != null && lng != null && radius != null;
  const phase = b.token === 'demo' ? 'during' : phaseOf({ check_in: row.check_in, check_out: row.check_out, checkin_time: p.checkin_time, checkout_time: p.checkout_time }, parisNow().key);

  if (b.action === 'near') {
    if (!fenced) return { ok: true };
    const d = meters(Number(b.lat), Number(b.lng), lat!, lng!);
    if (!nearEnough(d, radius!, Number(b.accuracy) || 50)) throw new ApiError(403, `Vous semblez être à ${d >= 1000 ? (d / 1000).toFixed(1).replace('.', ',') + ' km' : Math.round(d / 10) * 10 + ' m'} du logement (rayon choisi : ${radius} m). Réessayez devant l’entrée.`);
    sessionStorage.setItem(NEAR, row.id);
    return { ok: true };
  }
  if (b.action !== 'get') throw new ApiError(403, 'Démo : rien n’est envoyé (aucun équipement ni propriétaire relié).');

  const g = pick('property_guides'), lock = pick('locks');
  const code = ((db.demo_codes ?? []).find((x) => x.booking_id === row!.id)?.code as string | undefined)
    ?? ((db.demo_backup ?? []).find((x) => x.property_id === row!.property_id)?.code as string | undefined) ?? null;
  const reveal = phase !== 'during' ? 'no' : fenced && sessionStorage.getItem(NEAR) !== row.id ? 'need_near' : 'yes';
  const smart = (db.smart_actions ?? []).filter((x) => x.property_id === row!.property_id && x.enabled).map((x) => ({ id: String(x.id), label: String(x.label), kind: String(x.kind ?? 'other') }));
  const v = (k: string) => (g[k] as string | null | undefined) ?? null;
  return {
    phase, now: parisNow().key, demo: true,
    booking: { ref: row.ref, status: row.status, property_id: row.property_id, property: p.name_fr, check_in: row.check_in, check_out: row.check_out,
      checkin_time: p.checkin_time, checkout_time: p.checkout_time, adults: row.adults, children: row.children, first_name: String(row.guest_name).split(' ')[0], form_done: false },
    place: { district: p.district, address: null, lat, lng },
    modules: {
      before_arrival: null,
      access: { label: (lock.label as string) ?? null, provider: String(lock.provider ?? 'none'), state: reveal, webkey: null,
        stay_code: reveal === 'yes' ? code ?? '246810' : null, sample: !code, radius, code: null, from: `${row.check_in} ${p.checkin_time}`, to: `${row.check_out} ${p.checkout_time}` },
      guide: { wifi_name: v('wifi_name'), wifi_password: v('wifi_password'), bt_name: v('bt_name'), bt_pin: v('bt_pin'), tv_notes: v('tv_notes'),
        equipment: v('equipment'), pool: v('pool'), trash: v('trash'), addresses: v('addresses'), departure: v('departure'), rules: v('rules') },
      call: null,
      smart,
      inspection: null, review: null,
    },
  };
}
