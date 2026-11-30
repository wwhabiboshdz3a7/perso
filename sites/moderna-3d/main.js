const SRC = 'https://interiormoderna.com/blogs/news/';

const ESSAYS = [
  { t: 'Materiality in Interior Design', c: 'Lighting', d: 'Nov 2026', img: 'terra', slug: 'materiality-in-interior-design', ex: 'Decoration is added to a room. Material is what the room is made of.', featured: true },
  { t: 'Negative Space in Interior Design', c: 'guide', d: 'Nov 2026', img: 'linea', slug: 'negative-space-interior-design', featured: true },
  { t: 'What Makes Furniture Feel Architectural?', c: 'Architectural Furniture', d: 'Nov 2026', img: 'terenne', slug: 'what-makes-furniture-feel-architectural', featured: true },
  { t: 'Chrome Mirage — On Mastery, and Who Gets to Live With It', c: 'chrome mirage', d: 'Aug 2026', img: 'process', slug: 'chrome-mirage-bookshelf-design-and-making', featured: true },
  { t: 'What We Believe About Objects', c: 'Modern Decor', d: 'Sep 2025', img: 'orion', slug: 'how-interior-moderna-is-redefining-modern-design-for-a-new-generation', featured: true },
  { t: 'The Chair as Architecture: Scale, Silhouette, and Vertical Presence', c: 'architectural furniture', d: 'Jul 2025', img: 'nevola-3', slug: 'modern-living-room-chairs-that-combine-comfort-and-style' },
  { t: 'Chairs of Conviction: When Form Demands the Room’s Full Attention', c: 'chairs', d: 'Jul 2025', img: 'chairs', slug: 'how-to-style-the-bold-chair-in-a-contemporary-space' },
  { t: 'Wood on the Wall: Grain, Light, and the Memory of Structure', c: 'grain texture', d: 'Jun 2025', img: 'wood-wall', slug: 'wood-wall-art-bringing-nature-indoors-with-sustainable-style' },
  { t: 'The Anchoring Object: Weight, Scale, and Compositional Center', c: 'anchoring', d: 'May 2025', img: 'nevola-2', slug: 'how-statement-pieces-in-home-decor-can-transform-your-home' },
  { t: 'Light as Object: When the Artwork Is the Source', c: 'LED wall art', d: 'May 2025', img: 'solar-divide', slug: 'cool-modern-led-wall-art' },
  { t: 'Modernity as Spatial Logic: Rooms That Outlast Their Decade', c: 'design philosophy', d: 'May 2025', img: 'modernity', slug: 'how-to-create-a-modern-yet-elegant-living-space' },
  { t: 'On Gray: A Defense of the Most Misunderstood Color in Interiors', c: 'color theory', d: 'Dec 2024', img: 'aurelian', slug: 'grey-sofa-living-room-ideas' },
  { t: 'Objects of Formal Authority: The Interior Moderna Curation Philosophy', c: 'architectural decor', d: 'Sep 2024', img: 'lucente', slug: 'discovering-elegance-and-style-with-interior-moderna-a-guide-to-our-designer-furniture-collection' },
];

const PRODUCTS = [
  { n: 'Chrome Bubbles', price: 'From $792', was: '$990', tag: 'Pre-Order', del: 'Delivers December 7 – December 20', img: ['chrome-bubbles', 'chrome-bubbles-2'] },
  { n: 'Chrome Echo', price: '$784', was: '$980', tag: 'Pre-Order', del: 'Delivers December 7 – December 20', img: ['chrome-echo', 'chrome-echo-2'] },
  { n: 'Lucien Console', price: '$2,160', was: '$2,400', tag: 'Pre-Order', del: 'Delivers December 20 – January 10', img: ['lucien', 'lucien-2'] },
  { n: 'Astra Credenza', price: '$9,900', was: '$11,000', tag: 'Made to Order', del: 'Delivers in 3–5 months', img: ['astra', 'astra-2'] },
];

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const root = document.documentElement;

