// Espace séjour du voyageur (lien privé #t=…). Tout ce qui s'affiche est décidé par le serveur :
// phase du séjour (heure de Paris), modules activés par le propriétaire, code d'accès seulement pendant le séjour.
import './styles/base.css';
import './styles/pages.css';
import './styles/guest.css';
import { api, ApiError } from './lib/api.ts';
import { $, h, put } from './lib/dom.ts';
import { chrome } from './lib/chrome.ts';
import { L, longDate } from './lib/i18n.ts';

type G = {
  phase: 'before' | 'during' | 'after'; now: string; demo?: boolean;
  booking: { ref: string; status: string; property: string; check_in: string; check_out: string; checkin_time: string; checkout_time: string; adults: number; children: number; first_name: string; form_done: boolean };
  place: { district: string; address: string | null; lat: number | null; lng: number | null };
  modules: {
    before_arrival: { rules: string | null } | null;
    access: { label: string | null; provider: string; state: 'yes' | 'need_near' | 'no'; webkey: string | null; stay_code?: string | null; sample?: boolean; radius?: number | null; code: string | null; from: string; to: string } | null;
    guide: Record<string, string | null> | null;
    call: { phone: string; whatsapp: boolean } | null;
    smart: { id: string; label: string; kind?: string }[] | null;
    inspection: { done: string[] } | null;
    review: { done: boolean } | null;
  };
};

chrome();
const main = $('#main');
// Le jeton reste dans le fragment (#) : il n'est jamais envoyé dans les journaux d'un serveur web.
const token = new URLSearchParams(location.hash.slice(1)).get('t') ?? '';
const call = <T = { ok: boolean }>(b: Record<string, unknown>) => api.guest<T>({ token, ...b });

const block = (title: string, ...kids: unknown[]) => h('section', { class: 'g-block' }, h('h2', {}, title), ...(kids as Node[]));
const msg = () => h('p', { class: 'note', role: 'status', 'aria-live': 'polite' });

async function load() {
  if (token !== 'demo' && !/^[A-Za-z0-9_-]{22}$/.test(token)) return fail(L('Lien incomplet.', 'Incomplete link.'));
  try { render(await call<G>({ action: 'get' })); }
  catch (e) { fail(e instanceof ApiError ? e.message : L('Erreur inattendue.', 'Unexpected error.')); }
}
const fail = (m: string) => put(main, h('section', { class: 'state' }, h('p', { class: 'err' }, m)));

function render(g: G) {
  const b = g.booking, m = g.modules;
  const phase = { before: L('Avant votre arrivée', 'Before you arrive'), during: L('Pendant votre séjour', 'During your stay'), after: L('Après votre séjour', 'After your stay') }[g.phase];
  put(main,
    g.demo && h('p', { class: 'g-demo' }, L('Démonstration : ce que vous voyez vient de la console de démo de ce navigateur. Aucune serrure, télé ni équipement n’est relié.', 'Demo: what you see comes from this browser’s demo console. No lock, TV or device is connected.')),
    h('section', { class: 'g-head' },
      h('p', { class: 'label' }, phase),
      h('h1', { class: 'title' }, h('span', { class: 'l' }, h('span', { class: 'serif' }, L(`Bonjour ${b.first_name}.`, `Hello ${b.first_name}.`)))),
      h('p', { class: 'line' }, `${b.property} · ${longDate(b.check_in)} → ${longDate(b.check_out)}`),
      h('dl', { class: 'g-times' },
        h('dt', {}, L('Arrivée', 'Check-in')), h('dd', {}, L(`à partir de ${b.checkin_time}`, `from ${b.checkin_time}`)),
        h('dt', {}, L('Départ', 'Check-out')), h('dd', {}, L(`avant ${b.checkout_time}`, `by ${b.checkout_time}`)),
        h('dt', {}, L('Adresse', 'Address')), h('dd', {}, g.place.address ?? g.place.district,
          g.place.lat != null && g.place.lng != null ? [' · ', h('a', { href: `https://www.openstreetmap.org/?mlat=${g.place.lat}&mlon=${g.place.lng}#map=17/${g.place.lat}/${g.place.lng}`, target: '_blank', rel: 'noopener' }, L('plan', 'map'))] : null))),
    m.access && access(m.access, g.place),
    m.before_arrival && arrivalForm(m.before_arrival, b.form_done),
    m.guide && guide(m.guide, g.phase),
    m.smart?.length ? smart(m.smart) : null,
    m.inspection && inspection(m.inspection),
    m.review && review(m.review),
    m.call && contact(m.call),
    message(),
  );
}

