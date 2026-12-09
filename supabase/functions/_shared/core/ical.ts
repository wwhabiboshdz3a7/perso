// Calendriers iCal : lecture des flux Airbnb / Booking, rapprochement avec nos réservations, export.
// Airbnb et Booking ne donnent pas leur API à un propriétaire seul : la synchronisation standard
// se fait par iCal. Ce module est pur (aucun accès réseau ni base) et testé par Vitest.
import { addDays, parisNow, type ISODate } from './dates.ts';

export type IcalEvent = { uid: string; start: ISODate; end: ISODate; summary: string; blocked: boolean };

/** Lit un fichier iCal. Lève une erreur si ce n'est pas un VCALENDAR. */
export function parseIcal(text: string): IcalEvent[] {
  if (!/BEGIN:VCALENDAR/i.test(text)) throw new Error('Le lien ne renvoie pas un calendrier iCal.');
  const unfolded = text.replace(/\r\n/g, '\n').replace(/\n[ \t]/g, '');
  const out: IcalEvent[] = [];
  for (const block of unfolded.split(/BEGIN:VEVENT/i).slice(1)) {
    const body = block.split(/END:VEVENT/i)[0];
    const prop = (name: string) => {
      const m = body.match(new RegExp(`^${name}((?:;[^:\\n]*)?):(.*)$`, 'mi'));
      return m ? { params: m[1].toUpperCase(), value: m[2].trim() } : null;
    };
    if (/^STATUS:CANCELLED/mi.test(body)) continue;          // événement annulé dans le flux
    const ds = prop('DTSTART'), de = prop('DTEND'), dur = prop('DURATION');
    const start = ds ? toDate(ds.params, ds.value) : null;
    if (!start) continue;
    let end = de ? toDate(de.params, de.value) : null;
    if (!end && dur) { const m = dur.value.match(/^P(?:(\d+)W)?(?:(\d+)D)?/); if (m) end = addDays(start, Number(m[1] ?? 0) * 7 + Number(m[2] ?? 0)); }
    if (!end || end <= start) end = addDays(start, 1);         // événement d'un jour sans fin explicite
    const summary = unescape(prop('SUMMARY')?.value ?? '');
    const uid = (prop('UID')?.value ?? '').slice(0, 200) || `${start}/${end}`;
    out.push({ uid, start, end, summary, blocked: /not available|indisponible|closed|blocked|bloqu/i.test(summary) });
  }
  return out;
}

const unescape = (s: string) => s.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1');

/** Valeur de date iCal -> date calendrier. Les heures UTC sont ramenées à Paris. */
function toDate(params: string, v: string): ISODate | null {
  const m = v.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/);
  if (!m) return null;
  const date = `${m[1]}-${m[2]}-${m[3]}`;
  if (!m[4] || params.includes('VALUE=DATE')) return date;
  if (m[7] === 'Z') return parisNow(new Date(`${date}T${m[4]}:${m[5]}:${m[6]}Z`)).date;
  return date;                                                   // heure locale (TZID) ou flottante : la date suffit
}

// ---------------------------------------------------------------------------------------------
// Rapprochement d'un flux avec les réservations importées de ce même flux.
//  - nouvel événement -> création (source airbnb/booking) + notification ;
//  - événement futur absent du flux : 1re fois on le note, 2e synchronisation consécutive -> annulé
//    (évite les faux positifs d'un flux momentanément incomplet) ;
//  - dates modifiées : 1re fois on bloque l'union des anciennes et nouvelles dates (côté prudent),
//    2e fois consécutive -> nouvelles dates appliquées + notification.

export type Imported = {
  id: string;
  ical_uid: string;
  check_in: ISODate;
  check_out: ISODate;
  status: 'confirmed' | 'cancelled' | 'conflict';
  ical_missing: number;                // synchronisations consécutives sans l'événement
  pending_start: ISODate | null;       // changement de dates vu une fois
  pending_end: ISODate | null;
  orig_start: ISODate | null;          // dates d'avant le changement (pour revenir en arrière)
  orig_end: ISODate | null;
};

export type Action =
  | { type: 'create'; ev: IcalEvent }
  | { type: 'reactivate'; id: string; ev: IcalEvent }
  | { type: 'seen'; id: string }                                       // présent : remet le compteur à 0
  | { type: 'missing'; id: string; count: number }
  | { type: 'cancel'; id: string; check_in: ISODate; check_out: ISODate }
  | { type: 'change_pending'; id: string; start: ISODate; end: ISODate; block_start: ISODate; block_end: ISODate; orig_start: ISODate; orig_end: ISODate }
  | { type: 'change_apply'; id: string; start: ISODate; end: ISODate; from_start: ISODate; from_end: ISODate }
  | { type: 'change_revert'; id: string; start: ISODate; end: ISODate };

