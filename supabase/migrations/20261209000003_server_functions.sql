-- =====================================================================================
-- Fonctions serveur. Celles qui écrivent des réservations ou des paiements ne sont exécutables
-- que par service_role (les fonctions Edge) : jamais par le navigateur.
-- =====================================================================================

-- ------------------------------------------------------------------ limitation de débit
-- Au plus p_max appels par fenêtre de p_window secondes pour une clé (action + IP ou compte hachés).
-- Au-delà : blocage progressif (1 min, 5 min, 1 h, 24 h) qui redescend après 24 h de calme.
create or replace function public.rate_hit(p_key text, p_max int, p_window int)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare r rate_limits; steps int[] := array[60, 300, 3600, 86400];
begin
  insert into rate_limits (key) values (p_key) on conflict (key) do nothing;
  select * into r from rate_limits where key = p_key for update;
  if r.blocked_until is not null and r.blocked_until > now() then
    return jsonb_build_object('allowed', false, 'retry_after', ceil(extract(epoch from r.blocked_until - now())));
  end if;
  if r.window_start < now() - make_interval(secs => p_window) then
    r.hits := 0; r.window_start := now();
    if r.blocked_until is not null and r.blocked_until < now() - interval '24 hours' then r.level := 0; end if;
  end if;
  r.hits := r.hits + 1;
  if r.hits > p_max then
    r.level := least(r.level + 1, array_length(steps, 1));
    r.blocked_until := now() + make_interval(secs => steps[r.level]);
    update rate_limits set hits = r.hits, window_start = r.window_start, level = r.level, blocked_until = r.blocked_until where key = p_key;
    return jsonb_build_object('allowed', false, 'retry_after', steps[r.level]);
  end if;
  update rate_limits set hits = r.hits, window_start = r.window_start, level = r.level where key = p_key;
  return jsonb_build_object('allowed', true);
end $$;

