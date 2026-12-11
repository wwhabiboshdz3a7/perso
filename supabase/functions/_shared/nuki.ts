// Serrure Nuki par l'API Web (api.nuki.io), avec le jeton d'API que le propriétaire saisit dans la console
// (web.nuki.io → API → jeton). Pour chaque séjour : un code de clavier neuf, valable du jour d'arrivée
// au départ ; il expire seul sur la serrure et il est aussi retiré à la demande.
const API = 'https://api.nuki.io';

// deno-lint-ignore no-explicit-any
async function api(token: string, method: string, path: string, body?: unknown): Promise<any> {
  const r = await fetch(API + path, {
    method,
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(10_000),
  });
  const text = await r.text();
  if (r.status === 401) throw new Error('Nuki refuse le jeton d’API : vérifiez-le dans web.nuki.io.');
  if (!r.ok) throw new Error(`Nuki a répondu ${r.status}.`);
  return text ? JSON.parse(text) : {};
}

/** Code de clavier Nuki : 6 chiffres de 1 à 9, ne commençant pas par 12. */
export function keypadCode(): string {
  for (;;) {
    const b = crypto.getRandomValues(new Uint8Array(12));
    const c = [...b].filter((x) => x < 252).map((x) => String((x % 9) + 1)).join('').slice(0, 6);
    if (c.length === 6 && !c.startsWith('12')) return c;
  }
}

/** Position enregistrée dans la serrure (réglée dans l'application Nuki). */
export async function lockPosition(token: string, id: string): Promise<{ lat: number; lng: number; name: string }> {
  const j = await api(token, 'GET', `/smartlock/${encodeURIComponent(id)}`);
  const lat = Number(j?.config?.latitude), lng = Number(j?.config?.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) throw new Error('La serrure n’a pas de position : réglez-la dans l’application Nuki.');
  return { lat, lng, name: String(j?.name ?? '') };
}

/** Crée le code du séjour sur la serrure et renvoie le code et l'identifiant de l'autorisation. */
export async function createStayCode(token: string, id: string, b: { ref: string; from: string; until: string }) {
  const code = keypadCode();
  const name = `Sejour ${b.ref}`.slice(0, 20);
  await api(token, 'PUT', `/smartlock/${encodeURIComponent(id)}/auth`, {
    name, type: 13, code: Number(code), allowedFromDate: b.from, allowedUntilDate: b.until, allowedWeekDays: 127, allowedFromTime: 0, allowedUntilTime: 0,
  });
  // L'API ne renvoie pas l'identifiant : on le retrouve par son nom.
  const list = await api(token, 'GET', `/smartlock/${encodeURIComponent(id)}/auth?types=13`).catch(() => []);
  const auth = Array.isArray(list) ? list.find((a: { name?: string }) => a?.name === name) : null;
  return { code, authId: auth?.id ? String(auth.id) : null };
}

export async function removeStayCode(token: string, id: string, authId: string) {
  try { await api(token, 'DELETE', `/smartlock/${encodeURIComponent(id)}/auth/${encodeURIComponent(authId)}`); } catch { /* déjà expiré ou retiré */ }
}
