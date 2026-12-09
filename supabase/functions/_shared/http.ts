// Réponses HTTP communes : CORS limité aux sites autorisés, en-têtes de sécurité, erreurs génériques.
// ALLOWED_ORIGINS = adresses des deux sites, séparées par des virgules.
const ALLOWED = (Deno.env.get('ALLOWED_ORIGINS') ?? '').split(',').map((s) => s.trim().replace(/\/$/, '')).filter(Boolean);

export class HttpError extends Error {
  constructor(public status: number, message: string, public retryAfter?: number) { super(message); }
}

const baseHeaders = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
};

function corsFor(req: Request): Record<string, string> {
  const origin = (req.headers.get('Origin') ?? '').replace(/\/$/, '');
  if (!origin || !ALLOWED.includes(origin)) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Max-Age': '600',
    Vary: 'Origin',
  };
}

/** Enveloppe une fonction : CORS, méthode, taille maximale, erreurs génériques côté client. */
export function serve(handler: (req: Request) => Promise<unknown>, o: { maxBytes?: number; methods?: string[] } = {}) {
  Deno.serve(async (req) => {
    const cors = corsFor(req);
    const origin = req.headers.get('Origin');
    if (origin && !cors['Access-Control-Allow-Origin']) return new Response('Origine non autorisée', { status: 403 });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    try {
      if (!(o.methods ?? ['POST']).includes(req.method)) throw new HttpError(405, 'Méthode non autorisée.');
      const len = Number(req.headers.get('content-length') ?? 0);
      if (len > (o.maxBytes ?? 20_000)) throw new HttpError(413, 'Demande trop volumineuse.');
      const data = await handler(req);
      if (data instanceof Response) return data;
      return new Response(JSON.stringify(data), { headers: { ...baseHeaders, ...cors } });
    } catch (e) {
      const known = e instanceof HttpError || (e as { status?: number })?.status && (e as { status: number }).status < 500;
      const status = known ? (e as HttpError).status : 500;
      if (!known) console.error(e);       // détail dans les journaux seulement, jamais au client
      const headers: Record<string, string> = { ...baseHeaders, ...cors };
      if (e instanceof HttpError && e.retryAfter) headers['Retry-After'] = String(e.retryAfter);
      return new Response(JSON.stringify({ error: known ? (e as Error).message : 'Erreur inattendue. Réessayez dans un instant.' }), { status, headers });
    }
  });
}

/** Lit le corps JSON en respectant la taille maximale réelle (pas seulement l'en-tête). */
export async function readJson(req: Request, maxBytes = 20_000): Promise<unknown> {
  const text = await req.text();
  if (text.length > maxBytes) throw new HttpError(413, 'Demande trop volumineuse.');
  try { return JSON.parse(text); } catch { throw new HttpError(400, 'Demande invalide.'); }
}
