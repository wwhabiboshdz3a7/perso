// Logique serveur de réservation (doublures de la base et de Stripe) et chiffrement Web Push.
import { describe, expect, it } from 'vitest';
import { createBooking, BookingError, type BookingDeps, type TxResult } from '../../supabase/functions/_shared/core/booking.ts';
import { CreateBookingInput } from '../../supabase/functions/_shared/core/schemas.ts';
import { encryptPayload, vapidAuthorization } from '../../supabase/functions/_shared/core/webpush.ts';
import { b64url, fromB64url } from '../../supabase/functions/_shared/core/crypto.ts';

// Doublure de la base : mêmes garanties que create_booking_tx (clé unique, chevauchement refusé).
function fakeDb() {
  const rows: { id: string; ref: string; key: string; hash: string; ci: string; co: string; kind: 'payment' | 'request'; url?: string; session?: string }[] = [];
  let lock = Promise.resolve();
  const createTx = (p: Record<string, unknown>): Promise<TxResult> => {
    const run = async (): Promise<TxResult> => {
      await new Promise((r) => setTimeout(r, Math.random() * 3));
      const same = rows.find((r) => r.key === p.idempotency_key);
      if (same) return same.hash === p.request_hash
        ? { replay: true, id: same.id, ref: same.ref, status: 'pending', kind: same.kind, checkout_url: same.url ?? null }
        : { error: 'idempotency_mismatch' };
      if (rows.some((r) => r.ci < String(p.check_out) && String(p.check_in) < r.co)) return { error: 'dates_taken' };
      const row = { id: crypto.randomUUID(), ref: String(p.ref), key: String(p.idempotency_key), hash: String(p.request_hash), ci: String(p.check_in), co: String(p.check_out), kind: p.kind as 'payment' };
      rows.push(row);
      return { replay: false, id: row.id, ref: row.ref, status: 'pending', kind: row.kind };
    };
    const next = lock.then(run); lock = next.then(() => undefined, () => undefined); return next;
  };
  const attachCheckout = async (id: string, _k: string, session: string, url: string) => {
    const r = rows.find((x) => x.id === id)!;
    if (!r.session) { r.session = session; r.url = url; }
    return { stripe_session_id: r.session, checkout_url: r.url! };
  };
  return { rows, createTx, attachCheckout };
}

// Doublure de Stripe : une même Idempotency-Key renvoie la même session (comportement réel de Stripe).
function fakeStripe() {
  const byKey = new Map<string, { id: string; url: string }>();
  const amounts: number[] = [];
  return {
    amounts, byKey,
    checkout: async (o: { idempotencyKey: string; amountCents: number }) => {
      if (!byKey.has(o.idempotencyKey)) { const id = 'cs_test_' + byKey.size; byKey.set(o.idempotencyKey, { id, url: 'https://checkout.stripe.com/c/' + id }); amounts.push(o.amountCents); }
      return byKey.get(o.idempotencyKey)!;
    },
  };
}

function deps(db = fakeDb(), stripe = fakeStripe()): BookingDeps & { db: typeof db; stripe: typeof stripe } {
  return {
    db, stripe, secret: 's'.repeat(40), siteUrl: 'https://villa.test', today: '2026-12-09', termsVersion: '2026-12', stripeEnabled: true,
    load: async (id) => id === 'villa' ? {
      property: { id: 'villa', published: true, capacity: 8, name_fr: 'La villa', name_en: 'The villa' },
      rates: { property_id: 'villa', base_price: 300, weekend_price: null, min_nights: 2, max_nights: 30, cleaning_fee: 100, tourist_tax_per_adult_night: 2, payment_mode: 'full', deposit_rate: 0.3, balance_days_before: 30 },
      periods: [],
    } : null,
    createTx: db.createTx, attachCheckout: db.attachCheckout, stripeCheckout: stripe.checkout,
  };
}

const input = (over: Record<string, unknown> = {}) => CreateBookingInput.parse({
  property_id: 'villa', check_in: '2027-03-01', check_out: '2027-03-04', adults: 2, children: 0,
  guest_name: 'Jeanne Martin', guest_email: 'jeanne@example.org', guest_phone: '0612345678', accept_terms: true,
  idempotency_key: 'formulaire-0000000000000001', ...over,
});

