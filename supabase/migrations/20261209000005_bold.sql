-- Serrure Bold (clé API Bold Pro) : un lien d'ouverture (« webkey ») par séjour, chiffré en base,
-- créé 48 h avant l'arrivée, retiré si la réservation est annulée ou si les dates changent.
alter table public.bookings
  add column bold_share_id text,
  add column webkey_enc    text,
  add column webkey_for    text,                     -- « arrivée|départ » couverts par le lien
  add column webkey_error  text check (length(webkey_error) <= 300);
