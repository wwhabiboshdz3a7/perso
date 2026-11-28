// Fonction Netlify : interroge Google Shopping (via SerpApi) et renvoie les offres triées par prix.
//
//   GET /.netlify/functions/prix?q=perceuse+bosch&pays=fr
//
// Variable d'environnement requise : SERPAPI_KEY (clé gratuite sur https://serpapi.com, 100 recherches/mois).
// Sans clé, la fonction répond 503 et la page bascule sur le mode « liens ».

const PAYS = {
  fr: { gl: 'fr', hl: 'fr', google_domain: 'google.fr' },
  be: { gl: 'be', hl: 'fr', google_domain: 'google.be' },
  ch: { gl: 'ch', hl: 'fr', google_domain: 'google.ch' },
  ca: { gl: 'ca', hl: 'fr', google_domain: 'google.ca' },
  ma: { gl: 'ma', hl: 'fr', google_domain: 'google.co.ma' },
  us: { gl: 'us', hl: 'en', google_domain: 'google.com' },
};

const json = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'access-control-allow-origin': '*',
      'cache-control': status === 200 ? 'public, max-age=900' : 'no-store',
    },
  });

// "1 299,99 €" | "$1,299.99" | 1299.99 → 1299.99
export function lirePrix(valeur) {
  if (typeof valeur === 'number') return Number.isFinite(valeur) ? valeur : null;
  if (typeof valeur !== 'string') return null;
  let s = valeur.replace(/[^\d.,]/g, '');
  if (!s) return null;
  const virgule = s.lastIndexOf(',');
  const point = s.lastIndexOf('.');
  if (virgule > point) s = s.replace(/\./g, '').replace(',', '.');
  else s = s.replace(/,/g, '');
  const n = Number.parseFloat(s);
  return Number.isFinite(n) ? n : null;
}

export function normaliser(resultats) {
  const offres = [];
  for (const r of resultats || []) {
    const prix = lirePrix(r.extracted_price ?? r.price);
    if (prix == null || prix <= 0) continue;
    const livraison = /gratuit|free/i.test(r.delivery || '') ? 0 : lirePrix((r.delivery || '').match(/[\d.,]+\s?€|€\s?[\d.,]+|\$[\d.,]+/)?.[0]);
    offres.push({
      titre: r.title || '',
      prix,
      livraison: livraison ?? null,
      total: prix + (livraison || 0),
      marchand: r.source || 'Marchand',
      lien: r.product_link || r.link || '',
      image: r.thumbnail || '',
      note: r.rating ?? null,
      avis: r.reviews ?? null,
      etat: /occasion|used|reconditionn|refurb/i.test(`${r.second_hand_condition || ''} ${r.title || ''} ${(r.extensions || []).join(' ')}`)
        ? 'occasion'
        : 'neuf',
    });
  }
  offres.sort((a, b) => a.total - b.total);
  return offres;
}

export default async (req) => {
  const url = new URL(req.url);
  const q = (url.searchParams.get('q') || '').trim().slice(0, 200);
  if (!q) return json(400, { erreur: 'Paramètre q manquant.' });

  const cle = process.env.SERPAPI_KEY;
  if (!cle) return json(503, { erreur: 'Recherche en direct non configurée (SERPAPI_KEY absente).' });

  const pays = PAYS[url.searchParams.get('pays')] || PAYS.fr;
  const params = new URLSearchParams({ engine: 'google_shopping', q, api_key: cle, num: '60', ...pays });

  try {
    const rep = await fetch(`https://serpapi.com/search.json?${params}`, { signal: AbortSignal.timeout(20000) });
    const data = await rep.json();
    if (!rep.ok || data.error) return json(502, { erreur: data.error || `Fournisseur indisponible (${rep.status}).` });
    const offres = normaliser([...(data.shopping_results || []), ...(data.inline_shopping_results || [])]);
    return json(200, { requete: q, offres, total: offres.length, date: new Date().toISOString() });
  } catch (e) {
    return json(504, { erreur: `Délai dépassé ou réseau indisponible : ${e.message}` });
  }
};
