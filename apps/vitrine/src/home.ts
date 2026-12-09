// Accueil : la visite en 3D (du ciel au séjour), puis les logements et les disponibilités.
import './styles/base.css';
import './styles/home.css';
import { api, type Catalog, type Property } from './lib/api.ts';
import { $, $$, h, reducedMotion, siteRoot } from './lib/dom.ts';
import { eur, field, name, t } from './lib/i18n.ts';
import { gsap, ScrollTrigger, smoothScroll } from './lib/motion.ts';
import { calendar } from './lib/calendar.ts';
import { chrome, fancyTitle } from './lib/chrome.ts';

const root = siteRoot();
chrome();

// ------------------------------------------------------------------ la visite
const tour = $('.tour');
const canvas = $<HTMLCanvasElement>('.scene');
canvas.setAttribute('aria-label', t.tour_alt);
const chapters = $$('.ch');
const bar = $('.progress i');
const still = reducedMotion();

/** Chapitres de texte : chacun apparaît sur sa plage de défilement. */
function showChapters(p: number) {
  for (const c of chapters) {
    const a = Number(c.dataset.from), b = Number(c.dataset.to);
    c.classList.toggle('on', p >= a && p < b);
  }
  bar.style.transform = `scaleY(${p})`;
  tour.classList.toggle('moved', p > 0.02);
}

async function startTour() {
  const { webglAvailable, stage } = await import('./lib/stage.ts');
  if (still || !webglAvailable()) return fallback();
  let s;
  try { s = stage(canvas, fallback); } catch { return fallback(); }
  tour.classList.add('live');
  ScrollTrigger.create({
    trigger: tour, start: 'top top', end: 'bottom bottom',
    onUpdate: (st) => { s.setProgress(st.progress); showChapters(st.progress); },
  });
  showChapters(0);
}

/** Sans WebGL ou en mouvement réduit : une image fixe et les chapitres les uns sous les autres. */
function fallback() {
  tour.classList.remove('live');
  tour.classList.add('static');
  for (const c of chapters) c.classList.add('on');
}

// ------------------------------------------------------------------ logements et disponibilités
function build(cat: Catalog | null) {
  const props = cat?.properties ?? [];
  const cover = (p: Property) => cat?.photos.find((x) => x.property_id === p.id && x.is_cover) ?? cat?.photos.find((x) => x.property_id === p.id);
  const list = $('.stay-list');
  props.forEach((p, i) => {
    const photo = cover(p)?.path;
    const img = photo ? api.photoUrl(photo) : p.id === 'villa' ? `${root}renders/nuit/facade.webp` : null;
    const facts = ([[p.capacity, t.guests], [p.bedrooms, t.bedrooms], [p.surface_m2 != null ? `${p.surface_m2} m²` : null, '']] as [unknown, string][])
      .filter(([v]) => v != null && v !== '').map(([v, l]) => `${v}${l ? ' ' + l : ''}`);
    const title = h('h3', { class: 'title title-s' }, h('span', { class: 'l' }));
    fancyTitle(title.firstElementChild as HTMLElement, name(p));
    list.append(h('article', { class: `stay${img ? '' : ' no-img'}` },
      h('a', { class: 'stay-media', href: `${root}logement/?id=${encodeURIComponent(p.id)}`, 'aria-label': name(p) },
        img ? h('img', { src: img, alt: '', loading: 'lazy', decoding: 'async', width: 2400, height: 1350 }) : h('span', { class: 'stay-no' }, String(i + 1).padStart(2, '0')),
        !photo && img && h('small', { class: 'synth' }, t.synth)),
      h('div', { class: 'stay-text' },
        h('p', { class: 'kicker' }, h('span', { class: 'no' }, String(i + 1).padStart(2, '0')), ' ', p.district || t.place),
        title,
        (field(p, 'line') || (p.id === 'villa' ? t.villa_line : p.id === 'appartement' ? t.apt_line : '')) && h('p', { class: 'line' }, field(p, 'line') || (p.id === 'villa' ? t.villa_line : t.apt_line)),
        facts.length ? h('p', { class: 'facts-line' }, facts.join(' · ')) : null,
        p.price_from != null && h('p', { class: 'price' }, t.from, ' ', h('b', {}, eur(p.price_from)), ' ', t.per_night),
        h('div', { class: 'actions' },
          h('a', { class: 'btn', href: `${root}logement/?id=${encodeURIComponent(p.id)}` }, t.discover),
          h('a', { class: 'btn btn-line', href: `${root}logement/?id=${encodeURIComponent(p.id)}#reserver` }, t.book_t)))));
  });

  const books = $('.book-list');
  for (const p of props) {
    const cal = calendar(p.id, { months: innerWidth < 760 ? 1 : 2 });
    books.append(h('article', { class: 'cal-card' },
      h('div', { class: 'cal-card-head' },
        h('h3', {}, name(p)),
        h('a', { class: 'btn btn-gold', href: `${root}logement/?id=${encodeURIComponent(p.id)}#reserver` }, t.book_t)),
      cal.el));
  }

  if (!still) {
    for (const el of $$('.stay')) {
      gsap.from(el.querySelector('.stay-text'), { y: 40, opacity: 0, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 75%', once: true } });
      const img = el.querySelector('.stay-media img');
      if (img) gsap.fromTo(img, { scale: 1.12 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true } });
    }
  }
  ScrollTrigger.refresh();
}

smoothScroll();
api.catalog().catch(() => null).then(build);
startTour();