describe('réservation côté serveur', () => {
  it('le prix vient du serveur : 3 nuits × 300 + ménage 100 + taxe 2 × 2 × 3', async () => {
    const d = deps();
    const r = await createBooking(input(), d);
    expect(r.mode).toBe('redirect');
    expect(d.stripe.amounts).toEqual([101200]);
  });
  it('50 clics simultanés sur « Payer » : 1 réservation, 1 session Stripe, 1 débit possible', async () => {
    const d = deps();
    const results = await Promise.all(Array.from({ length: 50 }, () => createBooking(input(), d)));
    expect(d.db.rows).toHaveLength(1);
    expect(d.stripe.byKey.size).toBe(1);
    expect(new Set(results.map((r) => (r as { url: string }).url)).size).toBe(1);
  });
  it('dates déjà prises : 409', async () => {
    const d = deps();
    await createBooking(input(), d);
    await expect(createBooking(input({ idempotency_key: 'formulaire-0000000000000002', check_in: '2027-03-02', check_out: '2027-03-05' }), d))
      .rejects.toMatchObject({ status: 409, code: 'dates_taken' });
  });
  it('minimum de nuits, capacité, date passée, logement inconnu', async () => {
    const d = deps();
    await expect(createBooking(input({ check_out: '2027-03-02' }), d)).rejects.toBeInstanceOf(BookingError);
    await expect(createBooking(input({ adults: 9 }), d)).rejects.toMatchObject({ code: 'capacity' });
    await expect(createBooking(input({ check_in: '2026-12-01', check_out: '2026-12-05' }), d)).rejects.toMatchObject({ code: 'past' });
    await expect(createBooking(input({ property_id: 'chateau' }), d)).rejects.toMatchObject({ code: 'unknown_property' });
  });
  it('sans Stripe configuré : demande de réservation, sans paiement', async () => {
    const d = { ...deps(), stripeEnabled: false };
    const r = await createBooking(input(), d);
    expect(r.mode).toBe('request');
  });
});

describe('Web Push (RFC 8291)', () => {
  it('le navigateur destinataire sait déchiffrer le message', async () => {
    const ua = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']) as CryptoKeyPair;
    const uaPub = new Uint8Array(await crypto.subtle.exportKey('raw', ua.publicKey));
    const auth = crypto.getRandomValues(new Uint8Array(16));
    const body = await encryptPayload({ endpoint: 'https://push.example/x', p256dh: b64url(uaPub), auth: b64url(auth) }, '{"title":"Nouvelle réservation"}');
    // Déchiffrement côté « navigateur », selon la RFC
    const salt = body.slice(0, 16), idlen = body[20], asPub = body.slice(21, 21 + idlen), ct = body.slice(21 + idlen);
    const h = async (k: Uint8Array, d: Uint8Array) => new Uint8Array(await crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', k as BufferSource, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), d as BufferSource));
    const cat = (...a: Uint8Array[]) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
    const te = new TextEncoder();
    const asKey = await crypto.subtle.importKey('raw', asPub as BufferSource, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
    const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: asKey }, ua.privateKey, 256));
    const ikm = await h(await h(auth, ecdh), cat(te.encode('WebPush: info\0'), uaPub, asPub, new Uint8Array([1])));
    const prk = await h(salt, ikm);
    const cek = (await h(prk, cat(te.encode('Content-Encoding: aes128gcm\0'), new Uint8Array([1])))).slice(0, 16);
    const nonce = (await h(prk, cat(te.encode('Content-Encoding: nonce\0'), new Uint8Array([1])))).slice(0, 12);
    const pt = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: nonce }, await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['decrypt']), ct));
    expect(new TextDecoder().decode(pt.slice(0, -1))).toBe('{"title":"Nouvelle réservation"}');
    expect(pt[pt.length - 1]).toBe(2);
  });
  it('jeton VAPID signé ES256, vérifiable avec la clé publique', async () => {
    const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']) as CryptoKeyPair;
    const pub = b64url(new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey)));
    const auth = await vapidAuthorization('https://web.push.apple.com/abc', { publicKey: pub, privateJwk: await crypto.subtle.exportKey('jwk', kp.privateKey), subject: 'mailto:contact@example.org' });
    const jwt = auth.match(/t=([^,]+)/)![1];
    const [h, c, s] = jwt.split('.');
    expect(JSON.parse(new TextDecoder().decode(fromB64url(c))).aud).toBe('https://web.push.apple.com');
    expect(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, kp.publicKey, fromB64url(s) as BufferSource, new TextEncoder().encode(`${h}.${c}`))).toBe(true);
  });
});
