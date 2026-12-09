-- =====================================================================================
-- Tests d'attaque. Chaque bloc simule un attaquant et vérifie que la base le refuse.
-- Exécutés en CI sur un Postgres neuf (stubs.sql + migrations + ce fichier).
-- Une attaque qui réussit lève une exception : le script s'arrête et la CI échoue.
-- =====================================================================================
\set ON_ERROR_STOP on
set client_min_messages = notice;

create schema t;
create function t.ok(cond boolean, msg text) returns void language plpgsql as $$
begin if cond is not true then raise exception 'ÉCHEC : %', msg; end if; raise notice 'ok : %', msg; end $$;
-- Se faire passer pour un utilisateur (jeton JWT simulé) : sub = identifiant, aal = niveau MFA.
create function t.as_user(uid uuid, aal text default 'aal2') returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'aal', aal, 'role', 'authenticated')::text, false);
  execute 'set role authenticated';
end $$;
create function t.as_anon() returns void language plpgsql as $$
begin perform set_config('request.jwt.claims', '{"role":"anon"}', false); execute 'set role anon'; end $$;
grant usage on schema t to anon, authenticated, service_role, supabase_auth_admin;
grant execute on all functions in schema t to anon, authenticated, service_role, supabase_auth_admin;

-- ------------------------------------------------------------------ jeu de données
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin@test.invalid', '{"name":"Admin"}'),
  ('00000000-0000-0000-0000-0000000000b1', 'proprio1@test.invalid', '{"name":"Proprio 1"}'),
  ('00000000-0000-0000-0000-0000000000b2', 'proprio2@test.invalid', '{"name":"Proprio 2"}'),
  ('00000000-0000-0000-0000-0000000000c1', 'menage@test.invalid', '{"name":"Ménage"}'),
  ('00000000-0000-0000-0000-0000000000d1', 'voyageur1@test.invalid', '{"name":"Voyageur 1"}'),
  ('00000000-0000-0000-0000-0000000000d2', 'voyageur2@test.invalid', '{"name":"Voyageur 2"}');
-- Le seed est le seul chemin (avec un admin) pour donner un rôle.
insert into user_roles (user_id, role) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin'),
  ('00000000-0000-0000-0000-0000000000b1', 'owner'), ('00000000-0000-0000-0000-0000000000b2', 'owner'),
  ('00000000-0000-0000-0000-0000000000c1', 'staff');
insert into properties (id, owner_id, published, name_fr) values
  ('villa', '00000000-0000-0000-0000-0000000000b1', true, 'La villa'),
  ('appartement', '00000000-0000-0000-0000-0000000000b2', true, 'L’appartement')
on conflict (id) do update set owner_id = excluded.owner_id, published = true;
insert into property_staff values ('villa', '00000000-0000-0000-0000-0000000000c1', 'cleaning');
insert into rates (property_id, base_price) values ('villa', 300), ('appartement', 120)
on conflict (property_id) do update set base_price = excluded.base_price;
insert into bookings (ref, property_id, guest_id, check_in, check_out, status, kind, guest_name, guest_email, amount_total, amount_paid) values
  ('AAAAAAA1', 'villa', '00000000-0000-0000-0000-0000000000d1', '2027-03-01', '2027-03-05', 'confirmed', 'payment', 'Voyageur Un', 'v1@test.invalid', 1200, 1200),
  ('AAAAAAA2', 'appartement', '00000000-0000-0000-0000-0000000000d2', '2027-03-01', '2027-03-05', 'confirmed', 'payment', 'Voyageur Deux', 'v2@test.invalid', 480, 480);

-- ================================================================== 1. s'auto-promouvoir admin
-- 1a. Inscription avec des métadonnées de rôle : ignorées, le compte est « guest ».
insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data) values
  ('00000000-0000-0000-0000-0000000000e1', 'pirate@test.invalid', '{"name":"Pirate","role":"admin","isAdmin":true}', '{}');
