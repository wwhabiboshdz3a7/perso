// Calcul du prix d'un séjour. Exécuté côté serveur (fonction Edge « quote » et « create-booking ») :
// le navigateur n'envoie jamais de montant, et un montant qu'il enverrait serait ignoré.
// En mode démonstration seulement (aucun serveur), le « serveur simulé » du navigateur l'utilise aussi.
//
// Règles, dans l'ordre, pour chaque nuit :
//  1. prix de base du bien (prix week-end pour les nuits du vendredi et du samedi, s'il est réglé) ;
//  2. période tarifaire « prix » qui couvre la nuit (événement prioritaire sur saison, puis la plus courte,
//     puis la plus récente) : remplace le prix de base ;
//  3. ajustements en % de toutes les périodes « ajustement » qui couvrent la nuit (cumulés) ;
//  4. arrondi au centime.
// Puis : ménage (forfait), taxe de séjour (par adulte et par nuit), acompte éventuel.
import { addDays, diffDays, nightsOf, weekday, type ISODate } from './dates.ts';

export type Rates = {
  property_id: string;
  base_price: number | null;          // null = prix non renseigné : réservation impossible, demande seulement
  weekend_price: number | null;
  min_nights: number;
  max_nights: number;
  cleaning_fee: number;
  tourist_tax_per_adult_night: number;
  payment_mode: 'full' | 'deposit';
  deposit_rate: number;               // 0..1
  balance_days_before: number;        // solde exigible X jours avant l'arrivée
};

export type RatePeriod = {
  id: string;
  property_id: string;
  label: string;
  kind: 'season' | 'event' | 'adjustment';
  start_date: ISODate;                // première nuit couverte
  end_date: ISODate;                  // exclue
  price_night: number | null;
  weekend_price: number | null;
  adjust_pct: number | null;          // ex. +10 ou -15
  min_nights: number | null;
  created_at: string;
};

export type NightPrice = { date: ISODate; price: number };
export type QuoteLine = { nights: number; unit: number; from: ISODate };

export type Quote = {
  property_id: string;
  check_in: ISODate;
  check_out: ISODate;
  nights: NightPrice[];
  lines: QuoteLine[];                 // nuits consécutives au même prix regroupées (affichage)
  nights_total: number;
  cleaning_fee: number;
  tourist_tax: number;
  total: number;
  due_now: number;
  balance: number;
  balance_due_date: ISODate | null;
  min_nights: number;
};

export type QuoteError =
  | { code: 'no_price' }
  | { code: 'min_nights'; min: number }
  | { code: 'max_nights'; max: number };

const cents = (v: number) => Math.round(v * 100) / 100;

function covering(periods: RatePeriod[], night: ISODate) {
  return periods.filter((p) => p.start_date <= night && night < p.end_date);
}

const kindRank = { event: 2, season: 1, adjustment: 0 } as const;

function pricePeriod(periods: RatePeriod[]): RatePeriod | undefined {
  return periods
    .filter((p) => p.kind !== 'adjustment' && p.price_night != null)
    .sort((a, b) =>
      kindRank[b.kind] - kindRank[a.kind] ||
      diffDays(a.start_date, a.end_date) - diffDays(b.start_date, b.end_date) ||
      b.created_at.localeCompare(a.created_at))[0];
}

/** Prix d'une nuit, ou null si aucun prix n'est réglé. */
export function nightPrice(rates: Rates, periods: RatePeriod[], night: ISODate): number | null {
  const cover = covering(periods, night);
  const weekend = [5, 6].includes(weekday(night));   // nuits du vendredi et du samedi
  const pp = pricePeriod(cover);
  let price: number | null;
  if (pp) price = weekend && pp.weekend_price != null ? pp.weekend_price : pp.price_night;
  else price = weekend && rates.weekend_price != null ? rates.weekend_price : rates.base_price;
  if (price == null) return null;
  for (const a of cover) if (a.adjust_pct != null) price *= 1 + a.adjust_pct / 100;
  return cents(Math.max(0, price));
}

/** Minimum de nuits applicable à une arrivée donnée. */
export function minNightsFor(rates: Rates, periods: RatePeriod[], checkIn: ISODate): number {
  const fromPeriods = covering(periods, checkIn).map((p) => p.min_nights).filter((n): n is number => n != null);
  return fromPeriods.length ? Math.max(...fromPeriods) : rates.min_nights;
}

export function quote(
  rates: Rates,
  periods: RatePeriod[],
  q: { check_in: ISODate; check_out: ISODate; adults: number; today: ISODate },
): { ok: true; quote: Quote } | { ok: false; error: QuoteError } {
  const own = periods.filter((p) => p.property_id === rates.property_id);
  const n = diffDays(q.check_in, q.check_out);
  const min = minNightsFor(rates, own, q.check_in);
  if (n < min) return { ok: false, error: { code: 'min_nights', min } };
  if (n > rates.max_nights) return { ok: false, error: { code: 'max_nights', max: rates.max_nights } };

  const nights: NightPrice[] = [];
  for (const d of nightsOf(q.check_in, q.check_out)) {
    const p = nightPrice(rates, own, d);
    if (p == null) return { ok: false, error: { code: 'no_price' } };
    nights.push({ date: d, price: p });
  }
  const lines: QuoteLine[] = [];
  for (const x of nights) {
    const last = lines[lines.length - 1];
    if (last && last.unit === x.price) last.nights++;
    else lines.push({ nights: 1, unit: x.price, from: x.date });
  }
  const nightsTotal = cents(nights.reduce((s, x) => s + x.price, 0));
  const tax = cents(rates.tourist_tax_per_adult_night * Math.max(1, q.adults) * n);
  const total = cents(nightsTotal + rates.cleaning_fee + tax);

  // Acompte : seulement si le solde peut encore être réglé avant la date limite.
  const balanceDate = addDays(q.check_in, -rates.balance_days_before);
  const deposit = rates.payment_mode === 'deposit' && rates.deposit_rate > 0 && rates.deposit_rate < 1 && balanceDate > q.today;
  const dueNow = deposit ? cents(total * rates.deposit_rate) : total;

  return {
    ok: true,
    quote: {
      property_id: rates.property_id, check_in: q.check_in, check_out: q.check_out,
      nights, lines, nights_total: nightsTotal, cleaning_fee: cents(rates.cleaning_fee), tourist_tax: tax,
      total, due_now: dueNow, balance: cents(total - dueNow), balance_due_date: deposit ? balanceDate : null, min_nights: min,
    },
  };
}

/** Prix « à partir de » : la nuit la moins chère des 365 prochains jours (null si aucun prix). */
export function priceFrom(rates: Rates, periods: RatePeriod[], today: ISODate): number | null {
  let best: number | null = null;
  for (let i = 0; i < 365; i++) {
    const p = nightPrice(rates, periods, addDays(today, i));
    if (p != null && (best == null || p < best)) best = p;
  }
  return best;
}

/** Montant en centimes, pour Stripe. */
export const toCents = (eur: number) => Math.round(eur * 100);
