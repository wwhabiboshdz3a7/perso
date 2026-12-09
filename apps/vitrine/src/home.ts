// Accueil : chargeur → ouverture → un univers par logement → le lieu → réserver.
import './styles/base.css';
import './styles/home.css';
import { api, type Catalog, type Property } from './lib/api.ts';
import { $, $$, h, reducedMotion, siteRoot } from './lib/dom.ts';
import { field, lang, name, eur, t } from './lib/i18n.ts';
import { gsap, revealLines, ScrollTrigger, smoothScroll } from './lib/motion.ts';
import { ink as makeInk } from './lib/ink.ts';
import { frameUrls, preload, sequence } from './lib/sequence.ts';
import { calendar } from './lib/calendar.ts';
import { chrome } from './lib/chrome.ts';

const root = siteRoot();
const still = reducedMotion();
chrome();
const ink = makeInk();

// ------------------------------------------------------------------ 0. chargement réel
const HERO_FRAMES = 19;                                    // 0° → 90°, une image tous les 5°
const needle = $('.needle');
let loaded = 0;
const total = HERO_FRAMES * 2;
const progress = () => { loaded++; gsap.to(needle, { rotate: 180 + (loaded / total) * 360, duration: .35, ease: 'power2.out', overwrite: true }); };
const model = preload(still ? [] : frameUrls(root, 'turn', HERO_FRAMES), progress);
const shadow = preload(still ? [] : frameUrls(root, 'shadow', HERO_FRAMES), progress);
const catalog = api.catalog().catch(() => null);

Promise.all([model.done, shadow.done, catalog, document.fonts.ready]).then(([, , cat]) => {
  build(cat);
  const lenis = smoothScroll();
  lenis?.stop();
  intro(() => lenis?.start());
});

// ------------------------------------------------------------------ construction depuis la base
function build(cat: Catalog | null) {
  const host = $('.universes');
  const props = cat?.properties ?? [];
  const cover = (p: Property) => cat?.photos.find((x) => x.property_id === p.id && x.is_cover) ?? cat?.photos.find((x) => x.property_id === p.id);
  let prev = getComputedStyle(document.documentElement).getPropertyValue('--chalk').trim();
  for (const p of props) {
    if (p.id === 'villa') { host.append(villaUniverse(p, cover(p)?.path), poolUniverse(p)); prev = '#0D2A2E'; }
    else { host.append(letterUniverse(p, prev, cover(p)?.path)); prev = p.color; }
  }
  $('.u-lieu .shutter-a').style.background = $('.u-lieu .shutter-b').style.background = prev;
  bookList(props);

  // séquences : ouverture et lieu
  if (!still) {
    const seqModel = sequence($<HTMLCanvasElement>('.object-model'), model.images);
    const seqShadow = sequence($<HTMLCanvasElement>('.object-shadow'), shadow.images);
    seqModel.draw(0); seqShadow.draw(0);
    const dusk = preload(frameUrls(root, 'dusk', 24));
    const seqDusk = sequence($<HTMLCanvasElement>('.u-lieu .dusk'), dusk.images, 'cover');
    dusk.images[0].addEventListener('load', () => seqDusk.draw(0), { once: true });
    // Les épinglages se créent dans l'ordre de la page (sinon les positions se décalent).
    openScroll(seqModel.draw, seqShadow.draw);
    villaScroll(); poolScroll(); letterScroll();
    lieuScroll(seqDusk.draw);
    bookScroll();
  }
  $$('[data-ink]').forEach((s) => ScrollTrigger.create({
    trigger: s, start: 'top 55%', end: 'bottom 55%',
    onToggle: (self) => self.isActive && ink.color(s.dataset.ink!, (s.dataset.blend as 'multiply' | 'screen') ?? 'multiply'),
  }));
  ink.color('#14181B', 'multiply');
  ScrollTrigger.refresh();
}