let watchId: number | null = null;
const dist = (a: number, b: number, c: number, d: number) => {
  const R = 6371000, t = Math.PI / 180, x = Math.sin(((c - a) * t) / 2) ** 2 + Math.cos(a * t) * Math.cos(c * t) * Math.sin(((d - b) * t) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
};
const fmt = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(1).replace('.', ',')} km` : `${Math.round(m / 10) * 10} m`);

/** Carte du code, façon carte bancaire : les chiffres apparaissent un à un. */
function codeCard(code: string, label: string | null, to: string, sample = false) {
  const digits = h('div', { class: 'cc-digits', 'aria-label': code.split('').join(' ') }, [...code].map((c) => h('span', { class: 'cc-d' }, c)));
  return h('div', { class: 'cc-wrap' },
    h('div', { class: 'cc', role: 'group', 'aria-label': L('Code de la porte', 'Door code') },
      h('div', { class: 'cc-top' }, h('span', { class: 'cc-chip', 'aria-hidden': 'true' }), h('span', { class: 'cc-brand' }, 'La Duranne')),
      h('p', { class: 'cc-k' }, L('Code de la porte', 'Door code')),
      digits,
      h('div', { class: 'cc-bot' }, h('span', {}, L('Valable jusqu’au', 'Valid until'), h('b', {}, ` ${longDate(to.slice(0, 10))}, ${to.slice(11)}`)), h('span', { class: 'cc-lock' }, 'Bold'))),
    h('p', { class: 'cc-tip' }, h('b', {}, L('Retenez bien ce code.', 'Remember this code.')), ' ', L('Tapez-le sur le clavier de la serrure. Il reste ici pendant tout votre séjour.', 'Enter it on the lock keypad. It stays here for your whole stay.')),
    sample && h('p', { class: 'note' }, L('Démo : code d’exemple. Saisissez un code dans la console pour le voir ici.', 'Demo: sample code. Set a code in the console to see it here.')),
    label && h('p', { class: 'note' }, label));
}

function access(a: NonNullable<G['modules']['access']>, place: G['place']) {
  const out = msg();
  if (watchId != null) { navigator.geolocation?.clearWatch(watchId); watchId = null; }
  if (a.state === 'no') return block(L('Accès', 'Access'), h('div', { class: 'cc-wait' }, h('p', {}, L(`Le code de la porte s’affichera ici le jour de votre arrivée, à partir de ${a.from.slice(11)}, quand vous serez à moins de ${a.radius ?? 150} m de la maison.`, `The door code will appear here on your arrival day, from ${a.from.slice(11)}, once you are within ${a.radius ?? 150} m of the house.`))));
  if (a.state === 'need_near') {
    const radar = h('div', { class: 'radar', 'aria-hidden': 'true' }, h('span', {}), h('span', {}), h('i', {}));
    const status = h('p', { class: 'cc-status', role: 'status', 'aria-live': 'polite' }, L('Touchez le bouton : le code apparaîtra tout seul à l’approche de la maison.', 'Tap the button: the code will appear by itself as you approach the house.'));
    let busy = false;
    const start = () => {
      if (!navigator.geolocation) { status.textContent = L('Position indisponible sur ce téléphone. Appelez le propriétaire.', 'Location unavailable on this phone. Call the owner.'); return; }
      btn.hidden = true; radar.classList.add('on');
      status.textContent = L('Recherche de votre position…', 'Finding your location…');
      watchId = navigator.geolocation.watchPosition(async (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        const r = a.radius ?? 150;
        const d = place.lat != null && place.lng != null ? dist(latitude, longitude, place.lat, place.lng) : 0;
        if (d > r + Math.min(accuracy, 100)) { status.textContent = L(`Vous êtes à ${fmt(d)} de la maison. Le code s’affichera à ${r} m.`, `You are ${fmt(d)} from the house. The code will show at ${r} m.`); return; }
        if (busy) return; busy = true;
        status.textContent = L('Vous y êtes presque…', 'Almost there…');
        try { await call({ action: 'near', lat: latitude, lng: longitude, accuracy }); if (watchId != null) navigator.geolocation.clearWatch(watchId); watchId = null; load(); }
        catch (e) { status.textContent = (e as Error).message; setTimeout(() => { busy = false; }, 20000); }
      }, () => { status.textContent = L('Autorisez la position pour ce site (réglages du téléphone), ou appelez le propriétaire.', 'Allow location for this site (phone settings), or call the owner.'); btn.hidden = false; radar.classList.remove('on'); },
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 30000 });
    };
    const btn = h('button', { class: 'btn cc-go', type: 'button', onclick: start }, L('Afficher le code à mon arrivée', 'Show the code when I arrive')) as HTMLButtonElement;
    return block(L('Accès', 'Access'), h('div', { class: 'cc-wait' }, radar, status, btn), out);
  }
  const main = a.stay_code ?? (!a.webkey ? a.code : null);
  return block(L('Accès', 'Access'),
    main ? codeCard(main, a.label, a.to, a.sample) : h('p', { class: 'note' }, L('Le propriétaire n’a pas encore saisi de code : appelez-le.', 'The owner has not set a code yet: please call them.')),
    a.webkey && h('p', {}, h('a', { class: 'btn', href: a.webkey, target: '_blank', rel: 'noopener noreferrer' }, L('Ouvrir la porte', 'Open the door'))),
    a.stay_code && a.code && h('p', { class: 'g-code' }, h('span', { class: 'label' }, L('Code de secours', 'Backup code')), h('b', {}, a.code)));
}

function arrivalForm(o: { rules: string | null }, done: boolean) {
  const out = msg();
  const f = h('form', { class: 'panel', novalidate: true },
    h('div', { class: 'row2' },
      h('label', { class: 'field' }, h('span', {}, L('Heure d’arrivée prévue', 'Expected arrival time')), h('input', { type: 'time', name: 'arrival_time', required: true })),
      h('label', { class: 'field' }, h('span', {}, L('Téléphone', 'Phone')), h('input', { type: 'tel', name: 'phone', required: true }))),
    h('div', { class: 'row2' },
      h('label', { class: 'field' }, h('span', {}, L('Adultes', 'Adults')), h('input', { type: 'number', name: 'adults', min: 1, max: 20, value: 2 })),
      h('label', { class: 'field' }, h('span', {}, L('Enfants', 'Children')), h('input', { type: 'number', name: 'children', min: 0, max: 20, value: 0 }))),
    h('label', { class: 'field' }, h('span', {}, L('Plaque du véhicule (facultatif)', 'Car plate (optional)')), h('input', { name: 'plate', maxlength: 20 })),
    h('label', { class: 'field' }, h('span', {}, L('Note (facultatif)', 'Note (optional)')), h('textarea', { name: 'note', maxlength: 1000 })),
    h('button', { class: 'btn', type: 'submit' }, L('Envoyer', 'Send')), out);
  f.onsubmit = async (e) => {
    e.preventDefault();
    const d = new FormData(f);
    try {
      await call({ action: 'form', arrival_time: d.get('arrival_time'), phone: d.get('phone'), adults: Number(d.get('adults')), children: Number(d.get('children')), plate: d.get('plate') ?? '', note: d.get('note') ?? '' });
      out.textContent = L('Merci, c’est noté.', 'Thank you, noted.');
    } catch (x) { out.textContent = (x as Error).message; }
  };
  return block(L('Avant d’arriver', 'Before you arrive'),
    done && h('p', { class: 'note' }, L('Formulaire déjà envoyé ; vous pouvez le renvoyer pour le corriger.', 'Form already sent; send it again to correct it.')),
    f, o.rules && h('details', {}, h('summary', {}, L('Règlement de la maison', 'House rules')), h('p', { class: 'pre' }, o.rules)));
}

function guide(g: Record<string, string | null>, phase: G['phase']) {
  const parts: [string, string | null][] = [
    [L('Équipements', 'Equipment'), g.equipment], [L('Piscine', 'Pool'), g.pool], [L('Poubelles', 'Waste'), g.trash],
    [L('Bonnes adresses', 'Good addresses'), g.addresses], [L('Départ', 'Departure'), g.departure], [L('Règlement', 'Rules'), g.rules],
  ];
  parts.unshift([L('Télévision', 'Television'), g.tv_notes ?? null]);
  const copy = (v: string) => h('button', { class: 'linkish', type: 'button', onclick: async (e: Event) => {
    const b = e.currentTarget as HTMLButtonElement;
    try { await navigator.clipboard.writeText(v); b.textContent = L('copié', 'copied'); } catch { b.textContent = v; }
  } }, L('copier', 'copy'));
  return block(L('Guide', 'Guide'),
    h('div', { class: 'g-cards' },
      g.wifi_name && h('div', { class: 'g-card' }, h('span', { class: 'label' }, 'Wi-Fi'), h('b', {}, g.wifi_name),
        g.wifi_password ? h('p', {}, h('span', { class: 'mono' }, g.wifi_password), ' ', copy(g.wifi_password)) : phase === 'before' && h('p', { class: 'note' }, L('mot de passe affiché à l’arrivée', 'password shown on arrival'))),
      g.bt_name && h('div', { class: 'g-card' }, h('span', { class: 'label' }, L('Enceinte Bluetooth', 'Bluetooth speaker')), h('b', {}, g.bt_name),
        h('p', { class: 'note' }, L('Réglages du téléphone → Bluetooth → choisissez cette enceinte.', 'Phone settings → Bluetooth → pick this speaker.')),
        g.bt_pin && h('p', {}, L('Code : ', 'PIN: '), h('span', { class: 'mono' }, g.bt_pin)))),
    parts.filter(([, v]) => v).map(([k, v]) => h('details', {}, h('summary', {}, k), h('p', { class: 'pre' }, v!))));
}

const KIND: Record<string, [string, string]> = {
  tv: ['Télécommande', 'Remote control'], climate: ['Climatisation et chauffage', 'Air conditioning and heating'], light: ['Lumières', 'Lights'],
  pool: ['Piscine et spa', 'Pool and hot tub'], gate: ['Portail et garage', 'Gate and garage'], music: ['Musique', 'Music'], other: ['Commandes', 'Controls'],
};
function smart(list: { id: string; label: string; kind?: string }[]) {
  const out = msg();
  const press = async (e: Event, a: { id: string; label: string }) => {
    const b = e.currentTarget as HTMLButtonElement; b.disabled = true; out.textContent = '';
    try { await call({ action: 'smart', id: a.id }); out.textContent = L(`« ${a.label} » : fait.`, `“${a.label}”: done.`); }
    catch (x) { out.textContent = (x as Error).message; }
    b.disabled = false;
  };
  const groups = Object.keys(KIND).map((k) => [k, list.filter((a) => (a.kind ?? 'other') === k)] as const).filter(([, l]) => l.length);
  return block(L('Maison connectée', 'Smart home'),
    groups.map(([k, l]) => h('div', { class: 'g-group' }, h('h3', { class: 'label' }, L(KIND[k][0], KIND[k][1])),
      h('div', { class: k === 'tv' ? 'g-remote' : 'g-row' }, l.map((a) => h('button', { class: k === 'tv' ? 'g-key' : 'btn btn-line', type: 'button', onclick: (e: Event) => press(e, a) }, a.label))))),
    out);
}

function contact(c: { phone: string; whatsapp: boolean }) {
  const digits = c.phone.replace(/[^\d+]/g, '');
  return block(L('Joindre le propriétaire', 'Reach the owner'), h('div', { class: 'g-row' },
    h('a', { class: 'btn', href: `tel:${digits}` }, L('Appeler', 'Call')),
    c.whatsapp && h('a', { class: 'btn btn-line', href: `https://wa.me/${digits.replace(/^\+/, '').replace(/^0/, '33')}`, target: '_blank', rel: 'noopener' }, 'WhatsApp')));
}

