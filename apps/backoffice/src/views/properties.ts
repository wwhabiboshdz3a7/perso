// Logements : fiche, prix, calendriers synchronisés, espace voyageur, actions connectées, photos.
// Écritures directes sous RLS (colonnes autorisées seulement) ; secrets et appels sortants par le serveur.
import { nightPrice, type RatePeriod, type Rates } from '@core/pricing.ts';
import type { Row } from '../store.ts';
import { act, area, confirmTyped, day, dayShort, eur, field, h, num, put, select, stamp, table, tag, toast, today, txt, values } from '../ui.ts';
import type { Ctx, View } from './types.ts';

const TABS = { fiche: 'Fiche', prix: 'Prix', ical: 'Calendriers', voyageur: 'Espace voyageur', actions: 'Maison connectée', photos: 'Photos' } as const;
type Tab = keyof typeof TABS;

const view: View = async (el, ctx) => {
  const [, , pid0, tab0] = location.hash.split('/');
  let pid = ctx.props.some((p) => p.id === pid0) ? pid0 : ctx.props[0]?.id;
  let tab: Tab = (tab0 in TABS ? tab0 : 'fiche') as Tab;
  if (!pid) return put(el, h('h1', {}, 'Logements'), h('p', { class: 'empty' }, 'Aucun logement ne vous est attribué.'));
  const body = h('div', { class: 'tab-body' });
  const nav = h('nav', { class: 'tabs', 'aria-label': 'Sections du logement' });
  const pick = select('p', pid, ctx.props.map((p) => [p.id, p.name_fr]));
  pick.onchange = () => { pid = pick.value; go(); };
  put(el, h('div', { class: 'head' }, h('h1', {}, 'Logements'), pick), nav, body);

  function go() {
    history.replaceState(null, '', `#/logements/${pid}/${tab}`);
    put(nav, Object.entries(TABS).map(([k, l]) => h('button', { class: 'tab', 'aria-selected': String(k === tab), onclick: () => { tab = k as Tab; go(); } }, l)));
    put(body, h('p', { class: 'muted' }, 'Chargement…'));
    ({ fiche, prix, ical, voyageur, actions, photos })[tab](body, ctx, pid).catch((e) => put(body, h('p', { class: 'err' }, (e as Error).message)));
  }
  go();
};
export default view;

type Part = (el: HTMLElement, ctx: Ctx, pid: string) => Promise<void>;
const one = async (ctx: Ctx, t: string, pid: string, sel?: string) => (await ctx.store.list(t, { eq: { property_id: pid }, select: sel }))[0] ?? {};
const lines = (a: unknown) => (Array.isArray(a) ? a.join('\n') : '');
const toLines = (s: unknown) => String(s ?? '').split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 40);

/** Formulaire enregistré par une mise à jour ; les champs vides deviennent null. */
function saveForm(form: HTMLFormElement, run: (v: Record<string, unknown>) => Promise<unknown>) {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    await act(form.querySelector<HTMLButtonElement>('button[type=submit]'), () => run(values(form)), 'Enregistré.');
  });
  return form;
}
const submit = (label = 'Enregistrer') => h('div', { class: 'row' }, h('button', { type: 'submit', class: 'b primary' }, label));

