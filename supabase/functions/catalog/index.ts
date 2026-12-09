// Catalogue public de la vitrine : logements publiés, prix « à partir de » (calculé ici),
// photos, avis publiés. Aucune donnée privée (adresse précise, coordonnées, réglages).
import { serve } from '../_shared/http.ts';
import { admin } from '../_shared/db.ts';
import { priceFrom, type RatePeriod, type Rates } from '../_shared/core/pricing.ts';
import { parisNow } from '../_shared/core/dates.ts';

const PUBLIC = 'id, position, name_fr, name_en, line_fr, line_en, description_fr, description_en, capacity, bedrooms, bathrooms, surface_m2, amenities_fr, amenities_en, district, checkin_time, checkout_time, color';

serve(async () => {
  const today = parisNow().date;
  const [{ data: props }, { data: rates }, { data: periods }, { data: photos }, { data: reviews }, { data: s }] = await Promise.all([
    admin.from('properties').select(PUBLIC).eq('published', true).order('position'),
    admin.from('rates').select('*'),
    admin.from('rate_periods').select('*').gte('end_date', today),
    admin.from('property_photos').select('property_id, path, alt_fr, alt_en, position, is_cover, width, height').order('position'),
    admin.from('reviews').select('property_id, source, author_name, rating, text, stay_month').eq('published', true).order('stay_month', { ascending: false }).limit(60),
    admin.from('app_settings').select('cancellation_fr, cancellation_en, refund_full_days, refund_half_days').eq('id', 1).single(),
  ]);
  const ids = new Set((props ?? []).map((p) => p.id));
  const body = {
    properties: (props ?? []).map((p) => {
      const r = (rates ?? []).find((x) => x.property_id === p.id) as Rates | undefined;
      const per = (periods ?? []).filter((x) => x.property_id === p.id) as RatePeriod[];
      const toNum = (r: Rates): Rates => ({ ...r, base_price: r.base_price == null ? null : Number(r.base_price), weekend_price: r.weekend_price == null ? null : Number(r.weekend_price) });
      return { ...p, price_from: r ? priceFrom(toNum(r), per.map((x) => ({ ...x, price_night: x.price_night == null ? null : Number(x.price_night), weekend_price: x.weekend_price == null ? null : Number(x.weekend_price), adjust_pct: x.adjust_pct == null ? null : Number(x.adjust_pct) })), today) : null,
        min_nights: r?.min_nights ?? 1 };
    }),
    photos: (photos ?? []).filter((x) => ids.has(x.property_id)),
    reviews: (reviews ?? []).filter((x) => ids.has(x.property_id)).map((r) => ({ ...r, author_name: String(r.author_name).split(' ')[0] })),
    policy: s,
  };
  return new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=120',
    'Access-Control-Allow-Origin': '*', 'X-Content-Type-Options': 'nosniff' } });
}, { methods: ['GET'] });