-- ------------------------------------------------------------------ connexion : blocage progressif
-- Hook « Password verification attempt » de Supabase Auth : après 5 échecs, le compte est bloqué
-- 1 min, puis 5 min, 1 h, 24 h. Un succès remet le compteur à zéro.
create or replace function public.hook_password_verification(event jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := (event ->> 'user_id')::uuid; ok boolean := (event ->> 'valid')::boolean; f auth_failures;
  steps int[] := array[60, 300, 3600, 86400];
begin
  select * into f from auth_failures where user_id = uid for update;
  if f.blocked_until is not null and f.blocked_until > now() then
    return jsonb_build_object('decision', 'reject', 'message', 'Trop de tentatives. Réessayez plus tard.', 'should_logout_user', false);
  end if;
  if ok then
    delete from auth_failures where user_id = uid;
    return jsonb_build_object('decision', 'continue');
  end if;
  insert into auth_failures (user_id, failures, last_at) values (uid, 1, now())
  on conflict (user_id) do update set failures = auth_failures.failures + 1, last_at = now()
  returning * into f;
  if f.failures >= 5 then
    update auth_failures set level = least(level + 1, 4), failures = 0,
      blocked_until = now() + make_interval(secs => steps[least(level + 1, 4)]) where user_id = uid;
    insert into audit_log (actor, action, entity, entity_id) values (uid, 'login_locked', 'auth', uid::text);
  end if;
  return jsonb_build_object('decision', 'reject', 'message', 'Identifiant ou mot de passe incorrect.', 'should_logout_user', false);
end $$;

-- ------------------------------------------------------------------ réservation
-- Crée une réservation dans une transaction, de façon idempotente :
--  - même clé d'idempotence et même contenu : renvoie la réservation déjà créée (aucun doublon) ;
--  - même clé, contenu différent : refus (409) ;
--  - les retenues de paiement expirées du logement sont libérées avant l'insertion ;
--  - la contrainte no_overlap refuse toute nuit déjà prise (exclusion_violation -> 'dates_taken').
create or replace function public.create_booking_tx(p jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare b bookings; pay payments;
begin
  perform pg_advisory_xact_lock(hashtextextended('idem:' || (p ->> 'idempotency_key'), 0));
  select * into b from bookings where idempotency_key = p ->> 'idempotency_key';
  if found then
    if b.request_hash is distinct from p ->> 'request_hash' then
      return jsonb_build_object('error', 'idempotency_mismatch');
    end if;
    select * into pay from payments where booking_id = b.id and kind = 'initial' and status in ('open', 'paid') limit 1;
    return jsonb_build_object('replay', true, 'id', b.id, 'ref', b.ref, 'status', b.status, 'kind', b.kind,
      'checkout_url', pay.checkout_url, 'stripe_session_id', pay.stripe_session_id);
  end if;

  update bookings set status = 'expired'
   where property_id = p ->> 'property_id' and status = 'pending' and kind = 'payment' and hold_expires_at < now();

  begin
    insert into bookings (ref, property_id, guest_id, check_in, check_out, adults, children, source, kind, status, hold_expires_at,
      guest_name, guest_email, guest_phone, message, lang, quote, amount_total, amount_due_now, balance_due_date, terms_version,
      idempotency_key, request_hash, status_key_hash, guest_token_hash, guest_token_enc)
    values (p ->> 'ref', p ->> 'property_id', nullif(p ->> 'guest_id', '')::uuid, (p ->> 'check_in')::date, (p ->> 'check_out')::date,
      (p ->> 'adults')::int, (p ->> 'children')::int, 'direct', p ->> 'kind', 'pending',
      case when p ->> 'kind' = 'payment' then now() + interval '35 minutes' end,
      p ->> 'guest_name', p ->> 'guest_email', p ->> 'guest_phone', nullif(p ->> 'message', ''), coalesce(p ->> 'lang', 'fr'),
      p -> 'quote', (p ->> 'amount_total')::numeric, (p ->> 'amount_due_now')::numeric, nullif(p ->> 'balance_due_date', '')::date,
      p ->> 'terms_version', p ->> 'idempotency_key', p ->> 'request_hash', p ->> 'status_key_hash', p ->> 'guest_token_hash', p ->> 'guest_token_enc')
    returning * into b;
  exception when exclusion_violation then
    return jsonb_build_object('error', 'dates_taken');
  end;
  insert into notifications (property_id, booking_id, kind, title, body)
  values (b.property_id, b.id, case when b.kind = 'request' then 'request' else 'checkout_started' end,
    case when b.kind = 'request' then 'Nouvelle demande de réservation' else 'Paiement en cours' end,
    to_char(b.check_in, 'DD/MM') || ' → ' || to_char(b.check_out, 'DD/MM') || ' · ' || coalesce(b.guest_name, ''));
  return jsonb_build_object('replay', false, 'id', b.id, 'ref', b.ref, 'status', b.status, 'kind', b.kind);
end $$;

-- Associe la page de paiement Stripe à la réservation (une seule session ouverte par réservation).
create or replace function public.attach_checkout(p_booking uuid, p_kind text, p_session text, p_url text, p_amount numeric)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare pay payments;
begin
  select * into pay from payments where booking_id = p_booking and kind = p_kind and status in ('open', 'paid') for update;
  if found then return jsonb_build_object('stripe_session_id', pay.stripe_session_id, 'checkout_url', pay.checkout_url, 'existing', true); end if;
  insert into payments (booking_id, kind, stripe_session_id, checkout_url, amount) values (p_booking, p_kind, p_session, p_url, p_amount);
  return jsonb_build_object('stripe_session_id', p_session, 'checkout_url', p_url, 'existing', false);
end $$;

-- Événement Stripe : true s'il est nouveau, false s'il a déjà été reçu.
create or replace function public.claim_event(p_id text, p_type text)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into payment_events (id, type) values (p_id, p_type);
  return true;
exception when unique_violation then
  return false;
end $$;

-- Applique un paiement relu chez Stripe. Idempotent : seul le premier passage confirme.
-- Renvoie 'confirmed', 'already', 'underpaid', 'conflict' ou 'unknown'.
create or replace function public.settle_payment(p_session text, p_intent text, p_amount_cents bigint)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare pay payments; b bookings;
begin
  select * into pay from payments where stripe_session_id = p_session for update;
  if not found then return 'unknown'; end if;
  if pay.status = 'paid' then return 'already'; end if;
  select * into b from bookings where id = pay.booking_id for update;
  if p_amount_cents < round(pay.amount * 100) then
    insert into notifications (property_id, booking_id, kind, title, body)
    values (b.property_id, b.id, 'payment_failed', 'Paiement incomplet', 'Réservation ' || b.ref || ' : montant reçu inférieur au montant dû. Non confirmée.');
    return 'underpaid';
  end if;
  update payments set status = 'paid', paid_at = now(), payment_intent = p_intent where id = pay.id;
  if pay.kind = 'balance' then
    update bookings set amount_paid = amount_paid + pay.amount, balance_paid_at = now() where id = b.id;
    insert into notifications (property_id, booking_id, kind, title, body)
    values (b.property_id, b.id, 'payment_received', 'Solde reçu', b.ref || ' · ' || pay.amount || ' €');
    return 'confirmed';
  end if;
  begin
    update bookings set status = 'confirmed', hold_expires_at = null, amount_paid = amount_paid + pay.amount where id = b.id;
  exception when exclusion_violation then
    -- Paiement arrivé après expiration, sur des dates reprises entre-temps : on ne confirme pas.
    insert into notifications (property_id, booking_id, kind, title, body)
    values (b.property_id, b.id, 'refund_needed', 'À rembourser : dates déjà reprises',
      'La réservation ' || b.ref || ' a été payée après l’expiration de son délai ; ses dates ont été reprises. Remboursez-la depuis le back-office.');
    return 'conflict';
  end;
  insert into notifications (property_id, booking_id, kind, title, body)
  values (b.property_id, b.id, 'booking_direct', 'Nouvelle réservation directe',
    to_char(b.check_in, 'DD/MM') || ' → ' || to_char(b.check_out, 'DD/MM') || ' · ' || coalesce(b.guest_name, '') || ' · ' || pay.amount || ' € payés');
  return 'confirmed';
end $$;

-- Page Stripe expirée : la retenue est libérée.
create or replace function public.expire_checkout(p_session text)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare pay payments;
begin
  update payments set status = 'expired' where stripe_session_id = p_session and status = 'open' returning * into pay;
  if not found then return 'ignored'; end if;
  if pay.kind = 'initial' then update bookings set status = 'expired' where id = pay.booking_id and status = 'pending'; end if;
  return 'expired';
end $$;

-- ------------------------------------------------------------------ lectures publiques
-- Nuits occupées d'un logement publié, sans aucune donnée personnelle.
create or replace function public.public_unavailable(p_property text, p_from date, p_to date)
returns table (check_in date, check_out date)
language sql stable security definer set search_path = public, pg_temp as $$
  select b.check_in, b.check_out from bookings b join properties p on p.id = b.property_id and p.published
  where b.property_id = p_property and b.check_out > p_from and b.check_in < least(p_to, p_from + 800)
    and (b.status = 'confirmed' or (b.status = 'pending' and (b.kind = 'request' or b.hold_expires_at > now())))
  order by b.check_in
$$;

-- Séjours du voyageur connecté (colonnes utiles seulement).
create or replace function public.my_bookings()
returns table (ref text, property_id text, check_in date, check_out date, adults int, children int, status text, amount_total numeric, amount_paid numeric)
language sql stable security definer set search_path = public, pg_temp as $$
  select ref, property_id, check_in, check_out, adults, children, status, amount_total, amount_paid
  from bookings where guest_id = auth.uid() and auth.uid() is not null order by check_in desc
$$;

-- Planning du personnel : séjours de ses logements, sans montants ni coordonnées.
create or replace function public.staff_schedule(p_from date, p_to date)
returns table (id uuid, property_id text, check_in date, check_out date, adults int, children int, status text, source text, first_name text)
language sql stable security definer set search_path = public, pg_temp as $$
  select b.id, b.property_id, b.check_in, b.check_out, b.adults, b.children, b.status, b.source, split_part(coalesce(b.guest_name, ''), ' ', 1)
  from bookings b
  where app.works_on(b.property_id) and b.status = 'confirmed' and b.check_out >= p_from and b.check_in <= p_to
  order by b.check_in
$$;

-- ------------------------------------------------------------------ privilèges
revoke all on function public.rate_hit(text, int, int), public.create_booking_tx(jsonb), public.attach_checkout(uuid, text, text, text, numeric),
  public.claim_event(text, text), public.settle_payment(text, text, bigint), public.expire_checkout(text),
  public.hook_password_verification(jsonb) from public, anon, authenticated;
grant execute on function public.rate_hit(text, int, int), public.create_booking_tx(jsonb), public.attach_checkout(uuid, text, text, text, numeric),
  public.claim_event(text, text), public.settle_payment(text, text, bigint), public.expire_checkout(text) to service_role;
grant execute on function public.hook_password_verification(jsonb) to supabase_auth_admin;
grant select, insert, update, delete on public.auth_failures, public.audit_log to supabase_auth_admin;

revoke all on function public.public_unavailable(text, date, date), public.my_bookings(), public.staff_schedule(date, date) from public;
grant execute on function public.public_unavailable(text, date, date) to anon, authenticated;
grant execute on function public.my_bookings(), public.staff_schedule(date, date) to authenticated;