// ------------------------------------------------------------------ fiche
const fiche: Part = async (el, ctx, pid) => {
  const [p] = await ctx.store.list('properties', { eq: { id: pid } });
  const f = h('form', { class: 'grid2' },
    h('fieldset', {}, h('legend', {}, 'Publication'),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'published', checked: p.published }), 'Visible sur la vitrine'),
      field('Ordre d’affichage', num('position', p.position, { step: 1 }))),
    h('fieldset', {}, h('legend', {}, 'Nom et phrase'),
      field('Nom (FR)', txt('name_fr', p.name_fr, { required: true, maxlength: 80 })), field('Nom (EN)', txt('name_en', p.name_en, { maxlength: 80 })),
      field('Phrase d’univers (FR)', txt('line_fr', p.line_fr, { maxlength: 200 }), 'Une seule phrase, affichée sur la vitrine.'),
      field('Phrase d’univers (EN)', txt('line_en', p.line_en, { maxlength: 200 }))),
    h('fieldset', { class: 'span2' }, h('legend', {}, 'Description'),
      field('Français', area('description_fr', p.description_fr, { rows: 6, maxlength: 4000 })), field('Anglais', area('description_en', p.description_en, { rows: 6, maxlength: 4000 }))),
    h('fieldset', {}, h('legend', {}, 'Chiffres (vides = non affichés)'),
      field('Voyageurs', num('capacity', p.capacity, { min: 1, max: 40, step: 1 })), field('Chambres', num('bedrooms', p.bedrooms, { min: 0, max: 30, step: 1 })),
      field('Salles de bain', num('bathrooms', p.bathrooms, { min: 0, max: 30, step: 1 })), field('Surface (m²)', num('surface_m2', p.surface_m2, { min: 5, max: 5000, step: 1 }))),
    h('fieldset', {}, h('legend', {}, 'Équipements, un par ligne'),
      field('Français', area('amenities_fr', lines(p.amenities_fr), { rows: 6 })), field('Anglais', area('amenities_en', lines(p.amenities_en), { rows: 6 }))),
    h('fieldset', {}, h('legend', {}, 'Lieu'),
      field('Quartier (public)', txt('district', p.district, { maxlength: 120 })),
      field('Adresse (envoyée après réservation)', txt('address', p.address, { maxlength: 300 })),
      field('Latitude', num('lat', p.lat, { min: -90, max: 90 })), field('Longitude', num('lng', p.lng, { min: -180, max: 180 })),
      field('Rayon pour l’accès (m)', num('geofence_m', p.geofence_m, { min: 50, max: 2000, step: 1 }), 'Le code n’apparaît que si le voyageur est à cette distance. Vide : pas de contrôle de position.')),
    h('fieldset', {}, h('legend', {}, 'Horaires et mentions'),
      field('Arrivée à partir de', txt('checkin_time', p.checkin_time, { type: 'time', required: true })),
      field('Départ avant', txt('checkout_time', p.checkout_time, { type: 'time', required: true })),
      field('Numéro d’enregistrement (meublé de tourisme)', txt('registration_number', p.registration_number, { maxlength: 60 })),
      field('Couleur de l’univers', txt('color', p.color, { type: 'color' }))),
    submit());
  saveForm(f, async (v) => {
    for (const k of ['name_en', 'line_fr', 'line_en', 'description_fr', 'description_en', 'district']) v[k] ??= '';   // colonnes non nulles
    await ctx.store.update('properties', { id: pid }, { ...v, amenities_fr: toLines(v.amenities_fr), amenities_en: toLines(v.amenities_en) });
    const me = ctx.props.find((x) => x.id === pid); if (me) me.name_fr = v.name_fr;
  });
  put(el, f);
};

