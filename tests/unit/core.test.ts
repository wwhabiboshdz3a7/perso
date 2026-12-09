// Tests du noyau partagé : prix, iCal (dont l'annulation sur deux synchronisations),
// signature Stripe, chiffrement, schémas stricts.
import { describe, expect, it } from 'vitest';
import { nightPrice, priceFrom, quote, type RatePeriod, type Rates } from '../../supabase/functions/_shared/core/pricing.ts';
import { parseIcal, reconcile, exportIcal, channelOf, type Imported } from '../../supabase/functions/_shared/core/ical.ts';
import { seal, unseal, signStripePayload, verifyStripeSignature, totp, verifyTotp, icalExportToken } from '../../supabase/functions/_shared/core/crypto.ts';
import { CreateBookingInput, SignupInput } from '../../supabase/functions/_shared/core/schemas.ts';

const rates: Rates = {
  property_id: 'villa', base_price: 300, weekend_price: 360, min_nights: 2, max_nights: 30, cleaning_fee: 120,
  tourist_tax_per_adult_night: 2.5, payment_mode: 'deposit', deposit_rate: 0.3, balance_days_before: 30,
};
const period = (p: Partial<RatePeriod>): RatePeriod => ({
  id: crypto.randomUUID(), property_id: 'villa', label: '', kind: 'season', start_date: '2027-07-01', end_date: '2027-09-01',
  price_night: null, weekend_price: null, adjust_pct: null, min_nights: null, created_at: '2026-12-01T00:00:00Z', ...p,
});

describe('prix', () => {
  it('applique le prix de base et le prix du week-end', () => {
    expect(nightPrice(rates, [], '2027-03-03')).toBe(300);   // mercredi
    expect(nightPrice(rates, [], '2027-03-05')).toBe(360);   // vendredi
  });
  it('une saison remplace le prix, un événement remplace la saison', () => {
    const ps = [period({ price_night: 450 }), period({ kind: 'event', start_date: '2027-07-14', end_date: '2027-07-15', price_night: 600 })];
    expect(nightPrice(rates, ps, '2027-07-07')).toBe(450);
    expect(nightPrice(rates, ps, '2027-07-14')).toBe(600);
  });
  it('cumule les ajustements en pourcentage (+10 % sur l’été, −15 % ponctuel)', () => {
    const ps = [period({ kind: 'adjustment', adjust_pct: 10 }), period({ kind: 'adjustment', adjust_pct: -15, start_date: '2027-07-07', end_date: '2027-07-08' })];
    expect(nightPrice(rates, ps, '2027-07-06')).toBe(330);
    expect(nightPrice(rates, ps, '2027-07-07')).toBe(280.5);
  });
  it('calcule total, taxe de séjour, ménage et acompte', () => {
    const r = quote(rates, [], { check_in: '2027-03-01', check_out: '2027-03-04', adults: 2, today: '2026-12-09' });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.quote.nights_total).toBe(900);
    expect(r.quote.tourist_tax).toBe(15);
    expect(r.quote.total).toBe(1035);
    expect(r.quote.due_now).toBe(310.5);
    expect(r.quote.balance).toBe(724.5);
    expect(r.quote.balance_due_date).toBe('2027-01-30');
  });
  it('paiement complet si l’arrivée est trop proche pour un solde', () => {
    const r = quote(rates, [], { check_in: '2026-12-20', check_out: '2026-12-23', adults: 1, today: '2026-12-09' });
    expect(r.ok && r.quote.due_now === r.quote.total).toBe(true);
  });
  it('refuse sous le minimum de nuits (celui de la saison prime)', () => {
    const r = quote(rates, [period({ price_night: 450, min_nights: 7 })], { check_in: '2027-07-03', check_out: '2027-07-08', adults: 2, today: '2026-12-09' });
    expect(r).toEqual({ ok: false, error: { code: 'min_nights', min: 7 } });
  });
  it('sans prix réglé : pas de devis, pas de « à partir de »', () => {
    const none = { ...rates, base_price: null, weekend_price: null };
    expect(quote(none, [], { check_in: '2027-03-01', check_out: '2027-03-04', adults: 2, today: '2026-12-09' })).toEqual({ ok: false, error: { code: 'no_price' } });
    expect(priceFrom(none, [], '2026-12-09')).toBeNull();
  });
});

