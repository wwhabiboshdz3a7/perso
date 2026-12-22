// Back-office de démonstration : aucune base reliée, tout reste dans ce navigateur.
// Les logements sont ceux du seed (sans prix ni faits) ; les réservations sont celles faites
// sur la vitrine de démo (même origine, même stockage local). Rien n'est inventé.
import { totp, verifyTotp, sha256Hex } from '@core/crypto.ts';
import { derivedToken } from '@core/booking.ts';
import type { Q, Row, Store } from './store.ts';

const K = 'console-demo-v1', BK = 'demo-bookings-v1', AUTH = 'console-demo-auth';
const SECRET = 'demo-only-secret-not-used-in-production';
type DB = Record<string, Row[]>;

function seed(): DB {
  const props = [
    { id: 'villa', published: true, position: 1, name_fr: 'La villa', name_en: 'The villa', color: '#F3F0EA', district: 'La Duranne, Aix-en-Provence' },
  ].map((p) => ({ owner_id: null, line_fr: '', line_en: '', description_fr: '', description_en: '', capacity: null, bedrooms: null, bathrooms: null, surface_m2: null,
    amenities_fr: [], amenities_en: [], address: null, lat: null, lng: null, geofence_m: null, checkin_time: '16:00', checkout_time: '11:00', ical_export_version: 1, registration_number: null, ...p }));
  const modules = ['before_arrival', 'access', 'guide', 'call', 'smart', 'inspection', 'review'];
  return {
    properties: props,
    rates: props.map((p) => ({ property_id: p.id, base_price: null, weekend_price: null, min_nights: 1, max_nights: 30, cleaning_fee: 0, tourist_tax_per_adult_night: 0, payment_mode: 'full', deposit_rate: 0.3, balance_days_before: 30 })),
    rate_periods: [], channel_feeds: [], smart_actions: [], cleaning_tasks: [], maintenance_tickets: [], payments: [], audit_log: [], notifications: [],
    guest_messages: [], access_events: [], inspections: [], reviews: [], property_photos: [], property_staff: [], push_subscriptions: [],
    guest_modules: props.flatMap((p) => modules.map((m) => ({ property_id: p.id, module: m, enabled: false, settings: {} }))),
    property_guides: props.map((p) => ({ property_id: p.id, wifi_name: null, wifi_password: null, equipment: null, pool: null, trash: null, addresses: null, departure: null, rules: null, owner_phone: null, whatsapp: false, bt_name: null, bt_pin: null, tv_notes: null })),
    locks: props.map((p) => ({ property_id: p.id, provider: 'bold', device_id: null, label: null, has_backup_code: false })),
    demo_codes: [],
    profiles: [{ id: 'demo-admin', display_name: 'Compte de démonstration', phone: null }],
    user_roles: [{ user_id: 'demo-admin', role: 'admin', granted_at: new Date().toISOString() }],
    app_settings: [{ id: 1, cancellation_fr: '', cancellation_en: '', refund_full_days: 30, refund_half_days: 14, photo_retention_days: 60, guest_data_months: 36, notify_email: null }],
  };
}

const load = (): DB => { try { return { ...seed(), ...JSON.parse(localStorage.getItem(K) ?? '{}') }; } catch { return seed(); } };
const loadBookings = (): Row[] => JSON.parse(localStorage.getItem(BK) ?? '[]');

function match(r: Row, m: Row) { return Object.entries(m).every(([k, v]) => r[k] === v); }
function apply(rows: Row[], q: Q = {}) {
  let out = rows.filter((r) => match(r, q.eq ?? {}));
  if (q.in) out = out.filter((r) => q.in![1].includes(r[q.in![0]]));
  if (q.gte) out = out.filter((r) => r[q.gte![0]] >= (q.gte![1] as string));
  if (q.lte) out = out.filter((r) => r[q.lte![0]] <= (q.lte![1] as string));
  if (q.lt) out = out.filter((r) => r[q.lt![0]] < (q.lt![1] as string));
  if (q.order) { const [k, asc] = q.order; out = [...out].sort((a, b) => (a[k] > b[k] ? 1 : a[k] < b[k] ? -1 : 0) * (asc ? 1 : -1)); }
  return q.limit ? out.slice(0, q.limit) : out;
}
const overlap = (a: Row, b: Row) => a.check_in < b.check_out && b.check_in < a.check_out;

export class DemoStore implements Store {
  demo = true;
  db = load();
  private save() {
    const { ...rest } = this.db;
    localStorage.setItem(K, JSON.stringify(rest));
  }
  private bookings(): Row[] { return loadBookings().map((b) => ({ source: 'direct', amount_paid: 0, amount_refunded: 0, amount_total: null, ...b, has_lock_code: (this.db.demo_codes ?? []).some((x) => x.booking_id === b.id) })); }
  private audit(action: string, entity: string, entity_id: string | null, property_id: string | null, after: unknown = null) {
    this.db.audit_log.unshift({ id: crypto.randomUUID(), at: new Date().toISOString(), actor: 'demo-admin', action, entity, entity_id, property_id, after });
    this.save();
  }