/* ---------- render content ---------- */
$('#railTrack').innerHTML = ESSAYS.filter((e) => e.featured).map((e) => `
  <a class="card" href="${SRC + e.slug}" target="_blank" rel="noopener" draggable="false">
    <div class="card__img"><img src="img/${e.img}.webp" alt="" loading="lazy" draggable="false" width="1400" height="1400"></div>
    <div class="card__meta"><span>${esc(e.c)}</span><span>${e.d}</span></div>
    <h3>${esc(e.t)}</h3>
    ${e.ex ? `<p class="card__ex">${esc(e.ex)}</p>` : ''}
  </a>`).join('');

$('#libList').innerHTML = ESSAYS.map((e, i) => `
  <li data-cat="${esc(e.c.toLowerCase())}" data-img="${e.img}">
    <a href="${SRC + e.slug}" target="_blank" rel="noopener">
      <span class="lib__n">${String(i + 1).padStart(2, '0')}</span>
      <span class="lib__t">${esc(e.t)}</span>
      <span class="lib__c">${esc(e.c)}</span>
      <span class="lib__d">${e.d}</span>
    </a>
  </li>`).join('');

const cats = ['all', 'lighting', 'architectural furniture', 'chairs', 'design philosophy', 'color theory'];
$('#filters').innerHTML = cats.map((c, i) => `<button type="button" class="${i ? '' : 'is-on'}" data-cat="${c}">${c}</button>`).join('');
$('#filters').addEventListener('click', (ev) => {
  const b = ev.target.closest('button');
  if (!b) return;
  $$('#filters button').forEach((x) => x.classList.toggle('is-on', x === b));
  const c = b.dataset.cat;
  $$('#libList li').forEach((li) => li.classList.toggle('is-hidden', c !== 'all' && li.dataset.cat !== c));
});

$('#products').innerHTML = PRODUCTS.map((p) => `
  <a class="prod rv" href="https://interiormoderna.com/" target="_blank" rel="noopener">
    <div class="prod__img"><span class="prod__tag">${p.tag}</span>
      <img src="img/${p.img[0]}.webp" alt="${esc(p.n)}" loading="lazy" width="1200" height="1200">
      <img src="img/${p.img[1]}.webp" alt="" loading="lazy" width="1200" height="1200">
    </div>
    <div class="prod__row"><span class="prod__name">${esc(p.n)}</span><span class="prod__price">${p.price}<s>${p.was}</s></span></div>
    <span class="prod__del">${p.del}</span>
  </a>`).join('');

/* ---------- library hover preview ---------- */
const peek = $('#peek'), peekImg = $('img', peek);
let px = 0, py = 0, tx = 0, ty = 0;
$('#libList').addEventListener('pointerover', (e) => {
  const li = e.target.closest('li');
  if (!li) return;
  peekImg.src = `img/${li.dataset.img}.webp`;
  peek.classList.add('is-on');
});
$('#libList').addEventListener('pointerleave', () => peek.classList.remove('is-on'));
window.addEventListener('pointermove', (e) => { tx = e.clientX + 150; ty = e.clientY; }, { passive: true });

/* ---------- card tilt ---------- */
$('#railTrack').addEventListener('pointermove', (e) => {
  const card = e.target.closest('.card');
  if (!card || e.pointerType !== 'mouse') return;
  const r = card.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
  $('.card__img', card).style.transform = `rotateY(${x * 10}deg) rotateX(${-y * 10}deg)`;
});
$('#railTrack').addEventListener('pointerout', (e) => {
  const card = e.target.closest('.card');
  if (card && !card.contains(e.relatedTarget)) $('.card__img', card).style.transform = '';
});

/* ---------- rail: scroll-linked + drag ---------- */
const rail = $('#rail'), track = $('#railTrack');
let drag = 0, dragTarget = 0, down = null, moved = false;
rail.addEventListener('pointerdown', (e) => { down = { x: e.clientX, d: dragTarget }; moved = false; rail.classList.add('is-drag'); });
window.addEventListener('pointermove', (e) => {
  if (!down) return;
  const dx = e.clientX - down.x;
  if (Math.abs(dx) > 5) moved = true;
  dragTarget = down.d + dx;
}, { passive: true });
window.addEventListener('pointerup', () => { down = null; rail.classList.remove('is-drag'); });
rail.addEventListener('click', (e) => { if (moved) { e.preventDefault(); moved = false; } }, true);

