-- Concierge / ménage : le planning ne donne que les dates et le nombre de voyageurs (pour le linge),
-- sans le nom du voyageur. Les réservations, coordonnées, montants et codes restent invisibles (RLS).
create or replace function public.staff_schedule(p_from date, p_to date)
returns table (id uuid, property_id text, check_in date, check_out date, adults int, children int, status text, source text, first_name text)
language sql stable security definer set search_path = public, pg_temp as $$
  select b.id, b.property_id, b.check_in, b.check_out, b.adults, b.children, b.status, b.source, null::text
  from bookings b
  where app.works_on(b.property_id) and b.status = 'confirmed' and b.check_out >= p_from and b.check_in <= p_to
  order by b.check_in
$$;
