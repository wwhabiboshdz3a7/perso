-- =====================================================================================
-- Plateforme de gestion de villas : schéma.
-- Principe : le navigateur n'est jamais de confiance. Toutes les tables ont la RLS active ;
-- les écritures sensibles (réservation, paiement, annulation, rôles) passent par des fonctions
-- SECURITY DEFINER appelées uniquement par les fonctions Edge (rôle service_role).
-- =====================================================================================

create extension if not exists btree_gist;
create extension if not exists pgcrypto;

-- Schéma privé des fonctions d'aide (non exposé par l'API REST de Supabase).
create schema if not exists app;
revoke all on schema app from public;
grant usage on schema app to anon, authenticated, service_role;

create type public.app_role as enum ('guest', 'owner', 'staff', 'admin');

-- ------------------------------------------------------------------ comptes et rôles
create table public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  display_name  text not null default '' check (length(display_name) <= 120),
  phone         text check (length(phone) <= 40),
  created_at    timestamptz not null default now()
);

-- Rôles : aucune politique d'écriture. Seuls le seed et app.grant_role (admin + MFA) écrivent.
create table public.user_roles (
  user_id     uuid not null references auth.users(id) on delete cascade,
  role        public.app_role not null,
  granted_by  uuid references auth.users(id) on delete set null,
  granted_at  timestamptz not null default now(),
  primary key (user_id, role)
);