  // ---------------------------------------------------------------- authentification simulée
  totpSecret(): string {
    let s = localStorage.getItem(AUTH + '-secret');
    if (!s) { const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; s = [...crypto.getRandomValues(new Uint8Array(32))].map((b) => A[b % 32]).join(''); localStorage.setItem(AUTH + '-secret', s); }
    return s;
  }
  currentCode() { return totp(this.totpSecret()); }
  async session() {
    const s = sessionStorage.getItem(AUTH);
    return s ? JSON.parse(s) : null;
  }
  async signIn(email: string, password: string) {
    if (email.trim().toLowerCase() !== 'demo@console.test' || password !== 'demonstration') throw new Error('Identifiants incorrects. (Démo : demo@console.test / demonstration)');
    sessionStorage.setItem(AUTH, JSON.stringify({ email, aal: 'aal1', next: 'aal2', roles: ['admin'] }));
  }
  async resetPassword() { /* démo : rien n'est envoyé */ }
  async factors() { return localStorage.getItem(AUTH + '-enrolled') ? [{ id: 'demo-factor', status: 'verified' }] : []; }
  async enroll() {
    const secret = this.totpSecret();
    return { id: 'demo-factor', secret, qr: '' };
  }
  async verify(_f: string, code: string) {
    if (!(await verifyTotp(this.totpSecret(), code))) throw new Error('Code incorrect ou expiré.');
    localStorage.setItem(AUTH + '-enrolled', '1');
    sessionStorage.setItem(AUTH, JSON.stringify({ ...(await this.session()), aal: 'aal2' }));
  }
  async signOut() { sessionStorage.removeItem(AUTH); }

  // ---------------------------------------------------------------- tables
  async list(table: string, q?: Q) {
    if (table === 'bookings') return apply(this.bookings(), q);
    if (table === 'cleaning_tasks') {
      // Comme la base : une tâche de ménage par départ d'un séjour confirmé.
      const have = new Set(this.db.cleaning_tasks.map((c) => c.booking_id));
      const fresh = this.bookings().filter((b) => b.status === 'confirmed' && b.kind !== 'block' && !have.has(b.id))
        .map((b) => ({ id: crypto.randomUUID(), property_id: b.property_id, booking_id: b.id, due_date: b.check_out, status: 'todo', assignee: null, note: null, done_at: null }));
      if (fresh.length) { this.db.cleaning_tasks.push(...fresh); this.save(); }
    }
    if (table === 'audit_log') return apply(this.db.audit_log, { ...q, order: q?.order?.[0] === 'at' ? q.order : undefined });
    return apply(this.db[table] ?? [], q);
  }
  async insert(table: string, row: Row) {
    if (table === 'bookings') {
      const all = loadBookings();
      if (all.some((b) => b.property_id === row.property_id && ['pending', 'confirmed'].includes(b.status) && overlap(b, row))) throw new Error('Ces dates chevauchent une réservation existante.');
      const r = { id: crypto.randomUUID(), created_at: new Date().toISOString(), adults: 1, children: 0, idempotency_key: crypto.randomUUID(), ...row };
      localStorage.setItem(BK, JSON.stringify([...all, r]));
      this.audit('insert', 'bookings', r.id, row.property_id, { kind: row.kind, check_in: row.check_in, check_out: row.check_out });
      return r;
    }
    const r = { id: crypto.randomUUID(), created_at: new Date().toISOString(), ...row };
    (this.db[table] ??= []).push(r);
    this.audit('insert', table, r.id ?? null, row.property_id ?? null, row);
    return r;
  }
  async update(table: string, m: Row, patch: Row) {
    if (table === 'bookings') {
      localStorage.setItem(BK, JSON.stringify(loadBookings().map((b) => (match(b, m) ? { ...b, ...patch } : b))));
    } else {
      this.db[table] = (this.db[table] ?? []).map((r) => (match(r, m) ? { ...r, ...patch } : r));
    }
    this.audit('update', table, String(m.id ?? m.property_id ?? ''), (m.property_id as string) ?? null, patch);
  }
  async remove(table: string, m: Row) {
    if (table === 'bookings') localStorage.setItem(BK, JSON.stringify(loadBookings().filter((b) => !(match(b, m) && b.kind === 'block'))));
    else this.db[table] = (this.db[table] ?? []).filter((r) => !match(r, m));
    this.audit('delete', table, String(m.id ?? ''), (m.property_id as string) ?? null);
  }
  async rpc<T>(name: string): Promise<T> { throw new Error(`Démo : « ${name} » n’est pas disponible sans base.`); }
  async upload() { throw new Error('Démo : pas de stockage de fichiers sans base.'); }
  publicUrl() { return ''; }