function message() {
  const out = msg();
  const f = h('form', { class: 'panel' },
    h('label', { class: 'field' }, h('span', {}, L('Écrire au propriétaire', 'Write to the owner')), h('textarea', { name: 'text', required: true, minlength: 2, maxlength: 1500 })),
    h('button', { class: 'btn btn-line', type: 'submit' }, L('Envoyer', 'Send')), out);
  f.onsubmit = async (e) => {
    e.preventDefault();
    try { await call({ action: 'message', text: String(new FormData(f).get('text') ?? '') }); f.reset(); out.textContent = L('Message envoyé.', 'Message sent.'); }
    catch (x) { out.textContent = (x as Error).message; }
  };
  return block(L('Message', 'Message'), f);
}

function review(r: { done: boolean }) {
  if (r.done) return block(L('Votre avis', 'Your review'), h('p', {}, L('Merci pour votre avis.', 'Thank you for your review.')));
  const out = msg();
  const f = h('form', { class: 'panel' },
    h('fieldset', { class: 'stars' }, h('legend', { class: 'label' }, L('Note', 'Rating')),
      [1, 2, 3, 4, 5].map((n) => h('label', {}, h('input', { type: 'radio', name: 'rating', value: n, required: true }), h('span', {}, String(n))))),
    h('label', { class: 'field' }, h('span', {}, L('Votre avis (facultatif)', 'Your review (optional)')), h('textarea', { name: 'text', maxlength: 2000 })),
    h('button', { class: 'btn', type: 'submit' }, L('Envoyer', 'Send')), out);
  f.onsubmit = async (e) => {
    e.preventDefault();
    const d = new FormData(f);
    try { await call({ action: 'review', rating: Number(d.get('rating')), text: String(d.get('text') ?? '') }); load(); }
    catch (x) { out.textContent = (x as Error).message; }
  };
  return block(L('Votre avis', 'Your review'), h('p', { class: 'note' }, L('Il est relu par le propriétaire avant d’être publié.', 'The owner reads it before publishing.')), f);
}