const feed = (events: string) => `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Airbnb Inc//Hosting Calendar//EN\r\n${events}END:VCALENDAR\r\n`;
const ev = (uid: string, s: string, e: string, summary = 'Reserved') =>
  `BEGIN:VEVENT\r\nDTSTAMP:20261209T100000Z\r\nDTSTART;VALUE=DATE:${s}\r\nDTEND;VALUE=DATE:${e}\r\nSUMMARY:${summary}\r\nUID:${uid}\r\nEND:VEVENT\r\n`;

describe('iCal', () => {
  it('lit les journées entières, les heures UTC, les lignes repliées et les blocages Airbnb', () => {
    const text = feed(ev('a1@airbnb.com', '20261220', '20261227') + ev('a2@airbnb.com', '20270101', '20270103', 'Airbnb (Not available)') +
      'BEGIN:VEVENT\r\nDTSTART:20270210T230000Z\r\nDTEND:20270212T090000Z\r\nUID:long-uid-\r\n continued\r\nSUMMARY:CLOSED - Not available\r\nEND:VEVENT\r\n' +
      'BEGIN:VEVENT\r\nDTSTART;VALUE=DATE:20270301\r\nUID:c1\r\nSTATUS:CANCELLED\r\nEND:VEVENT\r\n');
    const evs = parseIcal(text);
    expect(evs).toHaveLength(3);
    expect(evs[0]).toMatchObject({ uid: 'a1@airbnb.com', start: '2026-12-20', end: '2026-12-27', blocked: false });
    expect(evs[1].blocked).toBe(true);
    expect(evs[2]).toMatchObject({ uid: 'long-uid-continued', start: '2027-02-11', end: '2027-02-12', blocked: true });
  });
  it('refuse ce qui n’est pas un calendrier', () => {
    expect(() => parseIcal('<html>login</html>')).toThrow();
  });
  it('annule un événement futur seulement après deux synchronisations consécutives sans lui', () => {
    const today = '2026-12-09';
    let b: Imported = { id: 'b1', ical_uid: 'a1', check_in: '2026-12-20', check_out: '2026-12-27', status: 'confirmed', ical_missing: 0, pending_start: null, pending_end: null, orig_start: null, orig_end: null };
    const first = reconcile([b], [], today);
    expect(first).toEqual([{ type: 'missing', id: 'b1', count: 1 }]);
    b = { ...b, ical_missing: 1 };
    // il réapparaît : rien n'est annulé, le compteur revient à zéro
    expect(reconcile([b], parseIcal(feed(ev('a1', '20261220', '20261227'))), today)).toEqual([{ type: 'seen', id: 'b1' }]);
    // absent une deuxième fois de suite : annulé
    expect(reconcile([b], [], today)).toEqual([{ type: 'cancel', id: 'b1', check_in: '2026-12-20', check_out: '2026-12-27' }]);
  });
  it('n’annule jamais un séjour passé qui sort du flux', () => {
    const b: Imported = { id: 'b1', ical_uid: 'a1', check_in: '2026-11-01', check_out: '2026-11-05', status: 'confirmed', ical_missing: 1, pending_start: null, pending_end: null, orig_start: null, orig_end: null };
    expect(reconcile([b], [], '2026-12-09')).toEqual([]);
  });
  it('modification de dates : union bloquée d’abord, nouvelles dates à la 2e synchronisation', () => {
    const today = '2026-12-09';
    const b: Imported = { id: 'b1', ical_uid: 'a1', check_in: '2026-12-20', check_out: '2026-12-27', status: 'confirmed', ical_missing: 0, pending_start: null, pending_end: null, orig_start: null, orig_end: null };
    const moved = parseIcal(feed(ev('a1', '20261222', '20261229')));
    const [a] = reconcile([b], moved, today);
    expect(a).toMatchObject({ type: 'change_pending', block_start: '2026-12-20', block_end: '2026-12-29' });
    const b2 = { ...b, check_in: '2026-12-20', check_out: '2026-12-29', pending_start: '2026-12-22', pending_end: '2026-12-29', orig_start: '2026-12-20', orig_end: '2026-12-27' };
    expect(reconcile([b2], moved, today)[0]).toMatchObject({ type: 'change_apply', start: '2026-12-22', end: '2026-12-29' });
  });
  it('reconnaît les canaux et exporte sans donnée personnelle', () => {
    expect(channelOf('https://www.airbnb.fr/calendar/ical/123.ics?s=abc')).toBe('airbnb');
    expect(channelOf('https://admin.booking.com/hotel/hoteladmin/ical.html?t=x')).toBe('booking');
    const out = exportIcal({ host: 'villa.test', name: 'Villa', ranges: [{ id: 'x1', start: '2026-12-20', end: '2026-12-27' }] });
    expect(out).toContain('DTSTART;VALUE=DATE:20261220');
    expect(out).toContain('SUMMARY:Indisponible');
  });
});