// ------------------------------------------------------------------ prix
const prix: Part = async (el, ctx, pid) => {
  const [r, periods] = await Promise.all([one(ctx, 'rates', pid), ctx.store.list('rate_periods', { eq: { property_id: pid }, order: ['start_date', true] })]);
  const preview = h('div', { class: 'price-strip' });
  const f = h('form', { class: 'grid2' },
    h('fieldset', {}, h('legend', {}, 'Tarif de base'),
      field('Prix par nuit (€)', num('base_price', r.base_price, { min: 0, step: '0.01' }), 'Vide : la vitrine propose une demande sans paiement.'),
      field('Vendredi et samedi (€)', num('weekend_price', r.weekend_price, { min: 0, step: '0.01' }), 'Vide : prix de base.'),
      field('Ménage (€, une fois)', num('cleaning_fee', r.cleaning_fee, { min: 0, step: '0.01', required: true })),
      field('Taxe de séjour (€ par adulte et par nuit)', num('tourist_tax_per_adult_night', r.tourist_tax_per_adult_night, { min: 0, step: '0.01', required: true }))),
    h('fieldset', {}, h('legend', {}, 'Règles'),
      field('Nuits minimum', num('min_nights', r.min_nights, { min: 1, max: 60, step: 1, required: true })),
      field('Nuits maximum', num('max_nights', r.max_nights, { min: 1, max: 90, step: 1, required: true })),
      field('Paiement', select('payment_mode', r.payment_mode, [['full', 'Totalité à la réservation'], ['deposit', 'Acompte puis solde']])),
      field('Acompte (part du total, 0,05 à 0,95)', num('deposit_rate', r.deposit_rate, { min: 0.05, max: 0.95, step: '0.05' })),
      field('Solde exigible (jours avant l’arrivée)', num('balance_days_before', r.balance_days_before, { min: 1, max: 120, step: 1 }))),
    submit());
  saveForm(f, async (v) => { await ctx.store.update('rates', { property_id: pid }, v); Object.assign(r, v); drawPreview(); });

  const pf = h('form', { class: 'row wrap end' },
    field('Type', select('kind', 'season', [['season', 'Saison (prix fixé)'], ['event', 'Événement (prix fixé)'], ['adjustment', 'Ajustement en %']])),
    field('Libellé', txt('label', '', { maxlength: 80, placeholder: 'Été, Festival…' })),
    field('Première nuit', txt('start_date', '', { type: 'date', required: true })),
    field('Jusqu’au (exclu)', txt('end_date', '', { type: 'date', required: true })),
    field('Prix / nuit', num('price_night', '', { min: 0, step: '0.01' })),
    field('Week-end', num('weekend_price', '', { min: 0, step: '0.01' })),
    field('Ajustement %', num('adjust_pct', '', { min: -90, max: 300, step: '1' })),
    field('Nuits min.', num('min_nights', '', { min: 1, max: 60, step: 1 })),
    h('button', { type: 'submit', class: 'b' }, 'Ajouter la période'));
  pf.addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = values(pf);
    if (v.kind === 'adjustment') { v.price_night = null; v.weekend_price = null; if (v.adjust_pct == null) return toast('Indiquez le pourcentage.', true); }
    else { v.adjust_pct = null; if (v.price_night == null && v.min_nights == null) return toast('Indiquez un prix ou un minimum de nuits.', true); }
    if (String(v.end_date) <= String(v.start_date)) return toast('La fin doit suivre le début.', true);
    const row = await act(pf.querySelector('button'), () => ctx.store.insert('rate_periods', { property_id: pid, ...v }), 'Période ajoutée.');
    if (row) { periods.push(row); pf.reset(); drawPeriods(); drawPreview(); }
  });
  const list = h('div');
  function drawPeriods() {
    put(list, table(periods, [
      { k: 'k', label: 'Type', get: (x) => ({ season: 'Saison', event: 'Événement', adjustment: 'Ajustement' })[x.kind as string] },
      { k: 'l', label: 'Libellé', get: (x) => x.label || '—' },
      { k: 'd', label: 'Nuits', get: (x) => `${day(x.start_date)} → ${day(x.end_date)}`, sort: (x) => x.start_date },
      { k: 'p', label: 'Prix', num: true, get: (x) => (x.adjust_pct != null ? `${x.adjust_pct > 0 ? '+' : ''}${x.adjust_pct} %` : eur(x.price_night)) },
      { k: 'w', label: 'Week-end', num: true, get: (x) => (x.weekend_price != null ? eur(x.weekend_price) : '—') },
      { k: 'm', label: 'Min.', num: true, get: (x) => x.min_nights ?? '—' },
      { k: 'x', label: '', get: (x) => h('button', { class: 'b small', onclick: async (e: Event) => {
        e.stopPropagation();
        if (await act(e.target as HTMLButtonElement, () => ctx.store.remove('rate_periods', { id: x.id }), 'Période supprimée.')) { periods.splice(periods.indexOf(x), 1); drawPeriods(); drawPreview(); }
      } }, 'Supprimer') },
    ], { empty: 'Aucune période : le tarif de base s’applique toute l’année.' }));
  }
  /** Aperçu calculé par la même fonction que le serveur (noyau partagé). */
  function drawPreview() {
    const t = today();
    const nights = Array.from({ length: 60 }, (_, i) => { const d = new Date(t + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + i); return d.toISOString().slice(0, 10); });
    const prices = nights.map((n) => nightPrice(r as Rates, periods as RatePeriod[], n));
    const known = prices.filter((x): x is number => x != null);
    const lo = Math.min(...known), hi = Math.max(...known);
    // Échelle du prix le plus bas au plus haut, pour que les écarts (week-end, saison, ajustement) se voient.
    const height = (x: number) => 14 + (hi > lo ? (x - lo) / (hi - lo) : 1) * 46;
    put(preview, h('h2', {}, 'Prix des 60 prochaines nuits'),
      known.length === 0 ? h('p', { class: 'empty' }, 'Pas de prix renseigné : la vitrine propose une demande de séjour, sans paiement.')
        : [h('p', { class: 'small' }, lo === hi ? `${eur(lo)} chaque nuit` : `De ${eur(lo)} à ${eur(hi)} la nuit`, known.length < 60 ? ` · ${60 - known.length} nuit(s) sans prix` : ''),
          h('div', { class: 'strip' }, nights.map((n, i) => h('span', { title: `${dayShort(n)} : ${prices[i] == null ? 'sans prix' : eur(prices[i])}`, style: `height:${prices[i] == null ? 2 : height(prices[i]!)}px`, class: prices[i] == null ? 'none' : '' })))],
      h('p', { class: 'muted small' }, 'Survolez une barre pour lire le prix. Même calcul que celui du serveur au moment du paiement.'));
  }
  drawPeriods(); drawPreview();
  put(el, f, preview, h('section', {}, h('h2', {}, 'Saisons, événements, ajustements'),
    h('p', { class: 'muted small' }, 'Un ajustement en % s’applique au prix de la nuit (base ou saison), par exemple −10 % sur novembre.'), pf, list));
};

