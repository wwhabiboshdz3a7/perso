// Règles d'accès de l'espace voyageur : ce qui est visible, et quand. Code pur, testé.
// Tout est décidé côté serveur à partir de l'heure de Paris, du statut et des modules activés.
import type { ISODate } from './dates.ts';

export type Phase = 'before' | 'during' | 'after';

export type StayWindow = { check_in: ISODate; check_out: ISODate; checkin_time: string; checkout_time: string };

/** Avant l'heure d'arrivée, pendant le séjour, ou après l'heure de départ (clé « AAAA-MM-JJ HH:MM »). */
export function phaseOf(w: StayWindow, nowKey: string): Phase {
  if (nowKey < `${w.check_in} ${w.checkin_time}`) return 'before';
  if (nowKey > `${w.check_out} ${w.checkout_time}`) return 'after';
  return 'during';
}

/** Distance en mètres entre deux points (haversine). */
export function meters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6_371_000, rad = Math.PI / 180;
  const x = Math.sin((lat2 - lat1) * rad / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin((lng2 - lng1) * rad / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

/**
 * Le code (ou le lien d'ouverture) peut-il être dévoilé ?
 * - jamais hors du séjour confirmé ;
 * - si le contrôle de position est réglé : seulement après « Je suis arrivé » validé près du logement,
 *   puis il reste affiché jusqu'au départ.
 * Limite honnête : un téléphone peut mentir sur sa position. La vraie barrière reste la fenêtre de dates.
 */
export function canReveal(o: { status: string; phase: Phase; geofence: boolean; revealedAt: string | null }): 'yes' | 'need_near' | 'no' {
  if (o.status !== 'confirmed' || o.phase !== 'during') return 'no';
  if (o.geofence && !o.revealedAt) return 'need_near';
  return 'yes';
}

/** Position acceptée si elle est dans le rayon (plus la précision annoncée, plafonnée à 150 m). */
export function nearEnough(d: number, radius: number, accuracy: number): boolean {
  return d <= radius + Math.min(Math.max(accuracy, 0), 150);
}