export function reconcile(existing: Imported[], events: IcalEvent[], today: ISODate): Action[] {
  const actions: Action[] = [];
  const byUid = new Map(existing.map((b) => [b.ical_uid, b]));
  const seen = new Set<string>();
  for (const ev of events) {
    if (ev.end <= today) continue;                                 // passé : sans intérêt
    seen.add(ev.uid);
    const b = byUid.get(ev.uid);
    if (!b) { actions.push({ type: 'create', ev }); continue; }
    if (b.status === 'cancelled') { actions.push({ type: 'reactivate', id: b.id, ev }); continue; }
    const baseStart = b.orig_start ?? b.check_in, baseEnd = b.orig_end ?? b.check_out;
    if (ev.start === baseStart && ev.end === baseEnd) {
      if (b.pending_start) actions.push({ type: 'change_revert', id: b.id, start: baseStart, end: baseEnd });
      else actions.push({ type: 'seen', id: b.id });
      continue;
    }
    if (b.pending_start === ev.start && b.pending_end === ev.end) {
      actions.push({ type: 'change_apply', id: b.id, start: ev.start, end: ev.end, from_start: baseStart, from_end: baseEnd });
    } else {
      actions.push({
        type: 'change_pending', id: b.id, start: ev.start, end: ev.end,
        block_start: ev.start < baseStart ? ev.start : baseStart, block_end: ev.end > baseEnd ? ev.end : baseEnd,
        orig_start: baseStart, orig_end: baseEnd,
      });
    }
  }
  for (const b of existing) {
    if (seen.has(b.ical_uid) || b.status === 'cancelled' || b.check_out <= today) continue;
    const count = b.ical_missing + 1;
    actions.push(count >= 2 ? { type: 'cancel', id: b.id, check_in: b.orig_start ?? b.check_in, check_out: b.orig_end ?? b.check_out } : { type: 'missing', id: b.id, count });
  }
  return actions;
}

/** Source d'un lien iCal d'après son adresse. */
export function channelOf(url: string): 'airbnb' | 'booking' | 'other' {
  if (/(^|\.)airbnb\.[a-z.]+\//i.test(url)) return 'airbnb';
  if (/(^|\.)booking\.com\//i.test(url)) return 'booking';
  return 'other';
}

// ---------------------------------------------------------------------------------------------
// Export : nos dates occupées, sans aucune donnée personnelle (ni nom, ni référence lisible).

export function exportIcal(o: { host: string; name: string; ranges: { id: string; start: ISODate; end: ISODate }[]; now?: Date }): string {
  const stamp = (o.now ?? new Date()).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const d = (s: string) => s.replaceAll('-', '');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', `PRODID:-//${o.host}//Disponibilites//FR`, 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    `X-WR-CALNAME:${o.name.replace(/[,;\\]/g, ' ')}`];
  for (const r of o.ranges) {
    lines.push('BEGIN:VEVENT', `UID:${r.id}@${o.host}`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${d(r.start)}`, `DTEND;VALUE=DATE:${d(r.end)}`,
      'SUMMARY:Indisponible', 'TRANSP:OPAQUE', 'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}

/** Fichier .ics d'un séjour, pour l'agenda du voyageur. */
export function stayIcs(o: { uid: string; title: string; start: ISODate; end: ISODate; location: string; url: string }): string {
  const d = (s: string) => s.replaceAll('-', '');
  const esc = (s: string) => s.replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//villas//sejour//FR', 'BEGIN:VEVENT', `UID:${o.uid}`, `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${d(o.start)}`, `DTEND;VALUE=DATE:${d(o.end)}`, `SUMMARY:${esc(o.title)}`, `LOCATION:${esc(o.location)}`,
    `URL:${o.url}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n') + '\r\n';
}

/** Lien « Ajouter à Google Agenda » pour un séjour. */
export function googleCalendarUrl(o: { title: string; start: ISODate; end: ISODate; location: string; details: string }): string {
  const p = new URLSearchParams({ action: 'TEMPLATE', text: o.title, dates: `${o.start.replaceAll('-', '')}/${o.end.replaceAll('-', '')}`, location: o.location, details: o.details });
  return `https://calendar.google.com/calendar/render?${p}`;
}
