// Page d'un logement : un bandeau image, les faits saisis par le propriétaire,
// le calendrier et la réservation. Le prix affiché vient toujours du serveur.
import './styles/base.css';
import './styles/home.css';
import './styles/pages.css';
import { api, ApiError, DEMO, idempotencyKeyFor, type Catalog, type Property, type QuoteResult } from './lib/api.ts';
import { $, h, put, siteRoot } from './lib/dom.ts';
import { chrome, fancyTitle } from './lib/chrome.ts';
import { eur, field, L, lang, longDate, name, t } from './lib/i18n.ts';
import { revealLines, smoothScroll } from './lib/motion.ts';
import { calendar } from './lib/calendar.ts';
import { VILLA_PHOTOS } from './lib/photos.ts';

chrome();
const root = siteRoot();
const main = $('#main');
const id = new URLSearchParams(location.search).get('id') ?? '';

api.catalog().then((cat) => {
  const p = cat.properties.find((x) => x.id === id);
  if (!p) return notFound();
  document.title = `${name(p)} · La Duranne`;
  render(p, cat);
  smoothScroll();
  if (location.hash === '#reserver') requestAnimationFrame(() => $('#reserver')?.scrollIntoView());
}).catch(() => put(main, h('section', { class: 'state' }, h('p', { class: 'err' }, L('Le site ne répond pas. Réessayez dans un instant.', 'The site is not responding. Please try again shortly.')))));

function notFound() {
  put(main, h('section', { class: 'state' },
    h('h1', { class: 'title' }, h('span', { class: 'l' }, h('span', { class: 'serif' }, L('Introuvable', 'Not found')))),
    h('a', { href: root }, L('Retour à l’accueil', 'Back to the home page'))));
}

/** Galerie des photos réelles : vignettes légères, agrandissement plein écran (flèches, glisser, Échap). */
function realGallery() {
  const src = (f: string, small = false) => `${root}photos/villa/${f}${small ? '-s' : ''}.webp`;
  const cap = (i: number) => (lang === 'en' ? VILLA_PHOTOS[i].en : VILLA_PHOTOS[i].fr);
  const big = h('img', { class: 'lb-img', alt: '' }) as HTMLImageElement;
  const caption = h('p', { class: 'lb-cap' });
  let cur = 0;
  const show = (i: number) => {
    cur = (i + VILLA_PHOTOS.length) % VILLA_PHOTOS.length;
    const ph = VILLA_PHOTOS[cur];
    big.src = src(ph.f); big.width = ph.w; big.height = ph.h; big.alt = cap(cur);
    caption.textContent = `${cap(cur)} · ${cur + 1} / ${VILLA_PHOTOS.length}`;
  };
  const dlg = h('dialog', { class: 'lb', 'aria-label': L('Photos de la villa', 'Photos of the villa') },
    h('button', { class: 'lb-x', type: 'button', 'aria-label': L('Fermer', 'Close'), onclick: () => dlg.close() }, '×'),
    h('button', { class: 'lb-p', type: 'button', 'aria-label': L('Photo précédente', 'Previous photo'), onclick: () => show(cur - 1) }, '‹'),
    big,
    h('button', { class: 'lb-n', type: 'button', 'aria-label': L('Photo suivante', 'Next photo'), onclick: () => show(cur + 1) }, '›'),
    caption) as HTMLDialogElement;
  dlg.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') show(cur - 1); if (e.key === 'ArrowRight') show(cur + 1); });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  let x0 = 0;
  big.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  big.addEventListener('touchend', (e) => { const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) show(cur + (dx < 0 ? 1 : -1)); });
  return h('section', { class: 'photos', 'aria-label': L('Photos de la villa', 'Photos of the villa') },
    h('p', { class: 'kicker' }, L(`${VILLA_PHOTOS.length} photos de la maison`, `${VILLA_PHOTOS.length} photos of the house`)),
    h('div', { class: 'ph-grid' }, VILLA_PHOTOS.map((ph, i) => h('button', { class: 'ph', type: 'button', 'aria-label': cap(i), onclick: () => { show(i); dlg.showModal(); } },
      h('img', { src: src(ph.f, true), alt: cap(i), loading: i < 6 ? 'eager' : 'lazy', width: Math.round(ph.w * 0.4), height: Math.round(ph.h * 0.4) })))),
    dlg);
}

