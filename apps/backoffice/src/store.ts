// Accès aux données du back-office. Une seule interface pour l'interface utilisateur :
// - Supabase (production) : tout passe sous RLS, avec un jeton MFA (aal2) ; les actions sensibles
//   passent par la fonction serveur « backoffice » (argent, secrets, comptes) ;
// - démo (aucune base reliée) : stockage local, mêmes règles d'interface, signalé à l'écran.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export const URL_ = (import.meta.env.VITE_SUPABASE_URL ?? '').replace(/\/$/, '');
const ANON = import.meta.env.VITE_SUPABASE_ANON_KEY ?? '';
export const DEMO = !URL_ || !ANON;

export type Q = { eq?: Record<string, unknown>; in?: [string, unknown[]]; gte?: [string, unknown]; lte?: [string, unknown]; lt?: [string, unknown]; order?: [string, boolean]; limit?: number; select?: string };
export type Row = Record<string, any>;           // eslint-disable-line @typescript-eslint/no-explicit-any

export interface Store {
  demo: boolean;
  // authentification
  session(): Promise<{ email: string; aal: string; next: string; roles: string[] } | null>;
  signIn(email: string, password: string): Promise<void>;
  resetPassword(email: string): Promise<void>;
  factors(): Promise<{ id: string; status: string }[]>;
  enroll(): Promise<{ id: string; qr: string; secret: string }>;
  verify(factorId: string, code: string): Promise<void>;
  signOut(): Promise<void>;
  // données (sous RLS)
  list(table: string, q?: Q): Promise<Row[]>;
  insert(table: string, row: Row): Promise<Row>;
  update(table: string, match: Row, patch: Row): Promise<void>;
  remove(table: string, match: Row): Promise<void>;
  rpc<T = unknown>(name: string, args: Row): Promise<T>;
  upload(bucket: string, path: string, file: Blob): Promise<void>;
  publicUrl(bucket: string, path: string): string;
  // actions sensibles (fonction serveur)
  fn<T = Row>(action: string, body: Row): Promise<T>;
}

class Supa implements Store {
  demo = false;
  c: SupabaseClient = createClient(URL_, ANON, { auth: { persistSession: true, storageKey: 'console-auth', autoRefreshToken: true } });

  async session() {
    const { data } = await this.c.auth.getSession();
    if (!data.session) return null;
    const { data: a } = await this.c.auth.mfa.getAuthenticatorAssuranceLevel();
    const { data: roles } = await this.c.from('user_roles').select('role').eq('user_id', data.session.user.id);
    return { email: data.session.user.email ?? '', aal: a?.currentLevel ?? 'aal1', next: a?.nextLevel ?? 'aal1', roles: (roles ?? []).map((r) => r.role as string) };
  }
  async signIn(email: string, password: string) {
    const { error } = await this.c.auth.signInWithPassword({ email, password });
    if (error) throw new Error(error.status === 429 ? 'Trop de tentatives. Patientez avant de réessayer.' : 'Identifiants incorrects.');
  }
  async resetPassword(email: string) { await this.c.auth.resetPasswordForEmail(email, { redirectTo: location.href.split('#')[0] }); }
  async factors() { const { data } = await this.c.auth.mfa.listFactors(); return (data?.all ?? []).filter((f) => f.factor_type === 'totp').map((f) => ({ id: f.id, status: f.status })); }
  async enroll() {
    for (const f of await this.factors()) if (f.status !== 'verified') await this.c.auth.mfa.unenroll({ factorId: f.id });
    const { data, error } = await this.c.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Console' });
    if (error) throw error;
    return { id: data.id, qr: data.totp.qr_code, secret: data.totp.secret };
  }
  async verify(factorId: string, code: string) {
    const { error } = await this.c.auth.mfa.challengeAndVerify({ factorId, code });
    if (error) throw new Error('Code incorrect ou expiré.');
  }
  async signOut() { await this.c.auth.signOut(); }

  private q(table: string, q: Q = {}) {
    let r = this.c.from(table).select(q.select ?? '*');
    for (const [k, v] of Object.entries(q.eq ?? {})) r = r.eq(k, v);
    if (q.in) r = r.in(q.in[0], q.in[1]);
    if (q.gte) r = r.gte(q.gte[0], q.gte[1]);
    if (q.lte) r = r.lte(q.lte[0], q.lte[1]);
    if (q.lt) r = r.lt(q.lt[0], q.lt[1]);
    if (q.order) r = r.order(q.order[0], { ascending: q.order[1] });
    if (q.limit) r = r.limit(q.limit);
    return r;
  }
  async list(table: string, q?: Q) { const { data, error } = await this.q(table, q); if (error) throw error; return (data ?? []) as Row[]; }
  async insert(table: string, row: Row) { const { data, error } = await this.c.from(table).insert(row).select().single(); if (error) throw friendly(error); return data as Row; }
  async update(table: string, match: Row, patch: Row) { const { error } = await this.c.from(table).update(patch).match(match); if (error) throw friendly(error); }
  async remove(table: string, match: Row) { const { error } = await this.c.from(table).delete().match(match); if (error) throw friendly(error); }
  async rpc<T>(name: string, args: Row) { const { data, error } = await this.c.rpc(name, args); if (error) throw friendly(error); return data as T; }
  async upload(bucket: string, path: string, file: Blob) { const { error } = await this.c.storage.from(bucket).upload(path, file, { upsert: false, contentType: file.type }); if (error) throw error; }
  publicUrl(bucket: string, path: string) { return this.c.storage.from(bucket).getPublicUrl(path).data.publicUrl; }
  async fn<T>(action: string, body: Row) {
    const { data, error } = await this.c.functions.invoke('backoffice', { body: { action, ...body } });
    if (error) {
      const msg = await (error as { context?: Response }).context?.json?.().catch(() => null);
      throw new Error(msg?.error ?? 'Action refusée.');
    }
    return data as T;
  }
}

/** Messages lisibles pour les refus de la base (RLS, contraintes). */
function friendly(e: { code?: string; message?: string }) {
  if (e.code === '23P01') return new Error('Ces dates chevauchent une réservation existante.');
  if (e.message?.includes('forbidden_self')) return new Error('Vous ne pouvez pas modifier vos propres rôles.');
  if (e.code === '42501') return new Error('Action non autorisée pour votre compte.');
  if (e.code === '23505') return new Error('Cet élément existe déjà.');
  if (e.code === '23514') return new Error('Valeur refusée (hors limites).');
  return new Error(e.message ?? 'Erreur.');
}

export const store: Store = DEMO ? new (await import('./demo-store.ts')).DemoStore() : new Supa();