-- ------------------------------------------------------------------ logements
create table public.properties (
  id                   text primary key check (id ~ '^[a-z0-9-]{2,40}$'),
  owner_id             uuid references auth.users(id) on delete set null,
  published            boolean not null default false,
  position             int not null default 0,
  name_fr              text not null check (length(name_fr) between 1 and 80),
  name_en              text not null default '' check (length(name_en) <= 80),
  line_fr              text not null default '' check (length(line_fr) <= 200),   -- une phrase, l'univers
  line_en              text not null default '' check (length(line_en) <= 200),
  description_fr       text not null default '' check (length(description_fr) <= 4000),
  description_en       text not null default '' check (length(description_en) <= 4000),
  capacity             int check (capacity between 1 and 40),        -- null = non renseigné, non affiché
  bedrooms             int check (bedrooms between 0 and 30),
  bathrooms            int check (bathrooms between 0 and 30),
  surface_m2           int check (surface_m2 between 5 and 5000),
  amenities_fr         text[] not null default '{}',
  amenities_en         text[] not null default '{}',
  district             text not null default '' check (length(district) <= 120),  -- public : le quartier
  address              text check (length(address) <= 300),                        -- privé : après réservation
  lat                  double precision check (lat between -90 and 90),
  lng                  double precision check (lng between -180 and 180),
  geofence_m           int check (geofence_m is null or geofence_m between 50 and 2000),
  checkin_time         text not null default '16:00' check (checkin_time ~ '^\d{2}:\d{2}$'),
  checkout_time        text not null default '11:00' check (checkout_time ~ '^\d{2}:\d{2}$'),
  color                text not null default '#F3F0EA' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  ical_export_version  int not null default 1,
  registration_number  text check (length(registration_number) <= 60),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

create table public.property_staff (
  property_id  text not null references public.properties(id) on delete cascade,
  user_id      uuid not null references auth.users(id) on delete cascade,
  duty         text not null default 'all' check (duty in ('cleaning', 'maintenance', 'all')),
  primary key (property_id, user_id)
);

-- ------------------------------------------------------------------ prix
create table public.rates (
  property_id                  text primary key references public.properties(id) on delete cascade,
  base_price                   numeric(10,2) check (base_price is null or base_price >= 0),
  weekend_price                numeric(10,2) check (weekend_price is null or weekend_price >= 0),
  min_nights                   int not null default 1 check (min_nights between 1 and 60),
  max_nights                   int not null default 30 check (max_nights between 1 and 90),
  cleaning_fee                 numeric(10,2) not null default 0 check (cleaning_fee >= 0),
  tourist_tax_per_adult_night  numeric(6,2) not null default 0 check (tourist_tax_per_adult_night >= 0),
  payment_mode                 text not null default 'full' check (payment_mode in ('full', 'deposit')),
  deposit_rate                 numeric(4,3) not null default 0.3 check (deposit_rate > 0 and deposit_rate < 1),
  balance_days_before          int not null default 30 check (balance_days_before between 1 and 120),
  updated_at                   timestamptz not null default now()
);

create table public.rate_periods (
  id             uuid primary key default gen_random_uuid(),
  property_id    text not null references public.properties(id) on delete cascade,
  label          text not null default '' check (length(label) <= 80),
  kind           text not null check (kind in ('season', 'event', 'adjustment')),
  start_date     date not null,
  end_date       date not null,
  price_night    numeric(10,2) check (price_night is null or price_night >= 0),
  weekend_price  numeric(10,2) check (weekend_price is null or weekend_price >= 0),
  adjust_pct     numeric(5,2) check (adjust_pct is null or adjust_pct between -90 and 300),
  min_nights     int check (min_nights is null or min_nights between 1 and 60),
  created_at     timestamptz not null default now(),
  check (end_date > start_date),
  check ((kind = 'adjustment') = (adjust_pct is not null)),
  check (kind = 'adjustment' or price_night is not null or min_nights is not null)
);
create index rate_periods_prop on public.rate_periods (property_id, start_date);

-- ------------------------------------------------------------------ réservations
create table public.bookings (
  id                     uuid primary key default gen_random_uuid(),
  ref                    text not null unique check (ref ~ '^[A-Z0-9]{8}$'),
  property_id            text not null references public.properties(id),
  guest_id               uuid references auth.users(id) on delete set null,
  check_in               date not null,
  check_out              date not null,
  adults                 int not null default 1 check (adults between 1 and 40),
  children               int not null default 0 check (children between 0 and 40),
  source                 text not null default 'direct' check (source in ('direct', 'airbnb', 'booking', 'other', 'manual')),
  kind                   text not null default 'payment' check (kind in ('payment', 'request', 'block', 'import')),
  status                 text not null default 'pending' check (status in ('pending', 'confirmed', 'cancelled', 'expired', 'conflict')),
  hold_expires_at        timestamptz,                    -- dates retenues pendant le paiement (35 min)
  guest_name             text check (length(guest_name) <= 120),
  guest_email            text check (length(guest_email) <= 160),
  guest_phone            text check (length(guest_phone) <= 40),
  message                text check (length(message) <= 1500),
  lang                   text not null default 'fr' check (lang in ('fr', 'en')),
  note                   text check (length(note) <= 500),          -- note du propriétaire (blocage)
  -- montants : écrits uniquement par le serveur, à partir de son propre calcul
  quote                  jsonb,
  amount_total           numeric(10,2),
  amount_due_now         numeric(10,2),
  amount_paid            numeric(10,2) not null default 0,
  amount_refunded        numeric(10,2) not null default 0,
  balance_due_date       date,
  balance_paid_at        timestamptz,
  terms_version          text,
  -- anti-rejeu et accès
  idempotency_key        text unique,
  request_hash           text,
  status_key_hash        text,                           -- page de retour du paiement
  guest_token_hash       text unique,                    -- espace voyageur (jeton 128 bits, haché)
  guest_token_enc        text,                           -- jeton chiffré, pour renvoyer le lien
  access_revealed_at     timestamptz,
  arrival_form           jsonb,
  -- synchronisation iCal
  ical_feed_id           uuid,
  ical_uid               text,
  ical_missing           int not null default 0,
  pending_start          date,
  pending_end            date,
  orig_start             date,
  orig_end               date,
  cancelled_at           timestamptz,
  cancel_reason          text check (length(cancel_reason) <= 300),
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  constraint dates_order check (check_out > check_in),
  constraint ical_unique unique (ical_feed_id, ical_uid),
  -- Double réservation impossible : deux séjours actifs ne peuvent pas partager une nuit.
  constraint no_overlap exclude using gist (
    property_id with =,
    daterange(check_in, check_out, '[)') with &&
  ) where (status in ('pending', 'confirmed'))
);
create index bookings_prop_dates on public.bookings (property_id, check_in);
create index bookings_guest on public.bookings (guest_id);

create table public.payments (
  id                 uuid primary key default gen_random_uuid(),
  booking_id         uuid not null references public.bookings(id) on delete cascade,
  kind               text not null check (kind in ('initial', 'balance')),
  stripe_session_id  text unique,
  checkout_url       text,
  payment_intent     text,
  amount             numeric(10,2) not null check (amount > 0),
  currency           text not null default 'eur',
  status             text not null default 'open' check (status in ('open', 'paid', 'expired', 'failed', 'refunded', 'partially_refunded')),
  refunded_amount    numeric(10,2) not null default 0,
  created_at         timestamptz not null default now(),
  paid_at            timestamptz
);
create unique index payments_one_open on public.payments (booking_id, kind) where status in ('open', 'paid');

-- Webhooks Stripe déjà reçus : un événement n'est traité qu'une fois.
create table public.payment_events (
  id            text primary key,
  type          text not null,
  booking_id    uuid,
  received_at   timestamptz not null default now()
);

-- ------------------------------------------------------------------ exploitation
create table public.cleaning_tasks (
  id           uuid primary key default gen_random_uuid(),
  property_id  text not null references public.properties(id) on delete cascade,
  booking_id   uuid unique references public.bookings(id) on delete cascade,
  due_date     date not null,
  status       text not null default 'todo' check (status in ('todo', 'done')),
  assignee     uuid references auth.users(id) on delete set null,
  note         text check (length(note) <= 500),
  done_at      timestamptz
);

create table public.maintenance_tickets (
  id           uuid primary key default gen_random_uuid(),
  property_id  text not null references public.properties(id) on delete cascade,
  title        text not null check (length(title) between 2 and 120),
  detail       text check (length(detail) <= 2000),
  priority     text not null default 'normal' check (priority in ('low', 'normal', 'urgent')),
  status       text not null default 'open' check (status in ('open', 'in_progress', 'done')),
  assignee     uuid references auth.users(id) on delete set null,
  created_by   uuid references auth.users(id) on delete set null default auth.uid(),
  created_at   timestamptz not null default now(),
  closed_at    timestamptz
);

create table public.channel_feeds (
  id             uuid primary key default gen_random_uuid(),
  property_id    text not null references public.properties(id) on delete cascade,
  channel        text not null check (channel in ('airbnb', 'booking', 'other')),
  url            text not null check (url ~ '^https://' and length(url) <= 1000),
  active         boolean not null default true,
  last_sync_at   timestamptz,
  last_status    text check (last_status in ('ok', 'error')),
  last_error     text,
  last_count     int,
  created_at     timestamptz not null default now(),
  unique (property_id, channel)
);
alter table public.bookings add constraint bookings_feed_fk foreign key (ical_feed_id) references public.channel_feeds(id) on delete set null;

-- Connexion API par un channel manager (Beds24, Smoobu) : prête, désactivée par défaut.
create table public.channel_connections (
  provider     text primary key check (provider in ('beds24', 'smoobu')),
  enabled      boolean not null default false,
  api_key_enc  text,
  mapping      jsonb not null default '{}',
  updated_at   timestamptz not null default now()
);

-- ------------------------------------------------------------------ espace voyageur
create table public.guest_modules (
  property_id  text not null references public.properties(id) on delete cascade,
  module       text not null check (module in ('before_arrival', 'access', 'guide', 'call', 'smart', 'inspection', 'review')),
  enabled      boolean not null default false,
  settings     jsonb not null default '{}',
  primary key (property_id, module)
);

create table public.property_guides (
  property_id    text primary key references public.properties(id) on delete cascade,
  wifi_name      text check (length(wifi_name) <= 80),
  wifi_password  text check (length(wifi_password) <= 120),
  equipment      text check (length(equipment) <= 3000),
  pool           text check (length(pool) <= 3000),
  trash          text check (length(trash) <= 1500),
  addresses      text check (length(addresses) <= 3000),
  departure      text check (length(departure) <= 2000),
  rules          text check (length(rules) <= 3000),
  owner_phone    text check (length(owner_phone) <= 40),
  whatsapp       boolean not null default false,
  updated_at     timestamptz not null default now()
);

create table public.locks (
  property_id      text primary key references public.properties(id) on delete cascade,
  provider         text not null default 'none' check (provider in ('bold', 'keybox', 'none')),
  device_id        text,
  label            text check (length(label) <= 120),
  backup_code_enc  text,                 -- code de secours, chiffré (TOKEN_ENC_KEY)
  updated_at       timestamptz not null default now()
);

create table public.access_events (
  id           uuid primary key default gen_random_uuid(),
  property_id  text not null references public.properties(id) on delete cascade,
  booking_id   uuid references public.bookings(id) on delete set null,
  kind         text not null check (kind in ('near', 'reveal', 'webkey', 'smart')),
  result       text not null check (result in ('ok', 'refused', 'error')),
  detail       text check (length(detail) <= 300),
  created_at   timestamptz not null default now()
);

create table public.smart_actions (
  id           uuid primary key default gen_random_uuid(),
  property_id  text not null references public.properties(id) on delete cascade,
  label        text not null check (length(label) between 2 and 60),
  method       text not null default 'POST' check (method in ('GET', 'POST')),
  url_enc      text not null,            -- adresse du webhook, chiffrée
  token_enc    text,                     -- jeton éventuel, chiffré
  enabled      boolean not null default true,
  max_per_day  int not null default 30 check (max_per_day between 1 and 500),
  position     int not null default 0
);

create table public.inspections (
  id              uuid primary key default gen_random_uuid(),
  booking_id      uuid not null references public.bookings(id) on delete cascade,
  phase           text not null check (phase in ('arrival', 'departure')),
  rooms           jsonb not null default '[]',
  signer          text,
  signature_path  text,
  signed_at       timestamptz,
  unique (booking_id, phase)
);

create table public.guest_messages (
  id          uuid primary key default gen_random_uuid(),
  booking_id  uuid not null references public.bookings(id) on delete cascade,
  text        text not null check (length(text) between 2 and 1500),
  created_at  timestamptz not null default now(),
  read_at     timestamptz
);

-- ------------------------------------------------------------------ vitrine
create table public.property_photos (
  id           uuid primary key default gen_random_uuid(),
  property_id  text not null references public.properties(id) on delete cascade,
  path         text not null unique check (path ~ '^[a-z0-9-]+/[A-Za-z0-9_.-]+$'),
  alt_fr       text not null default '' check (length(alt_fr) <= 200),
  alt_en       text not null default '' check (length(alt_en) <= 200),
  position     int not null default 0,
  is_cover     boolean not null default false,
  width        int, height int,
  created_at   timestamptz not null default now()
);
create unique index property_photos_cover on public.property_photos (property_id) where is_cover;

-- Avis : seulement des avis réels. Un avis « site » est lié à un séjour terminé ;
-- un avis saisi par le propriétaire indique sa source (Airbnb, Booking, Google…).
create table public.reviews (
  id           uuid primary key default gen_random_uuid(),
  property_id  text not null references public.properties(id) on delete cascade,
  booking_id   uuid unique references public.bookings(id) on delete set null,
  source       text not null check (source in ('site', 'airbnb', 'booking', 'google', 'other')),
  author_name  text not null check (length(author_name) between 1 and 60),
  rating       int not null check (rating between 1 and 5),
  text         text not null default '' check (length(text) <= 2000),
  stay_month   date not null,
  published    boolean not null default false,
  created_at   timestamptz not null default now(),
  check (source <> 'site' or booking_id is not null)
);

-- ------------------------------------------------------------------ alertes
create table public.push_subscriptions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  endpoint    text not null unique check (endpoint ~ '^https://' and length(endpoint) <= 1000),
  p256dh      text not null check (length(p256dh) <= 200),
  auth        text not null check (length(auth) <= 100),
  user_agent  text check (length(user_agent) <= 300),
  created_at  timestamptz not null default now()
);