  // ---------------------------------------------------------------- actions sensibles simulées
  async fn<T>(action: string, body: Row): Promise<T> {
    const b = body.booking_id ? this.bookings().find((x) => x.id === body.booking_id) : null;
    switch (action) {
      case 'decide_request':
        if (!b || b.kind !== 'request' || b.status !== 'pending') throw new Error('Cette demande a déjà été traitée.');
        await this.update('bookings', { id: b.id }, body.accept ? { status: 'confirmed' } : { status: 'cancelled', cancel_reason: 'Demande refusée' });
        this.audit(body.accept ? 'accept_request' : 'refuse_request', 'bookings', b.id, b.property_id);
        return { ok: true, mailed: false } as T;
      case 'cancel':
        if (!b || !['pending', 'confirmed'].includes(b.status)) throw new Error('Cette réservation n’est plus active.');
        if (Number(body.refund_eur) > 0) throw new Error('Démo : aucun paiement, donc aucun remboursement possible.');
        await this.update('bookings', { id: b.id }, { status: 'cancelled', cancelled_at: new Date().toISOString(), cancel_reason: body.reason });
        this.audit('cancel_booking', 'bookings', b.id, b.property_id, { reason: body.reason, refunded_eur: 0 });
        return { ok: true, refunded_eur: 0 } as T;
      case 'guest_link': {
        if (!b) throw new Error('Réservation introuvable.');
        const root = location.href.split('#')[0].replace(/[^/]*\/[^/]*$/, '');
        this.audit('view_guest_link', 'bookings', b.id, b.property_id);
        return { url: `${root}sejour/#t=${await derivedToken(SECRET, 'guest', b.idempotency_key)}` } as T;
      }
      case 'export_guest': {
        if (!b) throw new Error('Réservation introuvable.');
        const { idempotency_key: _a, status_key_hash: _b, guest_token_hash: _c, request_hash: _d, ...safe } = b;
        this.audit('export_guest_data', 'bookings', b.id, b.property_id);
        return { booking: safe, payments: [], messages: [], inspections: [], reviews: [] } as T;
      }
      case 'export_links': case 'regen_export': {
        const p = this.db.properties.find((x) => x.id === body.property_id)!;
        if (action === 'regen_export') { p.ical_export_version++; this.audit('regen_ical_export', 'properties', p.id, p.id); }
        const t = (await sha256Hex(`${p.id}:${p.ical_export_version}`)).slice(0, 22);
        return { links: { airbnb: `(démo) …/ical-export?p=${p.id}&c=airbnb&t=${t}`, booking: `(démo) …/ical-export?p=${p.id}&c=booking&t=${t}`, other: `(démo) …/ical-export?p=${p.id}&c=other&t=${t}` } } as T;
      }
      case 'set_backup_code':
        this.db.demo_backup = [{ property_id: body.property_id, code: body.code }];
        this.db.locks = this.db.locks.map((l) => (l.property_id === body.property_id ? { ...l, has_backup_code: !!body.code } : l));
        this.audit(body.code ? 'set_backup_code' : 'clear_backup_code', 'locks', body.property_id, body.property_id);
        return { ok: true } as T;
      case 'set_stay_code': {
        if (!b) throw new Error('Réservation introuvable.');
        this.db.demo_codes = [...(this.db.demo_codes ?? []).filter((x) => x.booking_id !== b.id), ...(body.code ? [{ booking_id: b.id, code: body.code }] : [])];
        this.audit(body.code ? 'lock_code' : 'clear_lock_code', 'bookings', b.id, b.property_id);
        return { ok: true } as T;
      }
      case 'smart_create':
        this.db.smart_actions.push({ id: crypto.randomUUID(), property_id: body.property_id, label: body.label, method: body.method, kind: body.kind ?? 'other', enabled: true, max_per_day: 30, position: 0 });
        this.audit('smart_create', 'smart_actions', null, body.property_id, { label: body.label });
        return { ok: true } as T;
      case 'create_user': {
        const id = crypto.randomUUID();
        if (this.db.profiles.some((p) => p.email === body.email)) throw new Error('Adresse déjà utilisée.');
        this.db.profiles.push({ id, display_name: body.display_name, email: body.email, phone: null, created_at: new Date().toISOString() });
        this.db.user_roles.push({ user_id: id, role: body.role, granted_at: new Date().toISOString() });
        for (const p of body.property_ids ?? []) {
          if (body.role === 'staff') this.db.property_staff.push({ property_id: p, user_id: id, duty: body.duty ?? 'cleaning' });
          if (body.role === 'owner') this.db.properties = this.db.properties.map((x) => (x.id === p ? { ...x, owner_id: id } : x));
        }
        this.audit('create_user', 'user_roles', id, null, { role: body.role, properties: body.property_ids });
        return { id, demo: true } as T;
      }
      case 'save_settings':
        if (body.settings.refund_half_days > body.settings.refund_full_days) throw new Error('Le remboursement partiel doit commencer après le remboursement total.');
        this.db.app_settings = [{ ...this.db.app_settings[0], ...body.settings }];
        this.audit('save_settings', 'app_settings', '1', null, body.settings);
        return { ok: true } as T;
      default:
        throw new Error('Démo : cette action a besoin du serveur (Supabase relié).');
    }
  }
}
