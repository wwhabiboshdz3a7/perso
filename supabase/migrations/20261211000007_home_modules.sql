-- Maison connectée : serrure Nuki pilotée par sa clé API (saisie dans la console, chiffrée), un code
-- de clavier neuf pour chaque séjour, et des commandes rangées par type (télé, climatisation…).

-- Serrure : nouveau fournisseur, jeton d'API chiffré (jamais relu par un navigateur).
alter table public.locks drop constraint if exists locks_provider_check;
alter table public.locks add constraint locks_provider_check check (provider in ('bold', 'nuki', 'keybox', 'none'));
alter table public.locks add column api_token_enc text;
alter table public.locks add column has_api_token boolean generated always as (api_token_enc is not null) stored;
alter table public.locks add column rotate_codes boolean not null default true;
grant select (rotate_codes, has_api_token) on public.locks to authenticated;
grant update (rotate_codes) on public.locks to authenticated;

-- Code du séjour : créé sur la serrure, limité aux dates, chiffré ici ; l'identifiant sert à le retirer.
alter table public.bookings add column lock_code_enc text;
alter table public.bookings add column lock_auth_id text;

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