function title(text: string, cls = 'serif', tag: 'h2' | 'h1' = 'h2') {
  return h(tag, { class: 'title' }, h('span', { class: 'l' }, h('span', { class: cls }, text)));
}

function villaUniverse(p: Property, photo?: string) {
  const back = photo ? api.photoUrl(photo) : `${root}renders/still/villa-back.webp`;
  return h('section', { class: 'u u-villa', 'data-ink': '#8A5A3C', 'data-blend': 'multiply', 'aria-label': name(p) },
    h('div', { class: 'u-stage' },
      h('div', { class: 'frame' },
        h('img', { class: 'back', src: back, alt: '', loading: 'lazy', decoding: 'async' }),
        !photo && h('img', { class: 'front', src: `${root}renders/still/villa-front.webp`, alt: '', loading: 'lazy', decoding: 'async' }),
        h('div', { class: 'veil' })),
      title(name(p)),
      h('p', { class: 'line' }, field(p, 'line') || t.villa_line),
      !photo && h('small', { class: 'synth' }, t.synth)));
}

function poolUniverse(p: Property) {
  return h('section', { class: 'u u-pool', 'data-ink': '#E2A55B', 'data-blend': 'screen', 'aria-label': `${name(p)}. ${t.pool_line}` },
    h('div', { class: 'u-stage' },
      h('div', { class: 'water' }, h('div', { class: 'zoom' }, h('img', { src: `${root}renders/still/crepuscule.webp`, alt: '', loading: 'lazy', decoding: 'async' }))),
      h('div', { class: 'tide' }),
      h('h2', { class: 'title' },
        h('span', { class: 'l' }, h('span', { class: 'serif' }, lang === 'en' ? 'The' : 'Le')),
        h('span', { class: 'l' }, h('span', { class: 'sans' }, lang === 'en' ? 'pool' : 'bassin'))),
      h('p', { class: 'line' }, t.pool_line),
      h('small', { class: 'synth' }, t.synth)));
}

const SVG = 'http://www.w3.org/2000/svg';
function svg(tag: string, attrs: Record<string, string>, ...kids: Element[]) {
  const e = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  e.append(...kids);
  return e;
}

