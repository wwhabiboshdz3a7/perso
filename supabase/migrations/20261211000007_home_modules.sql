-- Maison connectée : code de porte par séjour (saisi dans la console, chiffré) et commandes rangées par type.

-- Code de la porte d'un séjour : saisi par le propriétaire dans la console (serrure Bold sans API),
-- chiffré ici, montré au voyageur seulement le jour J et dans le rayon choisi.
alter table public.bookings add column lock_code_enc text;
alter table public.bookings add column has_lock_code boolean generated always as (lock_code_enc is not null) stored;

-- Commandes rangées par type : la page du voyageur en fait une télécommande, un panneau climatisation…
alter table public.smart_actions add column kind text not null default 'other'
  check (kind in ('tv', 'climate', 'light', 'pool', 'gate', 'music', 'other'));
grant select (kind) on public.smart_actions to authenticated;
grant update (kind) on public.smart_actions to authenticated;

-- Guide : enceinte Bluetooth et télévision.
alter table public.property_guides add column bt_name text check (length(bt_name) <= 80);
alter table public.property_guides add column bt_pin text check (length(bt_pin) <= 20);
alter table public.property_guides add column tv_notes text check (length(tv_notes) <= 1500);

alter table public.access_events drop constraint if exists access_events_kind_check;
alter table public.access_events add constraint access_events_kind_check check (kind in ('near', 'reveal', 'webkey', 'smart', 'code'));
