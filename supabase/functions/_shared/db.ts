// Client Supabase côté serveur (clé service_role : ne quitte jamais les fonctions Edge).
import { createClient } from '@supabase/supabase-js';
import { HttpError } from './http.ts';

export const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

export const env = (k: string) => Deno.env.get(k) ?? '';

export function secret(): string {
  const k = env('TOKEN_ENC_KEY');
  if (k.length < 32) throw new Error('TOKEN_ENC_KEY manquant ou trop court.');
  return k;
}

/** Appel d'une fonction SQL ; lève une erreur serveur si elle échoue. */
export async function rpc<T = unknown>(name: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await admin.rpc(name, args);
  if (error) throw new Error(`${name}: ${error.message}`);
  return data as T;
}

export type Settings = { site_url: string | null; terms_version: string; cron_secret: string; notify_email: string | null; mail_from: string | null;
  refund_full_days: number; refund_half_days: number; photo_retention_days: number; guest_data_months: number };
let cache: { at: number; s: Settings } | null = null;
export async function settings(): Promise<Settings> {
  if (cache && Date.now() - cache.at < 60_000) return cache.s;
  const { data, error } = await admin.from('app_settings').select('*').eq('id', 1).single();
  if (error) throw error;
  cache = { at: Date.now(), s: data as Settings };
  return cache.s;
}
export async function siteUrl(): Promise<string> {
  const s = (await settings()).site_url ?? env('SITE_URL');
  if (!s) throw new HttpError(503, 'Site non configuré.');
  return s.replace(/\/+$/, '');
}
