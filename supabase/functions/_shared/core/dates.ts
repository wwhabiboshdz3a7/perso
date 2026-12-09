// Dates « calendrier » au format AAAA-MM-JJ, sans fuseau : une nuit = la date d'arrivée.
// Code pur, partagé par les fonctions Edge (Deno) et les deux sites (navigateur).

export type ISODate = string;

const RE = /^\d{4}-\d{2}-\d{2}$/;

export function isISODate(s: unknown): s is ISODate {
  if (typeof s !== 'string' || !RE.test(s)) return false;
  const d = new Date(s + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export function addDays(d: ISODate, n: number): ISODate {
  const x = new Date(d + 'T00:00:00Z');
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
}

export function diffDays(from: ISODate, to: ISODate): number {
  return Math.round((Date.parse(to + 'T00:00:00Z') - Date.parse(from + 'T00:00:00Z')) / 86_400_000);
}

/** Jour de la semaine, 0 = dimanche … 6 = samedi. */
export function weekday(d: ISODate): number {
  return new Date(d + 'T00:00:00Z').getUTCDay();
}

/** Nuits d'un séjour [arrivée, départ[ : une date par nuit. */
export function nightsOf(checkIn: ISODate, checkOut: ISODate): ISODate[] {
  const out: ISODate[] = [];
  for (let d = checkIn; d < checkOut; d = addDays(d, 1)) out.push(d);
  return out;
}

/** Date et heure à Paris : { date: 'AAAA-MM-JJ', time: 'HH:MM' }. */
export function parisNow(now: Date = new Date()): { date: ISODate; time: string; key: string } {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false,
    }).formatToParts(now).map((x) => [x.type, x.value]),
  );
  const hh = p.hour === '24' ? '00' : p.hour;
  const date = `${p.year}-${p.month}-${p.day}`;
  return { date, time: `${hh}:${p.minute}`, key: `${date} ${hh}:${p.minute}` };
}

/** Deux plages [a1,a2[ et [b1,b2[ se chevauchent-elles ? */
export function overlaps(a1: ISODate, a2: ISODate, b1: ISODate, b2: ISODate): boolean {
  return a1 < b2 && b1 < a2;
}