describe('cryptographie', () => {
  const secret = 'whsec_test_' + 'x'.repeat(24);
  it('accepte une signature Stripe valide et refuse une signature fausse, ancienne ou modifiée', async () => {
    const raw = JSON.stringify({ id: 'evt_1', type: 'checkout.session.completed', data: { object: { id: 'cs_1' } } });
    const now = Math.floor(Date.now() / 1000);
    expect(await verifyStripeSignature(raw, await signStripePayload(raw, secret, now), secret, now)).toMatchObject({ id: 'evt_1' });
    expect(await verifyStripeSignature(raw, await signStripePayload(raw, 'whsec_autre_secret_xxxxxxxxxxxx', now), secret, now)).toBeNull();
    expect(await verifyStripeSignature(raw, await signStripePayload(raw, secret, now - 301), secret, now)).toBeNull();
    expect(await verifyStripeSignature(raw.replace('cs_1', 'cs_2'), await signStripePayload(raw, secret, now), secret, now)).toBeNull();
    expect(await verifyStripeSignature(raw, null, secret, now)).toBeNull();
  });
  it('chiffre et déchiffre (AES-GCM), et refuse un autre contexte', async () => {
    const key = 'k'.repeat(40);
    const s = await seal('https://ha.local/api/webhook/abc', key, 'smart_action:1');
    expect(s.startsWith('v1.')).toBe(true);
    expect(await unseal(s, key, 'smart_action:1')).toBe('https://ha.local/api/webhook/abc');
    await expect(unseal(s, key, 'smart_action:2')).rejects.toThrow();
  });
  it('TOTP conforme à la RFC 6238 (vecteur de test SHA-1)', async () => {
    // Secret « 12345678901234567890 » en base32, instant 59 s -> 94287082 (8 chiffres) ; 6 chiffres : 287082
    expect(await totp('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', 59_000)).toBe('287082');
    expect(await verifyTotp('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', '287082', 59_000)).toBe(true);
    expect(await verifyTotp('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', '000000', 59_000)).toBe(false);
  });
  it('jetons d’export iCal : stables, différents par canal, changés à la régénération', async () => {
    const k = 'k'.repeat(40);
    const a = await icalExportToken(k, 'villa', 'airbnb', 1);
    expect(a).toBe(await icalExportToken(k, 'villa', 'airbnb', 1));
    expect(a).not.toBe(await icalExportToken(k, 'villa', 'booking', 1));
    expect(a).not.toBe(await icalExportToken(k, 'villa', 'airbnb', 2));
    expect(a).toHaveLength(22);
  });
});

describe('schémas stricts (le navigateur n’est jamais de confiance)', () => {
  const base = {
    property_id: 'villa', check_in: '2027-03-01', check_out: '2027-03-04', adults: 2, children: 0,
    guest_name: 'Jeanne Martin', guest_email: 'jeanne@example.org', guest_phone: '06 12 34 56 78',
    accept_terms: true, idempotency_key: 'k'.repeat(22),
  };
  it('accepte une réservation bien formée', () => {
    expect(CreateBookingInput.safeParse(base).success).toBe(true);
  });
  it('refuse un prix envoyé par le client', () => {
    expect(CreateBookingInput.safeParse({ ...base, total: 1 }).success).toBe(false);
    expect(CreateBookingInput.safeParse({ ...base, amount_total: 1 }).success).toBe(false);
  });
  it('refuse une réservation sans clé d’idempotence ou avec le champ piège rempli', () => {
    const { idempotency_key: _k, ...rest } = base;
    expect(CreateBookingInput.safeParse(rest).success).toBe(false);
    expect(CreateBookingInput.safeParse({ ...base, website: 'spam' }).success).toBe(false);
  });
  it('refuse toute tentative de choisir son rôle à l’inscription', () => {
    const ok = { email: 'a@b.fr', password: 'motdepasse123', name: 'Alice' };
    expect(SignupInput.safeParse(ok).success).toBe(true);
    expect(SignupInput.safeParse({ ...ok, role: 'admin' }).success).toBe(false);
    expect(SignupInput.safeParse({ ...ok, isAdmin: true }).success).toBe(false);
  });
});