// ------------------------------------------------------------------ calendriers (iCal)
const ical: Part = async (el, ctx, pid) => {
  const feeds = await ctx.store.list('channel_feeds', { eq: { property_id: pid } });
  const links = h('div');
  const CH: Record<string, string> = { airbnb: 'Airbnb', booking: 'Booking', other: 'Autre' };
  const addF = h('form', { class: 'row wrap end' },
    field('Plateforme', select('channel', 'airbnb', Object.entries(CH))),
    field('Adresse du calendrier (.ics)', txt('url', '', { type: 'url', required: true, placeholder: 'https://…', size: 60 })),
    h('button', { type: 'submit', class: 'b' }, 'Tester puis ajouter'));
  addF.addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = values(addF);
    const btn = addF.querySelector('button')!;
    const test = await act(btn, () => ctx.store.fn<{ ok: boolean; events?: number; error?: string }>('feed_test', { url: v.url }));
    if (!test) return;
    if (!test.ok) return toast(`Calendrier illisible : ${test.error ?? 'erreur inconnue'}`, true);
    const row = await act(btn, () => ctx.store.insert('channel_feeds', { property_id: pid, channel: v.channel, url: v.url, active: true }), `Calendrier ajouté (${test.events} période(s) lue(s)).`);
    if (row) { feeds.push(row); addF.reset(); draw(); }
  });
  const list = h('div');
  function draw() {
    put(list, table(feeds, [
      { k: 'c', label: 'Plateforme', get: (f) => CH[f.channel] },
      { k: 'u', label: 'Adresse', get: (f) => h('code', { class: 'clip', title: f.url }, f.url.replace(/^https:\/\//, '').slice(0, 48) + '…') },
      { k: 's', label: 'Dernière lecture', get: (f) => (f.last_sync_at ? [stamp(f.last_sync_at), ' ', f.last_status === 'ok' ? tag(`${f.last_count ?? 0} période(s)`, 'confirmed') : tag('Erreur', 'cancelled')] : 'jamais') },
      { k: 'e', label: 'Détail', get: (f) => (f.last_status === 'error' ? h('span', { class: 'err' }, f.last_error) : '—') },
      { k: 'a', label: '', get: (f) => h('div', { class: 'row' },
        h('button', { class: 'b small', onclick: async (e: Event) => {
          e.stopPropagation();
          const r = await act(e.target as HTMLButtonElement, () => ctx.store.fn<Row>('feed_sync', { feed_id: f.id }));
          if (!r) return;
          toast(r.ok ? `Lu : ${r.events} période(s).` : `Échec : ${r.error}`, !r.ok);
          Object.assign(f, (await ctx.store.list('channel_feeds', { eq: { id: f.id } }))[0] ?? {}); draw();
        } }, 'Lire maintenant'),
        h('button', { class: 'b small', onclick: async (e: Event) => { e.stopPropagation(); if (await act(e.target as HTMLButtonElement, () => ctx.store.update('channel_feeds', { id: f.id }, { active: !f.active }))) { f.active = !f.active; draw(); } } }, f.active ? 'Suspendre' : 'Reprendre'),
        h('button', { class: 'b small danger', onclick: async (e: Event) => {
          e.stopPropagation();
          if (!(await confirmTyped({ title: 'Retirer ce calendrier', body: 'Les dates importées de cette plateforme seront libérées au prochain passage.', word: CH[f.channel].toUpperCase(), action: 'Retirer', danger: true }))) return;
          if (await act(null, () => ctx.store.remove('channel_feeds', { id: f.id }), 'Calendrier retiré.')) { feeds.splice(feeds.indexOf(f), 1); draw(); }
        } }, 'Retirer')) },
    ], { empty: 'Aucun calendrier importé. Collez l’adresse iCal fournie par Airbnb ou Booking.' }));
  }
  async function drawLinks() {
    const r = await ctx.store.fn<{ links: Record<string, string> }>('export_links', { property_id: pid }).catch((e) => ({ error: (e as Error).message }));
    if ('error' in r) return put(links, h('p', { class: 'err' }, r.error));
    put(links, h('dl', { class: 'kv' }, Object.entries(r.links).map(([k, u]) => [h('dt', {}, `Pour ${CH[k]}`),
      h('dd', { class: 'row' }, h('code', { class: 'clip' }, u), h('button', { class: 'b small', onclick: () => navigator.clipboard?.writeText(u).then(() => toast('Adresse copiée.')) }, 'Copier'))])),
    h('button', { class: 'b danger', onclick: async () => {
      if (!(await confirmTyped({ title: 'Changer les adresses d’export', body: 'Les anciennes adresses cessent de fonctionner : il faudra coller les nouvelles dans Airbnb et Booking. À faire si une adresse a fuité.', word: 'CHANGER', action: 'Changer les adresses', danger: true }))) return;
      if (await act(null, () => ctx.store.fn('regen_export', { property_id: pid }), 'Nouvelles adresses générées.')) drawLinks();
    } }, 'Changer les adresses…'));
  }
  draw(); drawLinks();
  put(el,
    h('section', {}, h('h2', {}, 'Importer (Airbnb, Booking → ici)'), h('p', { class: 'muted small' }, 'Lu toutes les 15 minutes. Une réservation qui chevauche une réservation directe est marquée « Conflit » et vous êtes prévenu.'), addF, list),
    h('section', {}, h('h2', {}, 'Exporter (ici → Airbnb, Booking)'), h('p', { class: 'muted small' }, 'Une adresse par plateforme, à coller dans « Importer un calendrier ». Chaque adresse ne publie que des dates, sans nom ni détail.'), links));
};

// ------------------------------------------------------------------ espace voyageur
const MODS: [string, string, string][] = [
  ['before_arrival', 'Avant l’arrivée', 'Formulaire : heure d’arrivée, voyageurs, plaque.'],
  ['access', 'Accès', 'Code de la serrure (un nouveau à chaque séjour avec Nuki), le jour J, dans le rayon choisi.'],
  ['guide', 'Guide', 'Wi-Fi, enceinte Bluetooth, télévision, équipements, piscine, déchets, adresses, départ.'],
  ['call', 'Appel', 'Bouton d’appel ou WhatsApp vers votre numéro.'],
  ['smart', 'Maison connectée', 'Télécommande de la télé, climatisation, lumières, piscine, portail… reliés à vos webhooks.'],
  ['inspection', 'État des lieux', 'Photos par pièce et signature, à l’arrivée et au départ.'],
  ['review', 'Avis', 'Demande d’avis après le départ (publié seulement si vous le validez).'],
];
/** Rayon d'accès : position lue sur la serrure (Nuki) ou sur ce téléphone, rayon au curseur, aperçu à l'échelle. */
function accessZone(ctx: Ctx, pid: string, p: Row) {
  let lat = p.lat as number | null, lng = p.lng as number | null;
  const radius = h('input', { type: 'range', min: 50, max: 2000, step: 10, value: p.geofence_m ?? 150, 'aria-label': 'Rayon en mètres' }) as HTMLInputElement;
  const out = h('strong', {});
  const pos = h('p', { class: 'muted small' });
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 200 200'); svg.setAttribute('class', 'zone');
  const ring = document.createElementNS(NS, 'circle'); ring.setAttribute('cx', '100'); ring.setAttribute('cy', '100'); ring.setAttribute('class', 'zone-ring');
  const dot = document.createElementNS(NS, 'circle'); dot.setAttribute('cx', '100'); dot.setAttribute('cy', '100'); dot.setAttribute('r', '4'); dot.setAttribute('class', 'zone-dot');
  const scale = document.createElementNS(NS, 'text'); scale.setAttribute('x', '8'); scale.setAttribute('y', '192'); scale.setAttribute('class', 'zone-scale');
  svg.append(ring, dot, scale);
  const draw = () => {
    const m = Number(radius.value);
    out.textContent = m >= 1000 ? `${(m / 1000).toFixed(1).replace('.', ',')} km` : `${m} m`;
    ring.setAttribute('r', String(Math.max(6, (m / 2000) * 90)));
    scale.textContent = 'cadre : 4 km de côté';
    pos.textContent = lat != null && lng != null ? `Position : ${lat.toFixed(5)}, ${lng.toFixed(5)}` : 'Position non définie : le code s’affichera sans contrôle de distance.';
  };
  radius.oninput = draw; draw();
  const save = (msg: string) => ctx.store.update('properties', { id: pid }, { lat, lng, geofence_m: Number(radius.value) }).then(() => toast(msg));
  return h('div', { class: 'zone-box' },
    h('p', { class: 'muted small' }, 'Le voyageur touche « Je suis arrivé » : son téléphone envoie sa position, le serveur compare au rayon choisi. Le code ne s’affiche que dans ce rayon.'),
    h('div', { class: 'row wrap end' }, h('label', { class: 'field' }, h('span', {}, 'Rayon'), radius), out),
    svg, pos,
    h('div', { class: 'row wrap' },
      h('button', { class: 'b', type: 'button', onclick: async (e: Event) => {
        const r = await act(e.target as HTMLButtonElement, () => ctx.store.fn<{ lat: number; lng: number }>('lock_locate', { property_id: pid }), 'Position lue sur la serrure et enregistrée.');
        if (r) { lat = r.lat; lng = r.lng; draw(); }
      } }, 'Récupérer la position de la serrure'),
      h('button', { class: 'b', type: 'button', onclick: () => {
        if (!navigator.geolocation) return toast('Position indisponible sur cet appareil.', true);
        navigator.geolocation.getCurrentPosition((g) => { lat = g.coords.latitude; lng = g.coords.longitude; draw(); toast('Position de ce téléphone prise : enregistrez le rayon.'); },
          () => toast('Autorisez la position pour ce site.', true), { enableHighAccuracy: true, timeout: 15000 });
      } }, 'Utiliser ma position (sur place)'),
      h('button', { class: 'b primary', type: 'button', onclick: async (e: Event) => { await act(e.target as HTMLButtonElement, () => save('Zone d’accès enregistrée.')); } }, 'Enregistrer le rayon')));
}

const voyageur: Part = async (el, ctx, pid) => {
  const [mods, g, lock, place] = await Promise.all([
    ctx.store.list('guest_modules', { eq: { property_id: pid } }), one(ctx, 'property_guides', pid),
    one(ctx, 'locks', pid, 'property_id, provider, device_id, label, has_backup_code, has_api_token, rotate_codes'),
    ctx.store.list('properties', { eq: { id: pid }, select: 'id, lat, lng, geofence_m' }).then((x) => x[0] ?? {}),
  ]);
  const on = (m: string) => mods.find((x) => x.module === m)?.enabled ?? false;
  const modList = h('ul', { class: 'mods' }, MODS.map(([m, l, d]) => h('li', {},
    h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: on(m), onchange: async (e: Event) => {
      const cb = e.target as HTMLInputElement; cb.disabled = true;
      try { await ctx.store.update('guest_modules', { property_id: pid, module: m }, { enabled: cb.checked }); toast(`${l} : ${cb.checked ? 'activé' : 'désactivé'}.`); }
      catch (err) { cb.checked = !cb.checked; toast((err as Error).message, true); } finally { cb.disabled = false; }
    } }), h('strong', {}, l)), h('small', {}, d))));

  const gf = h('form', { class: 'grid2' },
    field('Nom du Wi-Fi', txt('wifi_name', g.wifi_name, { maxlength: 80 })), field('Mot de passe Wi-Fi', txt('wifi_password', g.wifi_password, { maxlength: 120, autocomplete: 'off' })),
    field('Équipements', area('equipment', g.equipment, { rows: 4, maxlength: 3000 })), field('Piscine', area('pool', g.pool, { rows: 4, maxlength: 3000 })),
    field('Déchets', area('trash', g.trash, { rows: 3, maxlength: 1500 })), field('Adresses utiles', area('addresses', g.addresses, { rows: 3, maxlength: 3000 })),
    field('Départ', area('departure', g.departure, { rows: 3, maxlength: 2000 })), field('Règles de la maison', area('rules', g.rules, { rows: 3, maxlength: 3000 })),
    field('Enceinte Bluetooth : nom', txt('bt_name', g.bt_name, { maxlength: 80, placeholder: 'ex. Salon-JBL' })),
    field('Enceinte Bluetooth : code d’appairage', txt('bt_pin', g.bt_pin, { maxlength: 20, autocomplete: 'off' }), 'Montré pendant le séjour seulement.'),
    field('Télévision : mode d’emploi', area('tv_notes', g.tv_notes, { rows: 3, maxlength: 1500 }), 'Chaînes, Netflix, entrée HDMI…'),
    field('Votre téléphone (bouton d’appel)', txt('owner_phone', g.owner_phone, { type: 'tel', maxlength: 40 })),
    h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'whatsapp', checked: g.whatsapp }), 'Proposer WhatsApp'),
    submit('Enregistrer le guide'));
  saveForm(gf, (v) => ctx.store.update('property_guides', { property_id: pid }, v));

  const lf = h('form', { class: 'grid2' },
    field('Type de serrure', select('provider', lock.provider ?? 'none', [['none', 'Aucune (clés remises)'], ['nuki', 'Nuki (code de clavier par séjour)'], ['bold', 'Bold (ouverture depuis le téléphone)'], ['keybox', 'Boîte à clés (code)']])),
    field('Identifiant de la serrure', txt('device_id', lock.device_id, { maxlength: 80 }), 'Nuki : web.nuki.io → la serrure → « Smartlock ID ». Bold : réglages de la serrure.'),
    field('Indication (où est la serrure, la boîte…)', txt('label', lock.label, { maxlength: 120 })),
    h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'rotate_codes', checked: lock.rotate_codes ?? true }), 'Nouveau code pour chaque séjour (Nuki)'),
    submit('Enregistrer la serrure'));
  saveForm(lf, (v) => ctx.store.update('locks', { property_id: pid }, { ...v, rotate_codes: !!v.rotate_codes }));
  // Clé API : écrite ici, chiffrée par le serveur, jamais relue par le navigateur.
  const key = txt('token', '', { maxlength: 400, autocomplete: 'off', placeholder: lock.has_api_token ? 'enregistrée : saisir pour remplacer' : 'non enregistrée' });
  const keyRow = h('div', { class: 'row wrap end' }, field('Clé API de la serrure (Nuki : web.nuki.io → API → jeton)', key, 'Chiffrée sur le serveur ; elle ne réapparaît jamais ici.'),
    h('button', { class: 'b', onclick: async (e: Event) => {
      const v = key.value.trim();
      if (!v && !(await confirmTyped({ title: 'Retirer la clé API', body: 'Les codes par séjour ne seront plus créés.', word: 'RETIRER', action: 'Retirer', danger: true }))) return;
      if (await act(e.target as HTMLButtonElement, () => ctx.store.fn('lock_token', { property_id: pid, token: v }), v ? 'Clé enregistrée (chiffrée).' : 'Clé retirée.')) { key.value = ''; key.placeholder = v ? 'enregistrée : saisir pour remplacer' : 'non enregistrée'; }
    } }, 'Enregistrer la clé'));
  const zone = accessZone(ctx, pid, place);
  const code = txt('code', '', { maxlength: 40, autocomplete: 'off', placeholder: lock.has_backup_code ? 'défini : saisir pour remplacer' : 'non défini' });
  const backup = h('div', { class: 'row wrap end' }, field('Code de secours / boîte à clés', code, 'Chiffré sur le serveur. Montré au voyageur le jour J, près du logement.'),
    h('button', { class: 'b', onclick: async (e: Event) => {
      const v = code.value.trim();
      if (!v && !(await confirmTyped({ title: 'Effacer le code de secours', body: 'Le voyageur n’aura plus de code de secours.', word: 'EFFACER', action: 'Effacer', danger: true }))) return;
      if (await act(e.target as HTMLButtonElement, () => ctx.store.fn('set_backup_code', { property_id: pid, code: v }), v ? 'Code enregistré (chiffré).' : 'Code effacé.')) { code.value = ''; code.placeholder = v ? 'défini : saisir pour remplacer' : 'non défini'; }
    } }, 'Enregistrer le code'));

  put(el, h('section', {}, h('h2', {}, 'Modules visibles par le voyageur'), modList),
    h('section', {}, h('h2', {}, 'Serrure'), lf, keyRow, backup),
    h('section', {}, h('h2', {}, 'Zone où le code s’affiche'), zone),
    h('section', {}, h('h2', {}, 'Guide du logement'), h('p', { class: 'muted small' }, 'Une rubrique vide n’apparaît pas.'), gf));
};

