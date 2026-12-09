-- =====================================================================================
-- Sécurité : fonctions d'aide, inscription, RLS de chaque table, audit, privilèges.
-- Règle d'or : toute lecture ou écriture du back-office exige un rôle ET une session MFA (aal2).
-- Ces deux conditions sont vérifiées par la base elle-même, à chaque requête.
-- =====================================================================================

-- ------------------------------------------------------------------ fonctions d'aide
create or replace function app.uid() returns uuid language sql stable as $$ select auth.uid() $$;

create or replace function app.mfa() returns boolean language sql stable as $$
  select coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
$$;

create or replace function app.has_role(r public.app_role) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from user_roles where user_id = auth.uid() and role = r)
$$;

create or replace function app.is_admin() returns boolean language sql stable as $$
  select app.mfa() and app.has_role('admin')
$$;

-- Propriétaire du logement (rôle owner + MFA), ou admin.
create or replace function app.manages(p text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select app.mfa() and (
    app.has_role('admin')
    or (app.has_role('owner') and exists (select 1 from properties where id = p and owner_id = auth.uid()))
  )
$$;

-- Personnel affecté au logement (rôle staff + MFA), ou gestionnaire.
create or replace function app.works_on(p text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select app.manages(p) or (app.mfa() and app.has_role('staff')
    and exists (select 1 from property_staff where property_id = p and user_id = auth.uid()))
$$;

-- Accès au back-office : un rôle de gestion et une session MFA.
create or replace function app.backoffice() returns boolean language sql stable as $$
  select app.mfa() and (app.has_role('admin') or app.has_role('owner') or app.has_role('staff'))
$$;

revoke all on all functions in schema app from public;
grant execute on function app.uid(), app.mfa(), app.has_role(public.app_role), app.is_admin(),
  app.manages(text), app.works_on(text), app.backoffice() to anon, authenticated, service_role;

-- ------------------------------------------------------------------ inscription
-- À la création d'un compte : un profil et le rôle « guest », toujours.
-- Les métadonnées envoyées par le client sont ignorées, sauf le nom (nettoyé et tronqué).
create or replace function app.on_signup() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into profiles (id, display_name)
  values (new.id, left(regexp_replace(coalesce(new.raw_user_meta_data ->> 'name', ''), '[[:cntrl:]<>]', '', 'g'), 120))
  on conflict (id) do nothing;
  insert into user_roles (user_id, role) values (new.id, 'guest') on conflict do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function app.on_signup();

-- Attribution d'un rôle : réservée à un admin en session MFA. Jamais à soi-même.
create or replace function public.grant_role(p_user uuid, p_role public.app_role) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not app.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_user = auth.uid() then raise exception 'forbidden_self' using errcode = '42501'; end if;
  insert into user_roles (user_id, role, granted_by) values (p_user, p_role, auth.uid()) on conflict do nothing;
  insert into audit_log (actor, action, entity, entity_id, after)
  values (auth.uid(), 'grant_role', 'user_roles', p_user::text, jsonb_build_object('role', p_role));
end $$;

create or replace function public.revoke_role(p_user uuid, p_role public.app_role) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not app.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_user = auth.uid() and p_role = 'admin' then raise exception 'forbidden_self' using errcode = '42501'; end if;
  delete from user_roles where user_id = p_user and role = p_role;
  insert into audit_log (actor, action, entity, entity_id, before)
  values (auth.uid(), 'revoke_role', 'user_roles', p_user::text, jsonb_build_object('role', p_role));
end $$;
revoke all on function public.grant_role(uuid, public.app_role), public.revoke_role(uuid, public.app_role) from public, anon;
grant execute on function public.grant_role(uuid, public.app_role), public.revoke_role(uuid, public.app_role) to authenticated;

-- ------------------------------------------------------------------ déclencheurs
create or replace function app.touch() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
create trigger t_properties before update on public.properties for each row execute function app.touch();
create trigger t_rates before update on public.rates for each row execute function app.touch();
create trigger t_bookings before update on public.bookings for each row execute function app.touch();

-- Ménage créé à chaque départ confirmé ; retiré si le séjour est annulé.
create or replace function app.sync_cleaning() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.status = 'confirmed' and new.kind <> 'block' then
    insert into cleaning_tasks (property_id, booking_id, due_date) values (new.property_id, new.id, new.check_out)
    on conflict (booking_id) do update set due_date = excluded.due_date, property_id = excluded.property_id;
  else
    delete from cleaning_tasks where booking_id = new.id and status = 'todo';
  end if;
  return new;
end $$;
create trigger t_cleaning after insert or update of status, check_out on public.bookings
for each row execute function app.sync_cleaning();

-- Audit automatique : toute modification d'une table sensible laisse une trace, quel que soit
-- le chemin (back-office, fonction Edge, SQL). Les colonnes secrètes ne sont jamais copiées.
create or replace function app.audit() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  secret text[] := array['guest_token_hash','guest_token_enc','status_key_hash','request_hash','url_enc','token_enc','backup_code_enc','api_key_enc','idempotency_key','webkey_enc'];
  b jsonb; a jsonb; k text; pid text;
begin
  b := case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) end;
  a := case when tg_op in ('UPDATE','INSERT') then to_jsonb(new) end;
  foreach k in array secret loop b := b - k; a := a - k; end loop;
  if tg_op = 'UPDATE' and b = a then return new; end if;
  pid := coalesce(a ->> 'property_id', b ->> 'property_id', case when tg_table_name = 'properties' then coalesce(a ->> 'id', b ->> 'id') end);
  insert into audit_log (actor, action, entity, entity_id, property_id, before, after)
  values (auth.uid(), lower(tg_op), tg_table_name, coalesce(a ->> 'id', b ->> 'id', a ->> 'property_id', b ->> 'property_id', a ->> 'user_id', b ->> 'user_id'), pid, b, a);
  return coalesce(new, old);
end $$;

do $$
declare t text;
begin
  foreach t in array array['properties','property_staff','rates','rate_periods','bookings','payments','user_roles',
    'locks','smart_actions','channel_feeds','channel_connections','guest_modules','property_guides','reviews','property_photos','app_settings']
  loop
    execute format('create trigger audit_%1$s after insert or update or delete on public.%1$I for each row execute function app.audit()', t);
  end loop;
end $$;

-- Le journal d'audit n'est jamais modifié ni effacé.
create or replace function app.append_only() returns trigger language plpgsql as $$
begin raise exception 'audit_log est en ajout seulement' using errcode = '42501'; end $$;
create trigger audit_append_only before update or delete on public.audit_log for each row execute function app.append_only();
create trigger audit_no_truncate before truncate on public.audit_log for each statement execute function app.append_only();

-- ------------------------------------------------------------------ RLS : activée partout
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- Profils : chacun le sien ; l'admin lit tout.
create policy profiles_self_read on public.profiles for select to authenticated using (id = auth.uid() or app.is_admin());
create policy profiles_self_update on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
revoke update on public.profiles from authenticated;
grant update (display_name, phone) on public.profiles to authenticated;

-- Rôles : lecture de ses propres rôles ; admin lit tout. Aucune écriture directe (pas de politique).
create policy roles_read on public.user_roles for select to authenticated using (user_id = auth.uid() or app.is_admin());

-- Logements : gestion par le propriétaire ou l'admin ; le personnel affecté lit.
create policy properties_read on public.properties for select to authenticated using (app.works_on(id));
create policy properties_update on public.properties for update to authenticated using (app.manages(id)) with check (app.manages(id));
create policy properties_insert on public.properties for insert to authenticated with check (app.is_admin());
create policy properties_delete on public.properties for delete to authenticated using (app.is_admin());
-- Un propriétaire ne peut pas se donner un autre logement ni changer de propriétaire.
revoke update on public.properties from authenticated;
grant update (published, position, name_fr, name_en, line_fr, line_en, description_fr, description_en, capacity, bedrooms,
  bathrooms, surface_m2, amenities_fr, amenities_en, district, address, lat, lng, geofence_m, checkin_time, checkout_time,
  color, registration_number) on public.properties to authenticated;

create policy staff_read on public.property_staff for select to authenticated using (app.manages(property_id) or user_id = auth.uid() and app.mfa());
create policy staff_write on public.property_staff for all to authenticated using (app.is_admin()) with check (app.is_admin());

-- Prix : propriétaire du logement ou admin.
create policy rates_all on public.rates for all to authenticated using (app.manages(property_id)) with check (app.manages(property_id));
create policy periods_all on public.rate_periods for all to authenticated using (app.manages(property_id)) with check (app.manages(property_id));

-- Réservations : lecture par le gestionnaire du logement. Les voyageurs et le personnel passent
-- par des fonctions qui ne renvoient que les colonnes utiles. Aucune mise à jour directe :
-- montants, statut et dates ne changent que par les fonctions serveur.
create policy bookings_manage_read on public.bookings for select to authenticated using (app.manages(property_id));
create policy bookings_block_insert on public.bookings for insert to authenticated
  with check (app.manages(property_id) and kind = 'block' and source = 'manual' and status = 'confirmed'
    and amount_total is null and amount_paid = 0 and guest_id is null);
create policy bookings_block_delete on public.bookings for delete to authenticated using (app.manages(property_id) and kind = 'block');
revoke update on public.bookings from authenticated, anon;
revoke insert on public.bookings from authenticated;
grant insert (property_id, check_in, check_out, kind, source, status, note, ref) on public.bookings to authenticated;

create policy payments_read on public.payments for select to authenticated using (
  exists (select 1 from bookings b where b.id = booking_id and app.manages(b.property_id)));
-- payment_events, rate_limits, auth_failures, app_settings, channel_connections : aucune politique
-- (fonctions serveur uniquement), à l'exception de la lecture de l'admin.
create policy settings_admin_read on public.app_settings for select to authenticated using (app.is_admin());

create policy cleaning_read on public.cleaning_tasks for select to authenticated using (app.works_on(property_id));
create policy cleaning_update on public.cleaning_tasks for update to authenticated using (app.works_on(property_id)) with check (app.works_on(property_id));
revoke update on public.cleaning_tasks from authenticated;
grant update (status, note, assignee, done_at) on public.cleaning_tasks to authenticated;

create policy maint_read on public.maintenance_tickets for select to authenticated using (app.works_on(property_id));
create policy maint_insert on public.maintenance_tickets for insert to authenticated with check (app.works_on(property_id));
create policy maint_update on public.maintenance_tickets for update to authenticated using (app.works_on(property_id)) with check (app.works_on(property_id));
create policy maint_delete on public.maintenance_tickets for delete to authenticated using (app.manages(property_id));

create policy feeds_all on public.channel_feeds for all to authenticated using (app.manages(property_id)) with check (app.manages(property_id));
create policy modules_all on public.guest_modules for all to authenticated using (app.manages(property_id)) with check (app.manages(property_id));
create policy guides_all on public.property_guides for all to authenticated using (app.manages(property_id)) with check (app.manages(property_id));
create policy locks_read on public.locks for select to authenticated using (app.manages(property_id));
create policy locks_write on public.locks for update to authenticated using (app.manages(property_id)) with check (app.manages(property_id));
revoke update on public.locks from authenticated;
grant update (provider, device_id, label) on public.locks to authenticated;     -- le code de secours passe par le serveur (chiffré)
create policy access_read on public.access_events for select to authenticated using (app.manages(property_id));
create policy smart_read on public.smart_actions for select to authenticated using (app.manages(property_id));
create policy smart_delete on public.smart_actions for delete to authenticated using (app.manages(property_id));
create policy smart_update on public.smart_actions for update to authenticated using (app.manages(property_id)) with check (app.manages(property_id));
revoke update on public.smart_actions from authenticated;
grant update (label, enabled, max_per_day, position) on public.smart_actions to authenticated;
revoke select on public.smart_actions from authenticated;
grant select (id, property_id, label, method, enabled, max_per_day, position) on public.smart_actions to authenticated;

create policy insp_read on public.inspections for select to authenticated using (
  exists (select 1 from bookings b where b.id = booking_id and app.works_on(b.property_id)));
create policy msg_read on public.guest_messages for select to authenticated using (
  exists (select 1 from bookings b where b.id = booking_id and app.manages(b.property_id)));
create policy msg_update on public.guest_messages for update to authenticated using (
  exists (select 1 from bookings b where b.id = booking_id and app.manages(b.property_id)));
revoke update on public.guest_messages from authenticated;
grant update (read_at) on public.guest_messages to authenticated;

-- Photos : publiques en lecture (vitrine), gérées par le propriétaire.
create policy photos_public on public.property_photos for select to anon, authenticated using (
  exists (select 1 from properties p where p.id = property_id and p.published) or app.manages(property_id));
create policy photos_write on public.property_photos for all to authenticated using (app.manages(property_id)) with check (app.manages(property_id));

create policy reviews_manage on public.reviews for all to authenticated using (app.manages(property_id))
  with check (app.manages(property_id) and source <> 'site');      -- un avis « site » ne vient que d'un voyageur

create policy push_own on public.push_subscriptions for all to authenticated
  using (user_id = auth.uid() and app.backoffice()) with check (user_id = auth.uid() and app.backoffice());
create policy notif_read on public.notifications for select to authenticated using (
  app.backoffice() and (property_id is null and app.is_admin() or property_id is not null and app.manages(property_id)));
create policy notif_update on public.notifications for update to authenticated using (
  app.backoffice() and (property_id is null and app.is_admin() or property_id is not null and app.manages(property_id)));
revoke update on public.notifications from authenticated;
grant update (read_at) on public.notifications to authenticated;

create policy audit_read on public.audit_log for select to authenticated using (
  app.is_admin() or (property_id is not null and app.manages(property_id)));

-- anon n'a aucun droit sur aucune table, sauf la lecture des photos publiées.
revoke all on all tables in schema public from anon;
grant select on public.property_photos to anon;
-- Les séquences et fonctions publiques ne sont pas ouvertes par défaut.
alter default privileges in schema public revoke execute on functions from public, anon;
