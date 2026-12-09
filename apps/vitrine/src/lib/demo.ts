// Serveur simulé de la démo publique (aucune base reliée). Il réutilise le code serveur réel
// (calcul des prix, création idempotente, règles de l'espace voyageur) avec un stockage local.
// Les logements de la démo sont ceux du seed : sans prix ni capacité saisis, donc la réservation
// passe en « demande », comme elle le ferait en production tant que le propriétaire n'a rien saisi.
import { createBooking, derivedToken, BookingError, type BookingDeps } from '@core/booking.ts';
import { quote } from '@core/pricing.ts';
import { CreateBookingInput, QuoteInput, firstIssue } from '@core/schemas.ts';
import { overlaps, parisNow } from '@core/dates.ts';
import { sha256Hex } from '@core/crypto.ts';
import { phaseOf } from '@core/access.ts';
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
  { ...base, id: 'appartement', position: 2, name_fr: 'L’appartement', name_en: 'The apartment', color: '#5E6650' },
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
    case 'guest': {
      const rows = load();
      let row: Row | undefined;
      for (const r of rows) if ((await derivedToken(SECRET, 'guest', r.idempotency_key)) === b.token) row = r;
      if (!row || row.status !== 'confirmed') throw new ApiError(404, 'Ce lien n’est pas (ou plus) valable.');
      if (b.action !== 'get') throw new ApiError(403, 'Démo : cette action n’envoie rien.');
      const p = PROPS.find((x) => x.id === row!.property_id)!;
      return {
        phase: phaseOf({ check_in: row.check_in, check_out: row.check_out, checkin_time: p.checkin_time, checkout_time: p.checkout_time }, parisNow().key),
        now: parisNow().key,
        booking: { ref: row.ref, status: row.status, property_id: row.property_id, property: p.name_fr, check_in: row.check_in, check_out: row.check_out,
          checkin_time: p.checkin_time, checkout_time: p.checkout_time, adults: row.adults, children: row.children, first_name: String(row.guest_name).split(' ')[0], form_done: false },
        place: { district: p.district, address: null, lat: null, lng: null },
        modules: { before_arrival: null, access: null, guide: null, call: null, smart: null, inspection: null, review: null },
      };
    }
  }
  throw new ApiError(404, 'Inconnu.');
}

async function findByStatusKey(ref: string, key: string): Promise<Row> {
  const r = load().find((x) => x.ref === ref);
  if (!r || (await sha256Hex(key)) !== r.status_key_hash) throw new ApiError(404, 'Réservation introuvable.');
  return r;
}
