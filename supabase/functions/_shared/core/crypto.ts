// Primitives cryptographiques (WebCrypto uniquement : Deno, navigateurs, Node 20+).
// - HMAC-SHA256 et comparaison à temps constant ;
// - vérification de la signature des webhooks Stripe (tolérance 5 minutes) ;
// - chiffrement AES-GCM des secrets stockés en base (jetons Bold, webhooks domotiques…) ;
// - jetons aléatoires de 128 bits ; TOTP (RFC 6238) pour le mode démonstration.

const enc = new TextEncoder();
const dec = new TextDecoder();

export function toHex(b: Uint8Array): string {
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
}
export function b64url(b: Uint8Array): string {
  let s = '';
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function fromB64url(s: string): Uint8Array {
  const pad = s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4);
  return Uint8Array.from(atob(pad), (c) => c.charCodeAt(0));
}

/** Comparaison à temps constant (ne s'arrête pas au premier caractère différent). */
export function safeEqual(a: string, b: string): boolean {
  let d = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return d === 0;
}

export async function hmacSha256(key: string | Uint8Array, data: string): Promise<Uint8Array> {
  const raw = typeof key === 'string' ? enc.encode(key) : key;
  const k = await crypto.subtle.importKey('raw', raw as BufferSource, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(data)));
}

export async function sha256Hex(s: string): Promise<string> {
  return toHex(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s))));
}

/** Jeton aléatoire de 128 bits, en base64url (22 caractères). */
export function randomToken(bytes = 16): string {
  return b64url(crypto.getRandomValues(new Uint8Array(bytes)));
}

/** Référence de réservation lisible, sans caractères ambigus (8 caractères). */
export function bookingRef(): string {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from(crypto.getRandomValues(new Uint8Array(8)), (x) => A[x % A.length]).join('');
}

// ---------------------------------------------------------------- Stripe

export type StripeEvent = { id: string; type: string; data: { object: Record<string, unknown> } };

/**
 * En-tête Stripe-Signature : « t=<horodatage>,v1=<hex>[,v1=…] ».
 * Signature = HMAC-SHA256(secret, `${t}.${corps brut}`). Rejet si l'horodatage dépasse 5 minutes.
 */
export async function verifyStripeSignature(raw: string, header: string | null, secret: string, nowSec = Date.now() / 1000, toleranceSec = 300): Promise<StripeEvent | null> {
  if (!header || !secret) return null;
  const parts = header.split(',').map((p) => p.trim().split('=', 2) as [string, string]);
  const t = Number(parts.find(([k]) => k === 't')?.[1]);
  if (!Number.isFinite(t) || Math.abs(nowSec - t) > toleranceSec) return null;
  const expected = toHex(await hmacSha256(secret, `${t}.${raw}`));
  const ok = parts.some(([k, v]) => k === 'v1' && safeEqual(v ?? '', expected));
  if (!ok) return null;
  try { return JSON.parse(raw) as StripeEvent; } catch { return null; }
}

/** Fabrique un en-tête Stripe-Signature (tests uniquement). */
export async function signStripePayload(raw: string, secret: string, t = Math.floor(Date.now() / 1000)): Promise<string> {
  return `t=${t},v1=${toHex(await hmacSha256(secret, `${t}.${raw}`))}`;
}

// ---------------------------------------------------------------- AES-GCM

async function aesKey(secret: string) {
  if (secret.length < 32) throw new Error('Clé de chiffrement trop courte (32 caractères minimum).');
  const raw = await crypto.subtle.digest('SHA-256', enc.encode('aes-gcm:' + secret));
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

/** Chiffre un secret : « v1.<iv>.<chiffré> » (base64url). Le contexte lie le chiffré à son usage. */
export async function seal(plain: string, secret: string, context = ''): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(context) }, await aesKey(secret), enc.encode(plain)));
  return `v1.${b64url(iv)}.${b64url(ct)}`;
}

export async function unseal(sealed: string, secret: string, context = ''): Promise<string> {
  const [v, iv, ct] = sealed.split('.');
  if (v !== 'v1' || !iv || !ct) throw new Error('Format chiffré inconnu.');
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64url(iv) as BufferSource, additionalData: enc.encode(context) }, await aesKey(secret), fromB64url(ct) as BufferSource);
  return dec.decode(pt);
}

/** Jeton signé d'un flux d'export iCal : HMAC(clé, bien:canal:version), 128 bits. Régénérable (version+1). */
export async function icalExportToken(secret: string, property: string, channel: string, version: number): Promise<string> {
  return b64url((await hmacSha256(secret, `ical:${property}:${channel}:${version}`)).slice(0, 16));
}

// ---------------------------------------------------------------- TOTP (RFC 6238)

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function base32Decode(s: string): Uint8Array {
  const clean = s.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0, value = 0; const out: number[] = [];
  for (const c of clean) {
    value = (value << 5) | B32.indexOf(c); bits += 5;
    if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8; }
  }
  return new Uint8Array(out);
}

export async function totp(secretB32: string, timeMs = Date.now(), step = 30, digits = 6): Promise<string> {
  const counter = Math.floor(timeMs / 1000 / step);
  const msg = new Uint8Array(8);
  new DataView(msg.buffer).setUint32(4, counter >>> 0);
  new DataView(msg.buffer).setUint32(0, Math.floor(counter / 2 ** 32));
  const k = await crypto.subtle.importKey('raw', base32Decode(secretB32) as BufferSource, { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const h = new Uint8Array(await crypto.subtle.sign('HMAC', k, msg));
  const o = h[h.length - 1] & 15;
  const code = ((h[o] & 127) << 24 | h[o + 1] << 16 | h[o + 2] << 8 | h[o + 3]) % 10 ** digits;
  return String(code).padStart(digits, '0');
}

export async function verifyTotp(secretB32: string, code: string, timeMs = Date.now()): Promise<boolean> {
  if (!/^\d{6}$/.test(code)) return false;
  for (const drift of [-1, 0, 1]) if (safeEqual(await totp(secretB32, timeMs + drift * 30_000), code)) return true;
  return false;
}