function render(p: Property, cat: Catalog) {
  const photos = cat.photos.filter((x) => x.property_id === p.id);
  const reviews = cat.reviews.filter((x) => x.property_id === p.id);
  const isVilla = p.id === 'villa';
  const cover = photos.find((x) => x.is_cover) ?? photos[0];
  const real = isVilla && !photos.length;               // photos réelles livrées avec le site, tant que la console n'en a pas
  const img = cover ? api.photoUrl(cover.path) : real ? `${root}photos/villa/01.webp` : null;
  const title = h('h1', { class: 'title' }, h('span', { class: 'l' }));
  fancyTitle(title.firstElementChild as HTMLElement, name(p));
  const line = field(p, 'line') || (isVilla ? t.villa_line : '');
  const head = h('section', { class: `p-head${img ? '' : ' plain'}` },
    img && h('img', { class: 'p-cover', src: img, alt: '', width: 2400, height: 1350, fetchpriority: 'high' }),
    h('div', { class: 'p-veil', 'aria-hidden': 'true' }),
    h('div', { class: 'p-text' },
      h('p', { class: 'kicker' }, p.district || t.place),
      title,
      line && h('p', { class: 'line' }, line)),
    null);

  const facts = ([
    [L('Voyageurs', 'Guests'), p.capacity], [L('Chambres', 'Bedrooms'), p.bedrooms], [L('Salles de bain', 'Bathrooms'), p.bathrooms],
    [L('Surface', 'Floor area'), p.surface_m2 != null ? `${p.surface_m2} m²` : null],
  ] as [string, unknown][]).filter(([, v]) => v != null && v !== '');
  const amen = lang === 'en' && p.amenities_en.length ? p.amenities_en : p.amenities_fr;

  put(main, 
    head,
    photos.length ? h('section', { class: 'gallery', 'aria-label': L('Photos', 'Photos') },
      photos.map((ph) => h('figure', {}, h('img', { src: api.photoUrl(ph.path), alt: (lang === 'en' && ph.alt_en) || ph.alt_fr, loading: 'lazy', width: ph.width ?? undefined, height: ph.height ?? undefined }))))
      : real ? realGallery() : null,
    facts.length ? h('dl', { class: 'facts' }, facts.map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, String(v))))) : null,
    field(p, 'description') ? h('p', { class: 'prose' }, field(p, 'description')) : null,
    amen.length ? h('ul', { class: 'amen', 'aria-label': L('Équipements', 'Amenities') }, amen.map((a) => h('li', {}, a))) : null,
    reviews.length ? h('section', { class: 'reviews', 'aria-label': L('Avis', 'Reviews') }, reviews.map((r) => h('figure', {},
      h('blockquote', {}, r.text || '—'),
      h('footer', { class: 'label' }, `${r.author_name} · ${r.rating}/5 · ${sourceName(r.source)}`)))) : null,
    booking(p, cat),
  );
  revealLines($('.p-head .title'), { trigger: null, delay: .15 });
  if (!isVilla && !img) head.style.setProperty('--u-color', p.color);
}

const sourceName = (s: string) => ({ site: L('séjour réservé ici', 'stay booked here'), airbnb: 'Airbnb', booking: 'Booking.com', google: 'Google', other: L('autre', 'other') }[s] ?? s);