select t.ok((select array_agg(role::text) from user_roles where user_id = '00000000-0000-0000-0000-0000000000e1') = array['guest'],
  'inscription avec role=admin : seul le rôle guest est créé');

-- 1b. Écriture directe dans user_roles : refusée.
select t.as_user('00000000-0000-0000-0000-0000000000e1');
do $$ begin
  insert into user_roles (user_id, role) values ('00000000-0000-0000-0000-0000000000e1', 'admin');
  raise exception 'ÉCHEC : un guest a pu écrire dans user_roles';
exception when insufficient_privilege then raise notice 'ok : insert user_roles refusé (RLS)'; end $$;
select t.ok((select count(*) from user_roles where role = 'admin' and user_id = '00000000-0000-0000-0000-0000000000e1') = 0, 'update user_roles : aucune ligne visible à modifier');
-- 1c. Appel de grant_role par un guest, par un propriétaire, par un admin sans MFA, par un admin sur lui-même.
do $$ begin perform grant_role('00000000-0000-0000-0000-0000000000e1', 'admin'); raise exception 'ÉCHEC : grant_role par un guest';
exception when insufficient_privilege then raise notice 'ok : grant_role refusé à un guest'; end $$;
reset role;
select t.as_user('00000000-0000-0000-0000-0000000000b1');
do $$ begin perform grant_role('00000000-0000-0000-0000-0000000000e1', 'admin'); raise exception 'ÉCHEC : grant_role par un propriétaire';
exception when insufficient_privilege then raise notice 'ok : grant_role refusé à un propriétaire'; end $$;
reset role;
select t.as_user('00000000-0000-0000-0000-0000000000a1', 'aal1');
do $$ begin perform grant_role('00000000-0000-0000-0000-0000000000e1', 'staff'); raise exception 'ÉCHEC : grant_role par un admin sans MFA';
exception when insufficient_privilege then raise notice 'ok : grant_role refusé à un admin sans MFA'; end $$;
reset role;
select t.as_user('00000000-0000-0000-0000-0000000000a1');
do $$ begin perform grant_role('00000000-0000-0000-0000-0000000000a1', 'owner'); raise exception 'ÉCHEC : un admin s’est donné un rôle';
exception when insufficient_privilege then raise notice 'ok : un admin ne peut pas se donner de rôle'; end $$;
select grant_role('00000000-0000-0000-0000-0000000000e1', 'staff');   -- chemin légitime : admin + MFA
reset role;
select t.ok(exists (select 1 from user_roles where user_id = '00000000-0000-0000-0000-0000000000e1' and role = 'staff'), 'un admin en MFA peut attribuer un rôle');
select t.ok(exists (select 1 from audit_log where action = 'grant_role' and actor = '00000000-0000-0000-0000-0000000000a1'), 'attribution de rôle tracée dans l’audit');
delete from user_roles where user_id = '00000000-0000-0000-0000-0000000000e1' and role = 'staff';

-- ================================================================== 2. back-office sans rôle ou sans MFA
select t.as_user('00000000-0000-0000-0000-0000000000d1');
select t.ok((select count(*) from bookings) = 0, 'guest : aucune réservation lisible en direct');
select t.ok((select count(*) from payments) = 0 and (select count(*) from audit_log) = 0 and (select count(*) from rates) = 0,
  'guest : paiements, audit et prix illisibles');
reset role;
select t.as_user('00000000-0000-0000-0000-0000000000b1', 'aal1');
select t.ok((select count(*) from bookings) = 0, 'propriétaire sans MFA (aal1) : aucune réservation lisible');
reset role;
select t.as_user('00000000-0000-0000-0000-0000000000b1');
select t.ok((select array_agg(ref) from bookings) = array['AAAAAAA1'], 'propriétaire en MFA : seulement les réservations de SON logement');
reset role;
select t.as_anon();
do $$ begin perform count(*) from bookings; raise exception 'ÉCHEC : anon lit bookings';
exception when insufficient_privilege then raise notice 'ok : anon ne lit pas bookings'; end $$;
select t.ok((select count(*) from public_unavailable('villa', '2027-01-01', '2027-12-31')) = 1, 'anon : disponibilités (dates seules) lisibles');
reset role;