// ------------------------------------------------------------------ état des lieux
/** Photo réduite à 1600 px en JPEG avant envoi (les photos de téléphone font souvent 5 Mo). */
async function toJpeg(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const s = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = h('canvas', { width: Math.round(bmp.width * s), height: Math.round(bmp.height * s) }) as HTMLCanvasElement;
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.8);
}

function signaturePad() {
  const c = h('canvas', { class: 'sig', width: 600, height: 220, 'aria-label': L('Zone de signature', 'Signature area') }) as HTMLCanvasElement;
  const x = c.getContext('2d')!;
  x.lineWidth = 2.2; x.lineCap = 'round'; x.strokeStyle = '#14181B';
  let drawing = false, used = false;
  const pt = (e: PointerEvent) => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * c.height / r.height]; };
  c.addEventListener('pointerdown', (e) => { drawing = used = true; c.setPointerCapture(e.pointerId); const [a, b] = pt(e); x.beginPath(); x.moveTo(a, b); });
  c.addEventListener('pointermove', (e) => { if (!drawing) return; const [a, b] = pt(e); x.lineTo(a, b); x.stroke(); });
  c.addEventListener('pointerup', () => { drawing = false; });
  return { el: c, used: () => used, png: () => c.toDataURL('image/png'), clear() { x.clearRect(0, 0, c.width, c.height); used = false; } };
}