// ------------------------------------------------------------------ réservation
function booking(p: Property, cat: Catalog) {
  let range: { check_in: string; check_out: string } | null = null;
  let last: QuoteResult | null = null;
  const adults = h('input', { type: 'number', min: 1, max: p.capacity ?? 20, value: 2, inputmode: 'numeric', name: 'adults' }) as HTMLInputElement;
  const children = h('input', { type: 'number', min: 0, max: 20, value: 0, inputmode: 'numeric', name: 'children' }) as HTMLInputElement;
  const summary = h('div', { class: 'panel', 'aria-live': 'polite' }, h('p', { class: 'note' }, L('Choisissez une date d’arrivée puis une date de départ.', 'Choose an arrival date, then a departure date.')));
  const form = h('form', { class: 'panel', novalidate: true, hidden: true });
  const cal = calendar(p.id, { months: innerWidth < 760 ? 1 : 2, select: (r) => { range = r; refresh(); } });

  async function refresh() {
    form.hidden = true;
    if (!range) { summary.replaceChildren(h('p', { class: 'note' }, L('Choisissez une date d’arrivée puis une date de départ.', 'Choose an arrival date, then a departure date.'))); return; }
    summary.replaceChildren(h('p', { class: 'note' }, L('Calcul…', 'Calculating…')));
    try {
      last = await api.quote({ property_id: p.id, ...range, adults: Number(adults.value) || 1, children: Number(children.value) || 0 });
      put(summary, ...quoteView(last, range));
      form.hidden = !last.available || (last.error && last.error.code !== 'no_price') || false;
      if (!form.hidden) buildForm();
    } catch (e) { summary.replaceChildren(h('p', { class: 'err' }, (e as Error).message)); }
  }
  adults.addEventListener('change', refresh); children.addEventListener('change', refresh);

  function buildForm() {
    // Le formulaire est reconstruit à chaque nouveau devis (dates, adultes, enfants) :
    // on garde ce que le voyageur a déjà saisi.
    const prev = form.elements.length ? new FormData(form) : null;
    const pay = last?.payment === 'stripe' && last.quote;
    const err = h('p', { class: 'err', role: 'alert' });
    const submit = h('button', { class: 'btn', type: 'submit' }, pay ? L('Payer et réserver', 'Pay and book') : L('Envoyer la demande', 'Send the request')) as HTMLButtonElement;
    const policy = (lang === 'en' ? cat.policy?.cancellation_en : cat.policy?.cancellation_fr) || null;
    put(form, 
      h('label', { class: 'field' }, h('span', {}, L('Nom et prénom', 'Full name')), h('input', { name: 'guest_name', autocomplete: 'name', required: true, maxlength: 120 })),
      h('div', { class: 'row2' },
        h('label', { class: 'field' }, h('span', {}, 'E-mail'), h('input', { name: 'guest_email', type: 'email', autocomplete: 'email', required: true, maxlength: 160 })),
        h('label', { class: 'field' }, h('span', {}, L('Téléphone', 'Phone')), h('input', { name: 'guest_phone', type: 'tel', autocomplete: 'tel', required: true, maxlength: 40 }))),
      h('label', { class: 'field' }, h('span', {}, L('Message (facultatif)', 'Message (optional)')), h('textarea', { name: 'message', maxlength: 1500 })),
      h('label', { class: 'hp', 'aria-hidden': 'true' }, 'Website', h('input', { name: 'website', tabindex: -1, autocomplete: 'off' })),
      policy && h('p', { class: 'note' }, policy),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'accept_terms', required: true }),
        h('span', {}, L('J’accepte les ', 'I accept the '), h('a', { href: `${root}conditions/`, target: '_blank' }, L('conditions de location', 'rental terms')), '.')),
      err, submit,
      pay ? h('p', { class: 'note' }, L('Paiement sécurisé par Stripe. Les dates sont retenues 35 minutes pendant le paiement.', 'Secure payment by Stripe. Dates are held for 35 minutes during payment.'))
        : h('p', { class: 'note' }, L('Rien n’est prélevé : le propriétaire confirme votre demande par e-mail.', 'Nothing is charged: the owner confirms your request by e-mail.')),
    );
    if (prev) for (const [k, v] of prev) {
      const el = form.elements.namedItem(k);
      if (el instanceof HTMLInputElement && el.type === 'checkbox') el.checked = v === 'on';
      else if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) el.value = String(v);
    }
    // Une erreur affichée disparaît dès que le voyageur corrige un champ.
    form.oninput = () => { err.textContent = ''; };
    form.onsubmit = async (e) => {
      e.preventDefault();
      if (!range || submit.disabled) return;
      const fd = new FormData(form);
      const body = {
        property_id: p.id, ...range, adults: Number(adults.value) || 1, children: Number(children.value) || 0,
        guest_name: String(fd.get('guest_name') ?? ''), guest_email: String(fd.get('guest_email') ?? ''), guest_phone: String(fd.get('guest_phone') ?? ''),
        message: String(fd.get('message') ?? ''), accept_terms: fd.get('accept_terms') === 'on', lang, website: String(fd.get('website') ?? ''),
      };
      // Même contenu = même clé : un double clic ou un rechargement ne crée jamais deux réservations.
      const key = idempotencyKeyFor(JSON.stringify(body));
      submit.disabled = true; err.textContent = '';
      try {
        const r = await api.create({ ...body, idempotency_key: key });
        location.assign(r.mode === 'redirect' ? r.url : r.status_url);
      } catch (x) {
        err.textContent = x instanceof ApiError ? x.message : L('Erreur inattendue.', 'Unexpected error.');
        submit.disabled = false;
        if (x instanceof ApiError && x.status === 409) cal.reload();
      }
    };
  }

  return h('section', { class: 'book', id: 'reserver', 'aria-labelledby': 'book-t' },
    h('div', {}, h('h2', { id: 'book-t' }, t.book_t), cal.el),
    h('div', { class: 'panel' },
      DEMO && h('p', { class: 'note' }, L('Démo : la demande reste dans ce navigateur. Aucun e-mail, aucun paiement.', 'Demo: the request stays in this browser. No e-mail, no payment.')),
      h('div', { class: 'row2' },
        h('label', { class: 'field' }, h('span', {}, L('Adultes', 'Adults')), adults),
        h('label', { class: 'field' }, h('span', {}, L('Enfants', 'Children')), children)),
      summary, form));
}