create table public.notifications (
  id             uuid primary key default gen_random_uuid(),
  property_id    text references public.properties(id) on delete cascade,
  booking_id     uuid references public.bookings(id) on delete cascade,
  kind           text not null,
  title          text not null,
  body           text not null default '',
  url            text,
  created_at     timestamptz not null default now(),
  read_at        timestamptz,
  push_sent_at   timestamptz,
  email_sent_at  timestamptz
);
create index notifications_recent on public.notifications (created_at desc);

-- ------------------------------------------------------------------ sécurité
create table public.rate_limits (
  key            text primary key,
  window_start   timestamptz not null default now(),
  hits           int not null default 0,
  level          int not null default 0,         -- blocage progressif : 0, 1, 2, 3…
  blocked_until  timestamptz
);

create table public.auth_failures (
  user_id        uuid primary key,
  failures       int not null default 0,
  level          int not null default 0,
  blocked_until  timestamptz,
  last_at        timestamptz not null default now()
);

-- Journal d'audit : ajout seulement (aucune modification ni suppression, même par un admin).
create table public.audit_log (
  id           bigint generated always as identity primary key,
  at           timestamptz not null default now(),
  actor        uuid,
  action       text not null,
  entity       text not null,
  entity_id    text,
  property_id  text,
  before       jsonb,
  after        jsonb
);
create index audit_recent on public.audit_log (at desc);

create table public.app_settings (
  id                    int primary key default 1 check (id = 1),
  site_url              text,
  functions_url         text,
  cron_secret           text not null default encode(gen_random_bytes(32), 'hex'),
  terms_version         text not null default '2026-12',
  cancellation_fr       text not null default '',
  cancellation_en       text not null default '',
  refund_full_days      int not null default 30 check (refund_full_days between 0 and 365),
  refund_half_days      int not null default 14 check (refund_half_days between 0 and 365),
  photo_retention_days  int not null default 60 check (photo_retention_days between 7 and 730),
  guest_data_months     int not null default 36 check (guest_data_months between 12 and 120),
  notify_email          text,
  mail_from             text
);
insert into public.app_settings (id) values (1);