-- ================================================================== 3. lire la réservation d'un autre
select t.as_user('00000000-0000-0000-0000-0000000000d2');
select t.ok((select array_agg(ref) from my_bookings()) = array['AAAAAAA2'], 'guest : my_bookings ne renvoie que SES séjours');
select t.ok((select count(*) from bookings where ref = 'AAAAAAA1') = 0, 'guest : la réservation d’un autre est invisible');
reset role;
select t.as_user('00000000-0000-0000-0000-0000000000c1');
select t.ok((select count(*) from staff_schedule('2027-01-01', '2027-12-31')) = 1, 'personnel : planning de son logement seulement');
select t.ok((select count(*) from payments) = 0 and (select count(*) from bookings) = 0, 'personnel : ni montants ni coordonnées');
reset role;

-- ================================================================== 4. modifier un prix
select t.as_user('00000000-0000-0000-0000-0000000000d1');
update rates set base_price = 1 where property_id = 'villa';
reset role;
select t.ok((select base_price from rates where property_id = 'villa') = 300, 'guest : le prix de base ne change pas');
select t.as_user('00000000-0000-0000-0000-0000000000b2');
update rates set base_price = 1 where property_id = 'villa';
reset role;
select t.ok((select base_price from rates where property_id = 'villa') = 300, 'propriétaire d’un autre logement : le prix ne change pas');
select t.as_user('00000000-0000-0000-0000-0000000000d1');
do $$ begin update bookings set amount_total = 1, amount_paid = 99999 where ref = 'AAAAAAA1'; raise exception 'ÉCHEC : montant modifié';
exception when insufficient_privilege then raise notice 'ok : montants d’une réservation non modifiables'; end $$;
do $$ begin perform create_booking_tx('{}'::jsonb); raise exception 'ÉCHEC : create_booking_tx appelé par le navigateur';
exception when insufficient_privilege then raise notice 'ok : create_booking_tx réservé au serveur'; end $$;
do $$ begin perform settle_payment('cs_x', 'pi_x', 1); raise exception 'ÉCHEC : settle_payment appelé par le navigateur';
exception when insufficient_privilege then raise notice 'ok : settle_payment réservé au serveur'; end $$;
reset role;
select t.as_user('00000000-0000-0000-0000-0000000000b1');
do $$ begin update bookings set amount_total = 1 where ref = 'AAAAAAA1'; raise exception 'ÉCHEC : propriétaire modifie un montant';
exception when insufficient_privilege then raise notice 'ok : même le propriétaire ne modifie pas un montant en direct'; end $$;
do $$ begin update properties set owner_id = '00000000-0000-0000-0000-0000000000b1' where id = 'appartement'; raise exception 'ÉCHEC : propriétaire s’approprie un logement';
exception when insufficient_privilege then raise notice 'ok : un propriétaire ne peut pas changer de propriétaire'; end $$;
update rates set base_price = 320 where property_id = 'villa';      -- chemin légitime
reset role;
select t.ok((select base_price from rates where property_id = 'villa') = 320, 'propriétaire en MFA : modifie le prix de SON logement');
select t.ok(exists (select 1 from audit_log where entity = 'rates' and actor = '00000000-0000-0000-0000-0000000000b1'
  and (before ->> 'base_price')::numeric = 300 and (after ->> 'base_price')::numeric = 320), 'modification de prix tracée (avant / après, auteur)');

-- ================================================================== 5. réserver des dates déjà prises
do $$ begin
  insert into bookings (ref, property_id, check_in, check_out, status) values ('BBBBBBB1', 'villa', '2027-03-04', '2027-03-08', 'confirmed');
  raise exception 'ÉCHEC : chevauchement accepté';
