-- Données de départ : les deux logements, SANS aucun fait inventé.
-- Prix, capacité, surface, équipements et textes restent vides : le propriétaire les saisit dans le
-- back-office. Un champ vide n'est jamais affiché sur la vitrine.
-- Les comptes (admin, propriétaire) se créent avec scripts/create-user.mjs, pas ici.
insert into public.properties (id, published, position, name_fr, name_en, district, color) values
  ('villa', true, 1, 'La villa', 'The villa', 'La Duranne, Aix-en-Provence', '#F3F0EA'),
  ('appartement', true, 2, 'L’appartement', 'The apartment', 'La Duranne, Aix-en-Provence', '#5E6650')
on conflict (id) do nothing;
insert into public.rates (property_id) values ('villa'), ('appartement') on conflict do nothing;
insert into public.locks (property_id) values ('villa'), ('appartement') on conflict do nothing;
insert into public.property_guides (property_id) values ('villa'), ('appartement') on conflict do nothing;
insert into public.guest_modules (property_id, module)
select p, m from unnest(array['villa', 'appartement']) p,
  unnest(array['before_arrival', 'access', 'guide', 'call', 'smart', 'inspection', 'review']) m
on conflict do nothing;
