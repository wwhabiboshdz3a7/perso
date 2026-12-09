-- =====================================================================================
-- Stockage (photos publiques, états des lieux privés) et tâches planifiées (pg_cron + pg_net).
-- Chaque bloc vérifie que l'extension ou le schéma existe : la migration passe aussi sur un
-- Postgres de test sans Supabase.
-- =====================================================================================
do $$
begin
  if exists (select 1 from information_schema.schemata where schema_name = 'storage') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('photos', 'photos', true, 3145728, array['image/jpeg', 'image/webp']),
           ('inspections', 'inspections', false, 1572864, array['image/jpeg', 'image/png'])
    on conflict (id) do nothing;
    -- Photos : lecture publique par l'adresse du bucket, écriture par le gestionnaire du logement
    -- (le premier segment du chemin est l'identifiant du logement).
    execute $p$create policy photos_write on storage.objects for insert to authenticated
      with check (bucket_id = 'photos' and app.manages(split_part(name, '/', 1)))$p$;
    execute $p$create policy photos_delete on storage.objects for delete to authenticated
      using (bucket_id = 'photos' and app.manages(split_part(name, '/', 1)))$p$;
    -- États des lieux : lecture par le gestionnaire seulement ; l'écriture passe par la fonction « guest ».
    execute $p$create policy insp_read on storage.objects for select to authenticated
      using (bucket_id = 'inspections' and exists (select 1 from public.bookings b
        where b.id::text = split_part(name, '/', 1) and app.manages(b.property_id)))$p$;
  end if;
end $$;

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron')
     and exists (select 1 from pg_available_extensions where name = 'pg_net') then
    create extension if not exists pg_cron;
    create extension if not exists pg_net with schema extensions;
    create or replace function app.call_cron(task text) returns void
    language plpgsql security definer set search_path = public, extensions as $f$
    declare s record;
    begin
      select functions_url, cron_secret into s from public.app_settings where id = 1;
      if s.functions_url is null then return; end if;
      perform net.http_post(url := rtrim(s.functions_url, '/') || '/cron',
        headers := jsonb_build_object('Authorization', 'Bearer ' || s.cron_secret, 'Content-Type', 'application/json'),
        body := jsonb_build_object('task', task), timeout_milliseconds := 25000);
    end $f$;
    perform cron.schedule('villas-15min', '*/15 * * * *', $c$ select app.call_cron('frequent') $c$);
    perform cron.schedule('villas-nightly', '40 3 * * *', $c$ select app.call_cron('nightly') $c$);
    -- Notification envoyée tout de suite (push) dès qu'elle est créée.
    create or replace function app.notify_now() returns trigger language plpgsql security definer set search_path = public as $f$
    begin perform app.call_cron('notify'); return null; end $f$;
    create trigger notify_now after insert on public.notifications for each statement execute function app.notify_now();
  end if;
end $$;