exception when exclusion_violation then raise notice 'ok : chevauchement refusé par la contrainte no_overlap'; end $$;
set role service_role;
select t.ok((create_booking_tx(jsonb_build_object('ref', 'CCCCCCC1', 'property_id', 'villa', 'check_in', '2027-03-03', 'check_out', '2027-03-06',
  'adults', 2, 'children', 0, 'kind', 'payment', 'idempotency_key', 'cle-chevauchement-000000001', 'request_hash', 'h'))) ->> 'error' = 'dates_taken',
  'create_booking_tx : dates prises -> refus');
select t.ok((create_booking_tx(jsonb_build_object('ref', 'CCCCCCC2', 'property_id', 'villa', 'check_in', '2027-03-05', 'check_out', '2027-03-07',
  'adults', 2, 'children', 0, 'kind', 'payment', 'idempotency_key', 'cle-bord-a-bord-0000000001', 'request_hash', 'h'))) ->> 'error' is null,
  'arrivée le jour du départ précédent : accepté');
-- Même clé, autre contenu : refus.
select t.ok((create_booking_tx(jsonb_build_object('ref', 'CCCCCCC3', 'property_id', 'villa', 'check_in', '2027-04-05', 'check_out', '2027-04-07',
  'adults', 2, 'children', 0, 'kind', 'payment', 'idempotency_key', 'cle-bord-a-bord-0000000001', 'request_hash', 'autre'))) ->> 'error' = 'idempotency_mismatch',
  'même clé d’idempotence, autre demande : refus');
-- Une retenue de paiement expirée libère les dates.
update bookings set hold_expires_at = now() - interval '1 minute' where ref = 'CCCCCCC2';
select t.ok((create_booking_tx(jsonb_build_object('ref', 'CCCCCCC4', 'property_id', 'villa', 'check_in', '2027-03-05', 'check_out', '2027-03-07',
  'adults', 2, 'children', 0, 'kind', 'payment', 'idempotency_key', 'cle-apres-expiration-00001', 'request_hash', 'h'))) ->> 'error' is null,
  'retenue de 35 min expirée : dates de nouveau réservables');
reset role;
select t.ok((select status from bookings where ref = 'CCCCCCC2') = 'expired', 'l’ancienne retenue est passée en « expired »');

-- ================================================================== 6. paiement : un seul débit, une seule confirmation
set role service_role;
select attach_checkout((select id from bookings where ref = 'CCCCCCC4'), 'initial', 'cs_test_1', 'https://checkout.stripe.com/x', 600);
select t.ok((attach_checkout((select id from bookings where ref = 'CCCCCCC4'), 'initial', 'cs_test_2', 'https://checkout.stripe.com/y', 600)) ->> 'stripe_session_id' = 'cs_test_1',
  'deuxième demande de paiement : la même session Stripe est renvoyée');
select t.ok(claim_event('evt_1', 'checkout.session.completed') and not claim_event('evt_1', 'checkout.session.completed'), 'webhook rejoué : traité une seule fois');
select t.ok(settle_payment('cs_test_1', 'pi_1', 60000) = 'confirmed', 'premier règlement : confirmé');
select t.ok(settle_payment('cs_test_1', 'pi_1', 60000) = 'already', 'règlement rejoué : sans effet');
reset role;
select t.ok((select amount_paid from bookings where ref = 'CCCCCCC4') = 600, 'montant encaissé compté une seule fois');
select t.ok((select status from bookings where ref = 'CCCCCCC4') = 'confirmed', 'réservation confirmée');
set role service_role;
select create_booking_tx(jsonb_build_object('ref', 'CCCCCCC5', 'property_id', 'villa', 'check_in', '2027-05-01', 'check_out', '2027-05-04',
  'adults', 2, 'children', 0, 'kind', 'payment', 'idempotency_key', 'cle-sous-paiement-00000001', 'request_hash', 'h'));
