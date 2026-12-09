-- Le secret des tâches planifiées ne doit jamais atteindre un navigateur, même celui d'un admin.
-- L'admin lit les réglages, colonne par colonne ; l'écriture passe par la fonction serveur (journalisée).
revoke select on public.app_settings from authenticated, anon;
grant select (id, site_url, functions_url, terms_version, cancellation_fr, cancellation_en, refund_full_days,
  refund_half_days, photo_retention_days, guest_data_months, notify_email, mail_from) on public.app_settings to authenticated;

-- Code de secours de la serrure : le navigateur sait seulement s'il est défini, jamais son chiffré.
alter table public.locks add column has_backup_code boolean generated always as (backup_code_enc is not null) stored;
revoke select on public.locks from authenticated, anon;
grant select (property_id, provider, device_id, label, has_backup_code, updated_at) on public.locks to authenticated;
