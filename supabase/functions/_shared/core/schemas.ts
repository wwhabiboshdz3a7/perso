// Schémas d'entrée (zod), stricts : tout champ non prévu fait échouer la requête.
// Un navigateur qui enverrait « role », « isAdmin », « total » ou « price » est donc refusé.
import { z } from 'zod';
import { diffDays, isISODate } from './dates.ts';

const isoDate = z.string().refine(isISODate, 'Date invalide (AAAA-MM-JJ).');
const propertyId = z.string().regex(/^[a-z0-9-]{2,40}$/, 'Logement inconnu.');
const email = z.string().trim().toLowerCase().max(160).email('Adresse e-mail invalide.');
const name = z.string().trim().min(2, 'Nom trop court.').max(120);
const phone = z.string().trim().max(40).refine((s) => s.replace(/\D/g, '').length >= 8, 'Numéro de téléphone incomplet.');

/** Clé d'idempotence : obligatoire, générée une fois par formulaire côté navigateur. */
export const idempotencyKey = z.string().regex(/^[A-Za-z0-9_-]{22,64}$/, 'Clé d’idempotence absente ou invalide.');

const stay = {
  property_id: propertyId,
  check_in: isoDate,
  check_out: isoDate,
  adults: z.number().int().min(1).max(20),
  children: z.number().int().min(0).max(20).default(0),
};
const stayOk = (v: { check_in: string; check_out: string }) => v.check_out > v.check_in && diffDays(v.check_in, v.check_out) <= 90;

export const QuoteInput = z.strictObject(stay).refine(stayOk, { message: 'Dates invalides.', path: ['check_out'] });

export const CreateBookingInput = z.strictObject({
  ...stay,
  guest_name: name,
  guest_email: email,
  guest_phone: phone,
  message: z.string().trim().max(1500).default(''),
  accept_terms: z.literal(true, { error: 'Acceptez les conditions de location.' }),
  lang: z.enum(['fr', 'en']).default('fr'),
  idempotency_key: idempotencyKey,
  website: z.string().max(0, 'Demande refusée.').default(''),       // champ piège : vide pour un humain
}).refine(stayOk, { message: 'Dates invalides.', path: ['check_out'] });

export const BookingStatusInput = z.strictObject({
  ref: z.string().regex(/^[A-Z0-9]{8}$/),
  key: z.string().regex(/^[A-Za-z0-9_-]{22}$/),
  action: z.enum(['status', 'pay_balance', 'checkout']).default('status'),
});

/** Inscription : liste blanche stricte. Aucun rôle ne peut être choisi par l'utilisateur. */
export const SignupInput = z.strictObject({
  email,
  password: z.string().min(12, '12 caractères minimum.').max(72)
    .refine((p) => /[a-zA-Z]/.test(p) && /\d/.test(p), 'Lettres et chiffres obligatoires.'),
  name,
  website: z.string().max(0).default(''),
});

export const GuestInput = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('get'), token: z.string().regex(/^[A-Za-z0-9_-]{22}$/) }),
  z.strictObject({
    action: z.literal('form'), token: z.string().regex(/^[A-Za-z0-9_-]{22}$/),
    arrival_time: z.string().regex(/^\d{2}:\d{2}$/), adults: z.number().int().min(1).max(20), children: z.number().int().min(0).max(20),
    plate: z.string().trim().max(20).default(''), phone, note: z.string().trim().max(1000).default(''),
  }),
  z.strictObject({
    action: z.literal('near'), token: z.string().regex(/^[A-Za-z0-9_-]{22}$/),
    lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180), accuracy: z.number().min(0).max(5000),
  }),
  z.strictObject({ action: z.literal('smart'), token: z.string().regex(/^[A-Za-z0-9_-]{22}$/), id: z.string().uuid() }),
  z.strictObject({ action: z.literal('message'), token: z.string().regex(/^[A-Za-z0-9_-]{22}$/), text: z.string().trim().min(2).max(1500) }),
  z.strictObject({
    action: z.literal('inspection'), token: z.string().regex(/^[A-Za-z0-9_-]{22}$/), phase: z.enum(['arrival', 'departure']),
    rooms: z.array(z.strictObject({ room: z.string().max(60), state: z.enum(['ok', 'wear', 'damage']), comment: z.string().max(800).default(''), photos: z.array(z.string().max(200)).max(10).default([]) })).max(30),
    signer: name, signature: z.string().max(300_000).regex(/^data:image\/png;base64,[A-Za-z0-9+/=]+$/),
  }),
  z.strictObject({
    action: z.literal('photo'), token: z.string().regex(/^[A-Za-z0-9_-]{22}$/), phase: z.enum(['arrival', 'departure']),
    image: z.string().max(2_000_000).regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/),
  }),
  z.strictObject({ action: z.literal('review'), token: z.string().regex(/^[A-Za-z0-9_-]{22}$/), rating: z.number().int().min(1).max(5), text: z.string().trim().max(2000).default('') }),
]);

export type QuoteInputT = z.infer<typeof QuoteInput>;
export type CreateBookingInputT = z.infer<typeof CreateBookingInput>;

/** Premier message d'erreur lisible d'une validation zod. */
export function firstIssue(e: z.ZodError): string {
  return e.issues[0]?.message ?? 'Demande invalide.';
}