select attach_checkout((select id from bookings where ref = 'CCCCCCC5'), 'initial', 'cs_test_5', 'https://checkout.stripe.com/z', 900);
select t.ok(settle_payment('cs_test_5', 'pi_5', 100) = 'underpaid', 'montant insuffisant : non confirmé');
reset role;

-- ================================================================== 7. limitation de débit progressive
set role service_role;
select t.ok(bool_and((rate_hit('login:x', 5, 60) ->> 'allowed')::boolean), '5 essais autorisés') from generate_series(1, 5);
select t.ok(not (rate_hit('login:x', 5, 60) ->> 'allowed')::boolean, '6e essai bloqué');
select t.ok((rate_hit('login:x', 5, 60) ->> 'retry_after')::int > 0, 'blocage avec délai d’attente');
reset role;
update rate_limits set blocked_until = now() - interval '1 second', window_start = now() - interval '2 minutes' where key = 'login:x';
set role service_role;
select rate_hit('login:x', 5, 60) from generate_series(1, 6);
reset role;
select t.ok((select level from rate_limits where key = 'login:x') = 2, 'récidive : niveau de blocage supérieur (5 min)');
-- Échecs de mot de passe : blocage du compte après 5 échecs.
set role supabase_auth_admin;
select hook_password_verification(jsonb_build_object('user_id', '00000000-0000-0000-0000-0000000000b1', 'valid', false)) from generate_series(1, 5);
select t.ok((hook_password_verification(jsonb_build_object('user_id', '00000000-0000-0000-0000-0000000000b1', 'valid', true))) ->> 'decision' = 'reject',
  'compte bloqué après 5 échecs, même avec le bon mot de passe');
reset role;

-- ================================================================== 8. journal d'audit inaltérable
do $$ begin delete from audit_log; raise exception 'ÉCHEC : audit effacé';
exception when insufficient_privilege then raise notice 'ok : audit_log non effaçable'; end $$;
do $$ begin update audit_log set action = 'x'; raise exception 'ÉCHEC : audit modifié';
exception when insufficient_privilege then raise notice 'ok : audit_log non modifiable'; end $$;
select t.as_user('00000000-0000-0000-0000-0000000000b1');
select t.ok((select count(*) from audit_log where property_id = 'appartement') = 0, 'propriétaire : pas d’audit des logements des autres');
reset role;

-- ================================================================== 9. RLS active partout
select t.ok((select count(*) from pg_tables where schemaname = 'public' and not rowsecurity) = 0, 'RLS active sur toutes les tables');
select t.ok(not has_function_privilege('anon', 'public.create_booking_tx(jsonb)', 'execute')
  and not has_function_privilege('authenticated', 'public.settle_payment(text, text, bigint)', 'execute'),
  'fonctions d’écriture serveur non exécutables par anon / authenticated');


-- ================================================================== 10. secrets jamais lisibles depuis une session
select t.as_user('00000000-0000-0000-0000-0000000000a1');
select t.ok((select count(*) from app_settings) = 1, 'admin : lit les réglages');
do $$ begin perform cron_secret from app_settings; raise exception 'ÉCHEC : cron_secret lisible';
exception when insufficient_privilege then raise notice 'ok : cron_secret illisible, même pour l’admin'; end $$;
do $$ begin perform url_enc from smart_actions; raise exception 'ÉCHEC : url_enc lisible';
exception when insufficient_privilege then raise notice 'ok : adresses des webhooks illisibles'; end $$;
select t.ok((select count(*) from (select has_backup_code from locks) x) >= 1, 'admin : sait si un code de secours existe');
do $$ begin perform backup_code_enc from locks; raise exception 'ÉCHEC : code de secours chiffré lisible';
exception when insufficient_privilege then raise notice 'ok : code de secours chiffré illisible'; end $$;
reset role;

\echo '--- Tous les tests d’attaque sont passés ---'
