// Création d'une réservation directe : validation stricte, limitation de débit, prix serveur,
// transaction idempotente en base, puis page de paiement Stripe (ou demande sans paiement).
import { HttpError, readJson, serve } from '../_shared/http.ts';
import { limit } from '../_shared/guard.ts';
import { bookingDeps } from '../_shared/booking-deps.ts';
import { caller } from '../_shared/auth.ts';
import { CreateBookingInput, firstIssue } from '../_shared/core/schemas.ts';
import { BookingError, createBooking } from '../_shared/core/booking.ts';

serve(async (req) => {
  await limit(req, 'booking', 10, 600);                       // 10 essais / 10 min / IP, puis blocage progressif
  const parsed = CreateBookingInput.safeParse(await readJson(req));
  if (!parsed.success) throw new HttpError(400, firstIssue(parsed.error));
  const who = await caller(req);                              // facultatif : rattache le séjour au compte voyageur
  try {
    return await createBooking(parsed.data, await bookingDeps(), who?.roles.includes('guest') ? who.id : null);
  } catch (e) {
    if (e instanceof BookingError) throw new HttpError(e.status, e.message);
    throw e;
  }
});