/* ---------- reveal ---------- */
$$('.quote, .duo__card, .subscribe > *, .library__list li, .essays__head > *').forEach((el) => el.classList.add('rv'));
const io = new IntersectionObserver((entries) => entries.forEach((en) => {
  if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
}), { rootMargin: '0px 0px -8% 0px' });
$$('.rv').forEach((el) => io.observe(el));

/* ---------- subscribe (demo: nothing is sent) ---------- */
$('#form').addEventListener('submit', (e) => {
  e.preventDefault();
  const input = $('#email');
  const ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.value.trim());
  $('#formMsg').textContent = ok ? 'Thank you — you are on the list.' : 'Please enter a valid email address.';
  if (ok) input.value = '';
});

/* ---------- 3D story ---------- */
const story = $('#story');
const chapters = $$('.chapter');
const hudNum = $('#hudNum'), hudFill = $('#hudFill');
const nav = $('#nav');
const loader = $('#loader'), loaderBar = $('#loaderBar');
let api = null;
let prog = 0, progTarget = 0, chapter = 0;

function storyProgress() {
  const r = story.getBoundingClientRect();
  const total = r.height - window.innerHeight;
  return Math.min(1, Math.max(0, -r.top / total));
}

function setChapter(i) {
  if (i === chapter) return;
  chapter = i;
  chapters.forEach((c, j) => c.classList.toggle('is-on', j === i));
  hudNum.textContent = String(i + 1).padStart(2, '0');
}

$$('.swatch').forEach((b) => b.addEventListener('click', () => {
  $$('.swatch').forEach((x) => x.classList.toggle('is-on', x === b));
  api && api.setFinish(b.dataset.finish);
}));

function finishLoading() {
  loaderBar.style.width = '100%';
  setTimeout(() => loader.classList.add('is-done'), 250);
}

loaderBar.style.width = '35%';
try {
  const { createStory } = await import('./scene.js');
  loaderBar.style.width = '70%';
  await document.fonts.ready;
  api = createStory({ canvas: $('#gl') });
} catch (err) {
  console.warn('3D disabled:', err);
  root.classList.add('no-gl');
}
finishLoading();

// pause rendering when the story is off-screen
let storyVisible = true;
new IntersectionObserver(([en]) => { storyVisible = en.isIntersecting; }).observe(story);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  progTarget = storyProgress();
  prog += (progTarget - prog) * (reduced ? 1 : 1 - Math.exp(-dt * 7));
  if (Math.abs(progTarget - prog) < 1e-4) prog = progTarget;

  setChapter(Math.min(4, Math.max(0, Math.floor(prog * 5 + 0.0001))));
  hudFill.style.height = `${prog * 100}%`;

  if (api && storyVisible) {
    const c = api.update(prog, dt, now / 1000);
    root.style.setProperty('--story-bg', c.bg);
    root.style.setProperty('--story-ink', c.ink);
  } else if (!api) {
    const night = Math.min(1, Math.max(0, (prog - 0.7) / 0.2));
    root.style.setProperty('--story-bg', night > 0.5 ? '#0c0b0a' : '#ecebe7');
    root.style.setProperty('--story-ink', night > 0.5 ? '#f1ede4' : '#14130f');
  }
  nav.classList.toggle('is-solid', story.getBoundingClientRect().bottom < 80);

  // rail: scroll-linked shift plus drag
  const er = $('#essays').getBoundingClientRect();
  const max = Math.max(0, track.scrollWidth - window.innerWidth);
  const sp = Math.min(1, Math.max(0, (window.innerHeight - er.top) / (window.innerHeight + er.height)));
  dragTarget = Math.min(max * 0.6, Math.max(-max * 0.6, dragTarget));
  drag += (dragTarget - drag) * (1 - Math.exp(-dt * 9));
  const x = Math.min(0, Math.max(-max, -sp * max * 1.1 + drag));
  track.style.transform = `translate3d(${x}px,0,0)`;

  // preview follows cursor
  px += (tx - px) * (1 - Math.exp(-dt * 10));
  py += (ty - py) * (1 - Math.exp(-dt * 10));
  peek.style.transform = `translate(${px - 130}px,${py - 162}px) scale(${peek.classList.contains('is-on') ? 1 : 0.8})`;

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