/** L'univers s'ouvre par une lettre de son nom : elle troue l'écran précédent puis s'agrandit jusqu'au plein cadre. */
function letterUniverse(p: Property, prevColor: string, photo?: string) {
  const n = name(p);
  const letter = (n.replace(/^(L[’']|La |Le |Les |The )/i, '')[0] ?? n[0]).toLowerCase();
  const id = `m-${p.id}`;
  const glyph = svg('text', { x: '500', y: '640', 'text-anchor': 'middle', 'font-size': '620', fill: '#000', class: 'glyph',
    'font-family': 'Fraunces Variable, Georgia, serif', 'font-style': 'italic', 'font-weight': '300' });
  glyph.textContent = letter;
  const mask = svg('svg', { class: 'letter-mask', viewBox: '0 0 1000 1000', preserveAspectRatio: 'xMidYMid slice', 'aria-hidden': 'true' },
    svg('defs', {}, svg('mask', { id, maskUnits: 'userSpaceOnUse', x: '-5000', y: '-5000', width: '11000', height: '11000' },
      svg('rect', { x: '-5000', y: '-5000', width: '11000', height: '11000', fill: '#fff' }), glyph)),
    svg('rect', { x: '-5000', y: '-5000', width: '11000', height: '11000', fill: prevColor, mask: `url(#${id})` }));
  const s = h('section', { class: 'u u-letter', 'data-ink': '#F3F0EA', 'data-blend': 'screen', 'aria-label': n },
    h('div', { class: 'u-stage' },
      photo && h('div', { class: 'window' }, h('img', { src: api.photoUrl(photo), alt: '', loading: 'lazy' })),
      title(n),
      h('p', { class: 'line' }, field(p, 'line') || (p.id === 'appartement' ? t.apt_line : '')),
      h('a', { class: 'go', href: `${root}logement/?id=${encodeURIComponent(p.id)}` }, t.see)),
    mask);
  s.style.setProperty('--u-color', p.color);
  return s;
}

function bookList(props: Property[]) {
  const list = $('.book-list');
  for (const p of props) {
    const cal = calendar(p.id, { months: innerWidth < 760 ? 1 : 2 });
    list.append(h('article', { class: 'stay' },
      h('div', {},
        h('h3', {}, name(p)),
        p.price_from != null && h('p', { class: 'price' }, t.from, h('b', {}, eur(p.price_from)), t.per_night)),
      h('div', { class: 'actions' }, h('a', { class: 'btn', href: `${root}logement/?id=${encodeURIComponent(p.id)}#reserver` }, t.book_t)),
      cal.el));
  }
}

// ------------------------------------------------------------------ mouvements
function intro(done: () => void) {
  const loader = $('.loader');
  document.body.classList.remove('is-loading');
  // L'ouverture complète (cadran, iris) ne se joue qu'à la première visite de la session : ensuite, on entre directement.
  const quick = still || sessionStorage.getItem('intro-vue') === '1';
  sessionStorage.setItem('intro-vue', '1');
  revealLines($('.u-open .title'), { delay: quick ? 0 : .5, trigger: null });
  if (quick) { gsap.to(loader, { opacity: 0, duration: .2, onComplete: () => { loader.remove(); done(); } }); return; }
  // Iris : le noir se retire depuis le centre de l'aiguille.
  const r = $('.dial').getBoundingClientRect();
  loader.style.setProperty('--cx', `${r.left + r.width / 2}px`);
  loader.style.setProperty('--cy', `${r.top + r.height / 2}px`);
  gsap.timeline({ onComplete: () => { loader.remove(); done(); } })
    .to('.dial', { scale: .6, opacity: 0, duration: .5, ease: 'power3.in' })
    .to(loader, { '--r': `${Math.hypot(innerWidth, innerHeight)}px`, duration: 1.5, ease: 'expo.inOut' }, '-=.15')
    .from('.u-open .line, .hint', { opacity: 0, y: 14, duration: 1, ease: 'expo.out', stagger: .1 }, '-=.7');
}

function openScroll(drawModel: (i: number) => void, drawShadow: (i: number) => void) {
  const f = { i: 0 };
  gsap.timeline({ scrollTrigger: { trigger: '.u-open', start: 'top top', end: '+=130%', pin: true, scrub: .7 } })
    .to(f, { i: HERO_FRAMES - 1, ease: 'none', duration: 1, onUpdate: () => { drawModel(f.i); drawShadow(f.i); } }, 0)
    .to('.u-open .title', { yPercent: -18, ease: 'none', duration: 1 }, 0)
    .to('.u-open .line, .hint', { opacity: 0, duration: .3 }, 0)
    .to('.object', { scale: 1.08, ease: 'none', duration: 1 }, 0);
}

function villaScroll() {
  const s = $('.u-villa'); if (!s) return;
  const frame = $('.frame', s);
  // Zoom recadrage : la fenêtre part de la taille de l'objet héros et s'ouvre en plein cadre.
  gsap.set(frame, { '--t': '30%', '--r': '28%', '--b': '6%', '--l': '30%' });
  gsap.set($('.title .l > span', s), { yPercent: 135 });
  const tl = gsap.timeline({ scrollTrigger: { trigger: s, start: 'top top', end: '+=190%', pin: true, scrub: .6 } });
  tl.to(frame, { '--t': '0%', '--r': '0%', '--b': '0%', '--l': '0%', ease: 'expo.inOut', duration: .9 }, 0)
    .fromTo($('.back', s), { scale: 1.18 }, { scale: 1, ease: 'expo.inOut', duration: .9 }, 0)
    .to($('.title .l > span', s), { yPercent: 0, ease: 'expo.out', duration: .5 }, .65)
    .from($('.line', s), { opacity: 0, y: 20, duration: .4 }, .8)
    // Parallaxe en profondeur : le premier plan glisse plus vite que la façade.
    .to($('.back', s), { yPercent: -3, ease: 'none', duration: 1.4 }, .9);
  const front = $('.front', s);
  if (front) tl.fromTo(front, { yPercent: 0 }, { yPercent: -11, ease: 'none', duration: 1.4 }, .9);
}

function poolScroll() {
  const s = $('.u-pool'); if (!s) return;
  gsap.set($$('.title .l > span', s), { yPercent: 135 });
  gsap.timeline({ scrollTrigger: { trigger: s, start: 'top top', end: '+=170%', pin: true, scrub: .6 } })
    // Wipe vertical : la marée verte descend et dévoile l'eau.
    .fromTo($('.tide', s), { yPercent: 0 }, { yPercent: 100, ease: 'power3.inOut', duration: .6 }, 0)
    .fromTo($('.water img', s), { xPercent: 0 }, { xPercent: -8, ease: 'none', duration: 2 }, 0)
    .to($$('.title .l > span', s), { yPercent: 0, ease: 'expo.out', duration: .5, stagger: .08 }, .45)
    .from($('.line', s), { opacity: 0, duration: .4 }, .7);
}

function letterScroll() {
  for (const s of $$('.u-letter')) {
    const glyph = $('.glyph', s) as unknown as SVGTextElement;
    const box = glyph.getBBox();
    const cx = box.x + box.width / 2, cy = box.y + box.height * .55;
    const tl = gsap.timeline({ scrollTrigger: { trigger: s, start: 'top top', end: '+=180%', pin: true, scrub: .6 } });
    // Masque par la lettre : elle s'ouvre comme une fenêtre puis devient tout l'écran.
    tl.fromTo(glyph, { scale: .5, svgOrigin: `${cx} ${cy}` }, { scale: 26, svgOrigin: `${cx} ${cy}`, ease: 'power4.in', duration: .8 }, 0)
      .set($('.letter-mask', s), { display: 'none' }, .8)
      .from($('.title .serif', s), { xPercent: 14, ease: 'none', duration: 1.8 }, 0)
      .from($$('.line, .go', s), { opacity: 0, y: 16, duration: .3, stagger: .1 }, .85);
    const win = $('.window', s);
    // Recadrage : la fenêtre de l'image se resserre vers un détail.
    if (win) tl.fromTo(win, { clipPath: 'inset(0% 0% 0% 0%)' }, { clipPath: 'inset(16% 8% 22% 46%)', ease: 'none', duration: 1 }, .8);
  }
}

function lieuScroll(draw: (i: number) => void) {
  const s = $('.u-lieu'), f = { i: 0 };
  gsap.timeline({ scrollTrigger: { trigger: s, start: 'top top', end: '+=220%', pin: true, scrub: .7 } })
    // Split horizontal : l'écran précédent se fend en deux volets qui s'écartent.
    .to($('.shutter-a', s), { yPercent: -101, ease: 'expo.inOut', duration: .5 }, 0)
    .to($('.shutter-b', s), { yPercent: 101, ease: 'expo.inOut', duration: .5 }, 0)
    .to(f, { i: 23, ease: 'none', duration: 2, onUpdate: () => draw(f.i) }, .2)
    .from($('.lieu-text', s), { opacity: 0, y: 30, duration: .4 }, .4);
}

function bookScroll() {
  const s = $('.u-book');
  // Fondu par l'ombre : l'aiguille d'ombre balaie l'écran et laisse le calendrier derrière elle.
  // Joué une fois (pas lié au défilement) : l'ombre ne reste jamais à mi-course sur l'outil.
  gsap.timeline({ scrollTrigger: { trigger: s, start: 'top 60%', once: true } })
    .fromTo($('.sweep', s), { xPercent: -100 }, { xPercent: 100, ease: 'power2.inOut', duration: 1.6 }, 0)
    .from($('.book-inner', s), { opacity: 0, duration: .8, ease: 'power1.out' }, .45);
  revealLines($('.title', s));
}