function inspection(o: { done: string[] }) {
  const phase = o.done.includes('arrival') ? 'departure' : 'arrival';
  if (o.done.includes('departure')) return block(L('État des lieux', 'Inventory'), h('p', {}, L('États des lieux d’arrivée et de départ signés. Merci.', 'Arrival and departure inventories signed. Thank you.')));
  const out = msg();
  const rooms = h('div', { class: 'rooms' });
  const addRoom = (name = '') => {
    const photos: string[] = [];
    const count = h('span', { class: 'note' });
    const file = h('input', { type: 'file', accept: 'image/*', capture: 'environment', multiple: true }) as HTMLInputElement;
    file.onchange = async () => {
      for (const f of [...(file.files ?? [])].slice(0, 10 - photos.length)) {
        try { const r = await call<{ path: string }>({ action: 'photo', phase, image: await toJpeg(f) }); photos.push(r.path); count.textContent = L(`${photos.length} photo(s)`, `${photos.length} photo(s)`); }
        catch (x) { out.textContent = (x as Error).message; }
      }
      file.value = '';
    };
    const row = h('fieldset', { class: 'room' },
      h('label', { class: 'field' }, h('span', {}, L('Pièce', 'Room')), h('input', { name: 'room', value: name, maxlength: 60 })),
      h('label', { class: 'field' }, h('span', {}, L('État', 'Condition')), h('select', { name: 'state' },
        h('option', { value: 'ok' }, L('Bon état', 'Good')), h('option', { value: 'wear' }, L('Usure', 'Wear')), h('option', { value: 'damage' }, L('Dégât', 'Damage')))),
      h('label', { class: 'field' }, h('span', {}, L('Commentaire', 'Comment')), h('input', { name: 'comment', maxlength: 800 })),
      h('label', { class: 'btn btn-line file' }, L('Ajouter des photos', 'Add photos'), file), count);
    (row as unknown as { photos: string[] }).photos = photos;
    rooms.append(row);
  };
  [L('Entrée', 'Entrance'), L('Séjour', 'Living room'), L('Cuisine', 'Kitchen')].forEach(addRoom);
  const sig = signaturePad();
  const signer = h('input', { name: 'signer', autocomplete: 'name', required: true, maxlength: 120 }) as HTMLInputElement;
  const send = h('button', { class: 'btn', type: 'button', onclick: async () => {
    if (!sig.used() || signer.value.trim().length < 2) { out.textContent = L('Signez et indiquez votre nom.', 'Sign and enter your name.'); return; }
    const list = [...rooms.querySelectorAll<HTMLFieldSetElement>('.room')].map((r) => ({
      room: (r.querySelector('[name=room]') as HTMLInputElement).value.trim() || '—', state: (r.querySelector('[name=state]') as HTMLSelectElement).value,
      comment: (r.querySelector('[name=comment]') as HTMLInputElement).value, photos: (r as unknown as { photos: string[] }).photos }));
    send.disabled = true;
    try { await call({ action: 'inspection', phase, rooms: list, signer: signer.value, signature: sig.png() }); load(); }
    catch (x) { out.textContent = (x as Error).message; send.disabled = false; }
  } }, L('Signer et envoyer', 'Sign and send')) as HTMLButtonElement;
  return block(phase === 'arrival' ? L('État des lieux d’arrivée', 'Arrival inventory') : L('État des lieux de départ', 'Departure inventory'),
    rooms, h('button', { class: 'btn btn-line', type: 'button', onclick: () => addRoom() }, L('Ajouter une pièce', 'Add a room')),
    h('label', { class: 'field' }, h('span', {}, L('Votre nom', 'Your name')), signer),
    h('div', { class: 'field' }, h('span', {}, L('Signature', 'Signature')), sig.el, h('button', { class: 'linkish', type: 'button', onclick: () => sig.clear() }, L('Effacer', 'Clear'))),
    send, out);
}

load();
addEventListener('hashchange', load);