// ------------------------------------------------------------------ maison connectée
const KINDS: [string, string][] = [['tv', 'Télécommande télé'], ['climate', 'Climatisation / chauffage'], ['light', 'Lumières'], ['pool', 'Piscine / spa'], ['gate', 'Portail / garage'], ['music', 'Musique'], ['other', 'Autre']];
const actions: Part = async (el, ctx, pid) => {
  const rows = await ctx.store.list('smart_actions', { eq: { property_id: pid }, order: ['position', true], select: 'id, property_id, label, method, kind, enabled, max_per_day, position' });
  const f = h('form', { class: 'row wrap end' },
    field('Module', select('kind', 'tv', KINDS)),
    field('Libellé du bouton', txt('label', '', { required: true, minlength: 2, maxlength: 60, placeholder: 'Volume +' })),
    field('Méthode', select('method', 'POST', [['POST', 'POST'], ['GET', 'GET']])),
    field('Adresse du webhook', txt('url', '', { type: 'url', required: true, placeholder: 'https://…', size: 48 })),
    field('Jeton (facultatif)', txt('token', '', { autocomplete: 'off', maxlength: 500 })),
    h('button', { type: 'submit', class: 'b' }, 'Ajouter'));
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (await act(f.querySelector('button'), () => ctx.store.fn('smart_create', { property_id: pid, ...values(f) }), 'Commande ajoutée (adresse et jeton chiffrés).')) actions(el, ctx, pid);
  });
  put(el, h('p', { class: 'muted small' }, 'Chaque bouton est rangé dans son module : la page du voyageur affiche une télécommande pour la télé, un panneau pour la climatisation, les lumières, la piscine, le portail, la musique. Le serveur appelle l’adresse (Home Assistant, Shelly, Tuya, IFTTT…), jamais le téléphone du voyageur. L’adresse et le jeton sont chiffrés et ne réapparaissent pas ici.'),
    h('p', { class: 'muted small' }, 'Télé avec Home Assistant : une automatisation « webhook » par bouton (marche, volume +, volume −, muet, chaîne +, chaîne −, Netflix…), puis collez ici l’adresse https://…/api/webhook/<id>. Wi-Fi et enceinte Bluetooth : onglet Espace voyageur, rubrique Guide.'), f,
    table(rows, [
      { k: 'k', label: 'Module', get: (r) => KINDS.find(([k]) => k === r.kind)?.[1] ?? 'Autre' },
      { k: 'l', label: 'Bouton', get: (r) => r.label },
      { k: 'm', label: 'Méthode', get: (r) => r.method },
      { k: 'q', label: 'Max / jour', num: true, get: (r) => r.max_per_day },
      { k: 'e', label: 'État', get: (r) => (r.enabled ? tag('Actif', 'confirmed') : tag('Suspendu', 'expired')) },
      { k: 'a', label: '', get: (r) => h('div', { class: 'row' },
        h('button', { class: 'b small', onclick: async (e: Event) => { const x = await act(e.target as HTMLButtonElement, () => ctx.store.fn<{ ok: boolean; status?: number; error?: string }>('smart_test', { id: r.id })); if (x) toast(x.status ? `Réponse du webhook : ${x.status}.` : `Échec : ${x.error}`, !x.ok); } }, 'Tester'),
        h('button', { class: 'b small', onclick: async (e: Event) => { if (await act(e.target as HTMLButtonElement, () => ctx.store.update('smart_actions', { id: r.id }, { enabled: !r.enabled }))) actions(el, ctx, pid); } }, r.enabled ? 'Suspendre' : 'Activer'),
        h('button', { class: 'b small danger', onclick: async (e: Event) => { if (await act(e.target as HTMLButtonElement, () => ctx.store.remove('smart_actions', { id: r.id }), 'Action supprimée.')) actions(el, ctx, pid); } }, 'Supprimer')) },
    ], { empty: 'Aucune commande connectée.' }));
};