function quoteView(r: QuoteResult, range: { check_in: string; check_out: string }): (Node | string)[] {
  const dates = h('p', { class: 'label' }, `${longDate(range.check_in)} → ${longDate(range.check_out)}`);
  if (!r.available) return [dates, h('p', { class: 'err' }, L('Ces dates ne sont plus libres.', 'These dates are no longer available.'))];
  if (r.error?.code === 'min_nights') return [dates, h('p', { class: 'err' }, L(`Séjour minimum : ${r.error.min} nuits.`, `Minimum stay: ${r.error.min} nights.`))];
  if (r.error?.code === 'max_nights') return [dates, h('p', { class: 'err' }, L(`Séjour maximum : ${r.error.max} nuits.`, `Maximum stay: ${r.error.max} nights.`))];
  if (!r.quote) return [dates, h('p', { class: 'note' }, L('Le tarif de ces dates n’est pas encore publié : envoyez une demande, le propriétaire vous répond avec son prix.',
    'The rate for these dates is not published yet: send a request and the owner will reply with a price.'))];
  const q = r.quote;
  return [dates, h('div', { class: 'quote' },
    q.lines.map((l) => h('div', {}, h('span', {}, `${t.nights(l.nights)} × ${eur(l.unit)}`), h('span', {}, eur(l.nights * l.unit)))),
    q.cleaning_fee > 0 && h('div', {}, h('span', {}, L('Ménage', 'Cleaning')), h('span', {}, eur(q.cleaning_fee))),
    q.tourist_tax > 0 && h('div', {}, h('span', {}, L('Taxe de séjour', 'Tourist tax')), h('span', {}, eur(q.tourist_tax))),
    h('div', { class: 'total' }, h('span', {}, 'Total'), h('span', {}, eur(q.total))),
    q.balance > 0 && h('div', { class: 'now' }, h('span', {}, L('À payer maintenant', 'Due now')), h('span', {}, eur(q.due_now))),
    q.balance > 0 && q.balance_due_date && h('p', { class: 'note' }, L(`Solde de ${eur(q.balance)} le ${longDate(q.balance_due_date)}, lien envoyé par e-mail.`, `Balance of ${eur(q.balance)} on ${longDate(q.balance_due_date)}, link sent by e-mail.`)))];
}