// ------------------------------------------------------------------ photos
const photos: Part = async (el, ctx, pid) => {
  const rows = await ctx.store.list('property_photos', { eq: { property_id: pid }, order: ['position', true] });
  const input = h('input', { type: 'file', accept: 'image/jpeg,image/webp,image/png', multiple: true }) as HTMLInputElement;
  input.onchange = async () => {
    for (const file of Array.from(input.files ?? [])) {
      try {
        const blob = await toWebp(file);
        const path = `${pid}/${crypto.randomUUID().slice(0, 12)}.webp`;
        await ctx.store.upload('photos', path, blob.data);
        await ctx.store.insert('property_photos', { property_id: pid, path, position: rows.length, width: blob.w, height: blob.h, is_cover: rows.length === 0 });
        rows.push({});
        toast(`${file.name} ajoutée.`);
      } catch (e) { toast(`${file.name} : ${(e as Error).message}`, true); }
    }
    photos(el, ctx, pid);
  };
  put(el, h('div', { class: 'row' }, h('label', { class: 'b' }, 'Ajouter des photos', input)),
    h('p', { class: 'muted small' }, 'Converties en WebP (2400 px max) avant l’envoi. Les données de localisation de l’appareil photo sont supprimées par la conversion.'),
    rows.length ? h('ul', { class: 'photos' }, rows.map((r, i) => {
      const altF = txt('alt_fr', r.alt_fr, { maxlength: 200, placeholder: 'Description (FR)' });
      const altE = txt('alt_en', r.alt_en, { maxlength: 200, placeholder: 'Description (EN)' });
      return h('li', {},
        h('img', { src: ctx.store.publicUrl('photos', r.path), alt: r.alt_fr || '', loading: 'lazy', width: 240, height: 160 }),
        altF, altE,
        h('div', { class: 'row wrap' },
          h('button', { class: 'b small', onclick: async (e: Event) => { if (await act(e.target as HTMLButtonElement, () => ctx.store.update('property_photos', { id: r.id }, { alt_fr: altF.value.trim(), alt_en: altE.value.trim() }), 'Description enregistrée.')) return; } }, 'Enregistrer'),
          r.is_cover ? tag('Couverture', 'confirmed') : h('button', { class: 'b small', onclick: async (e: Event) => {
            const b = e.target as HTMLButtonElement;
            if (await act(b, async () => { for (const x of rows) if (x.is_cover) await ctx.store.update('property_photos', { id: x.id }, { is_cover: false }); await ctx.store.update('property_photos', { id: r.id }, { is_cover: true }); })) photos(el, ctx, pid);
          } }, 'Couverture'),
          i > 0 && h('button', { class: 'b small', 'aria-label': 'Avancer', onclick: async (e: Event) => {
            const prev = rows[i - 1];
            if (await act(e.target as HTMLButtonElement, async () => { await ctx.store.update('property_photos', { id: r.id }, { position: i - 1 }); await ctx.store.update('property_photos', { id: prev.id }, { position: i }); })) photos(el, ctx, pid);
          } }, '←'),
          h('button', { class: 'b small danger', onclick: async (e: Event) => { if (await act(e.target as HTMLButtonElement, () => ctx.store.remove('property_photos', { id: r.id }), 'Photo retirée.')) photos(el, ctx, pid); } }, 'Retirer')));
    })) : h('p', { class: 'empty' }, ctx.store.demo ? 'Démo : l’envoi de photos a besoin du stockage Supabase.' : 'Aucune photo. La vitrine affiche alors les rendus de la maquette.'));
};

/** Redimensionne et réencode en WebP dans le navigateur (supprime les métadonnées EXIF au passage). */
async function toWebp(file: File): Promise<{ data: Blob; w: number; h: number }> {
  if (file.size > 25e6) throw new Error('fichier trop lourd (25 Mo max).');
  const img = await createImageBitmap(file);
  const k = Math.min(1, 2400 / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  const data = await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('conversion impossible'))), 'image/webp', 0.85));
  return { data, w: c.width, h: c.height };
}
