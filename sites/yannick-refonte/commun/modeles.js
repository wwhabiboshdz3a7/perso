// Modèles de publication : chaque modèle dessine sur un canvas à partir d'une photo, de quelques champs
// et de la DA du site (couleurs, polices, logo). t = avancement de l'animation (1 = image finale).
import { POLICES } from './donnees.js';

export const FORMATS = {
  post: { nom: 'Publication', l: 1080, h: 1350, ratio: '4:5' },
  story: { nom: 'Story / Reel', l: 1080, h: 1920, ratio: '9:16' },
};

const lim = (v) => Math.max(0, Math.min(1, v));
const doux = (v) => 1 - Math.pow(1 - lim(v), 3);
const phase = (t, a, b) => doux((t - a) / (b - a));

export async function chargerPolices() {
  const f = ["800 80px 'Archivo'", "600 40px 'Archivo'", "400 40px 'Archivo'", "700 80px 'Montserrat'", "800 80px 'Montserrat'", "600 40px 'Montserrat'", "400 40px 'Montserrat'", "800 80px 'Barlow Condensed'", "700 80px 'Barlow Condensed'", "600 80px 'Lora'", "italic 400 40px 'Lora'", "700 40px 'DM Sans'", "500 40px 'DM Sans'", "400 40px 'DM Sans'"];
  try { await Promise.all(f.map((x) => document.fonts.load(x))); } catch {}
}

function polices(da) {
  const p = POLICES[da.police] || POLICES.archivo;
  return {
    large: !!p.large,
    titre: (px) => `${p.poidsTitre} ${px}px ${p.titre}`,
    texte: (px, poids = 400) => `${poids} ${px}px ${p.texte}`,
    majuscules: da.police === 'sport',
  };
}

function couvrir(ctx, img, x, y, w, h, focusY = 0.38, zoom = 1) {
  if (!img) { const g = ctx.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, '#2a3a4f'); g.addColorStop(1, '#0d1520'); ctx.fillStyle = g; ctx.fillRect(x, y, w, h); return; }
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  const s = Math.max(w / iw, h / ih) * zoom;
  const dw = iw * s, dh = ih * s;
  const dx = x + (w - dw) / 2, dy = y + (h - dh) * focusY;
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.drawImage(img, dx, dy, dw, dh); ctx.restore();
}

function lignes(ctx, texte, largeur) {
  const res = [];
  for (const para of String(texte || '').split('\n')) {
    let l = '';
    for (const mot of para.split(/\s+/).filter(Boolean)) {
      const essai = l ? l + ' ' + mot : mot;
      if (ctx.measureText(essai).width > largeur && l) { res.push(l); l = mot; } else l = essai;
    }
    res.push(l);
  }
  return res;
}

// Écrit un bloc de texte ; renvoie la hauteur utilisée
function bloc(ctx, texte, x, y, largeur, interligne, max = 99) {
  const ls = lignes(ctx, texte, largeur).slice(0, max);
  ls.forEach((l, i) => ctx.fillText(l, x, y + i * interligne));
  return ls.length * interligne;
}

function rgba(hex, a) {
  const h = hex.replace('#', ''); const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

// Dessine le logo sans le déformer ; renvoie la largeur occupée
function monogramme(ctx, da, ident, x, y, taille, logoImg) {
  if (logoImg) { const r = (logoImg.naturalWidth || logoImg.width) / (logoImg.naturalHeight || logoImg.height); ctx.drawImage(logoImg, x, y, taille * r, taille); return taille * r; }
  ctx.fillStyle = da.couleurs.accent;
  ctx.beginPath(); ctx.roundRect(x, y, taille, taille, taille * 0.22); ctx.fill();
  ctx.fillStyle = da.couleurs.fond;
  ctx.font = `800 ${taille * 0.5}px 'Barlow Condensed', sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const mots = (ident.agence || 'YB').split(/\s+/);
  const init = /^[A-Z0-9]{2,3}$/.test(mots[0]) ? mots[0] : mots.map((m) => m[0]).join('').slice(0, 2).toUpperCase();
  ctx.fillText(init, x + taille / 2, y + taille / 2 + taille * 0.03);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  return taille;
}

// Bandeau de marque commun : logo, agence, titre officiel, adresse du site
function bandeau(ctx, W, H, ident, da, logoImg, t, sombre = true) {
  const p = polices(da), hB = Math.round(H * 0.105), y = H - hB;
  const a = phase(t, 0.55, 0.8);
  ctx.save(); ctx.globalAlpha = a; ctx.translate(0, (1 - a) * 40);
  ctx.fillStyle = sombre ? da.couleurs.fond : da.couleurs.clair; ctx.fillRect(0, y, W, hB);
  ctx.fillStyle = da.couleurs.accent; ctx.fillRect(0, y, W * a, 6);
  const m = 64, large = logoImg && (logoImg.naturalWidth || logoImg.width) / (logoImg.naturalHeight || logoImg.height) > 1.6;
  const tl = large ? hB * 0.56 : hB * 0.5;
  const lw = monogramme(ctx, da, ident, m, y + (hB - tl) / 2, tl, logoImg);
  ctx.fillStyle = sombre ? da.couleurs.clair : da.couleurs.fond;
  if (large) { // le logo porte déjà le nom de l'agence : on n'ajoute que le titre
    ctx.globalAlpha = a * 0.8; ctx.font = p.texte(20, 500); ctx.fillText(ident.titre, m + lw + 30, y + hB / 2 + 7);
  } else {
    ctx.font = p.texte(30, 700); ctx.fillText(ident.agence, m + lw + 22, y + hB / 2 - 4);
    ctx.globalAlpha = a * 0.75; ctx.font = p.texte(19, 400);
    ctx.fillText(ident.titre, m + lw + 22, y + hB / 2 + 26);
  }
  ctx.globalAlpha = a; ctx.textAlign = 'right'; ctx.fillStyle = da.couleurs.accent; ctx.font = p.texte(26, 700);
  ctx.fillText(ident.site, W - m, y + hB / 2 + 9); ctx.textAlign = 'left';
  ctx.restore();
  return hB;
}

function etiquette(ctx, texte, x, y, da, t, a0 = 0.08) {
  const a = phase(t, a0, a0 + 0.2);
  ctx.save(); ctx.globalAlpha = a; ctx.font = "700 28px 'DM Sans', sans-serif"; ctx.letterSpacing = '3px';
  const w = ctx.measureText(texte.toUpperCase()).width + 44;
  ctx.fillStyle = da.couleurs.accent; ctx.beginPath(); ctx.roundRect(x - (1 - a) * 60, y, w, 54, 27); ctx.fill();
  ctx.fillStyle = da.couleurs.fond; ctx.fillText(texte.toUpperCase(), x + 22 - (1 - a) * 60, y + 37);
  ctx.restore();
}

function titreGros(ctx, texte, x, y, largeur, px, da, t, a0, couleur, max = 4) {
  const p = polices(da); const a = phase(t, a0, a0 + 0.25);
  ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = couleur; ctx.font = p.titre(px); if (p.large) ctx.fontStretch = 'expanded';
  const txt = p.majuscules ? String(texte).toUpperCase() : texte;
  const ls = lignes(ctx, txt, largeur).slice(0, max);
  ls.forEach((l, i) => ctx.fillText(l, x, y + i * px * 0.98 + (1 - a) * 50));
  ctx.restore();
  return ls.length * px * 0.98;
}

export const MODELES = [
  {
    id: 'match', nom: 'Jour de match', aide: 'Au bord du terrain, avec vos joueurs.',
    champs: [['titre', 'Titre', 'Aix U19 – Marseille U19'], ['texte', 'Score ou mot-clé', '2 – 1 · Belle victoire du groupe']],
    dessiner(ctx, W, H, o) {
      const { da, ident, t } = o;
      couvrir(ctx, o.photo, 0, 0, W, H, 0.35, 1.12 - 0.12 * doux(t));
      const g = ctx.createLinearGradient(0, H * 0.35, 0, H); g.addColorStop(0, rgba(da.couleurs.fond, 0)); g.addColorStop(0.75, rgba(da.couleurs.fond, 0.92)); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      etiquette(ctx, 'Jour de match', 64, 64, da, t);
      const hB = H * 0.105, base = H - hB - 70;
      ctx.save(); ctx.globalAlpha = phase(t, 0.35, 0.6); ctx.fillStyle = da.couleurs.accent; ctx.font = polices(da).texte(40, 700);
      ctx.fillText(o.champs.texte || '', 64, base); ctx.restore();
      ctx.font = polices(da).titre(118);
      const n = lignes(ctx, polices(da).majuscules ? String(o.champs.titre).toUpperCase() : o.champs.titre, W - 128).slice(0, 3).length;
      titreGros(ctx, o.champs.titre, 64, base - 70 - (n - 1) * 116, W - 128, 118, da, t, 0.18, da.couleurs.clair, 3);
      bandeau(ctx, W, H, ident, da, o.logo, t);
    },
  },
  {
    id: 'parcours', nom: 'Le parcours', aide: 'Une signature racontée, avec accord écrit.', accord: true,
    champs: [['titre', 'Joueur (avec son accord)', 'Rod Fanni'], ['depart', 'Point de départ', 'Olympique de Marseille'], ['demarches', 'Démarches', 'Accompagnement du transfert'], ['resultat', 'Résultat', 'Impact de Montréal (MLS), 2018']],
    dessiner(ctx, W, H, o) {
      const { da, ident, t } = o; const p = polices(da);
      ctx.fillStyle = da.couleurs.fond; ctx.fillRect(0, 0, W, H);
      const hp = H * 0.5; couvrir(ctx, o.photo, 0, 0, W, hp, 0.3, 1.08 - 0.08 * doux(t));
      const g = ctx.createLinearGradient(0, hp * 0.55, 0, hp); g.addColorStop(0, rgba(da.couleurs.fond, 0)); g.addColorStop(1, da.couleurs.fond); ctx.fillStyle = g; ctx.fillRect(0, 0, W, hp);
      etiquette(ctx, 'Le parcours', 64, 64, da, t);
      let y = hp + 40;
      y += titreGros(ctx, o.champs.titre, 64, y + 60, W - 128, 84, da, t, 0.15, da.couleurs.clair, 2) + 50;
      [['Départ', o.champs.depart], ['Démarches', o.champs.demarches], ['Résultat', o.champs.resultat]].forEach(([k, v], i) => {
        const a = phase(t, 0.3 + i * 0.08, 0.5 + i * 0.08);
        ctx.save(); ctx.globalAlpha = a; ctx.translate((1 - a) * 40, 0);
        ctx.fillStyle = da.couleurs.accent; ctx.beginPath(); ctx.arc(80, y - 10, 12, 0, 7); ctx.fill();
        ctx.font = p.texte(24, 700); ctx.fillText(k.toUpperCase(), 112, y);
        ctx.fillStyle = da.couleurs.clair; ctx.font = p.texte(36, 500); const h = bloc(ctx, v || '', 112, y + 46, W - 190, 44, 2);
        ctx.restore(); y += 70 + h;
      });
      bandeau(ctx, W, H, ident, da, o.logo, t);
    },
  },
  {
    id: 'avant', nom: 'Avant de signer', aide: 'Une question, une réponse claire.',
    champs: [['titre', 'Question', "Qui paie l'agent ?"], ['texte', 'Réponse', "C'est le contrat qui le dit : le joueur ou le club. Jamais plus de 10 % du montant du contrat."]],
    dessiner(ctx, W, H, o) {
      const { da, ident, t } = o; const p = polices(da);
      ctx.fillStyle = da.couleurs.clair; ctx.fillRect(0, 0, W, H);
      if (o.photo) { ctx.save(); ctx.globalAlpha = 0.14; couvrir(ctx, o.photo, 0, 0, W, H, 0.4); ctx.restore(); }
      ctx.fillStyle = da.couleurs.accent; ctx.fillRect(0, 0, 18, H * phase(t, 0, 0.4));
      etiquette(ctx, 'Avant de signer', 80, 90, da, t);
      ctx.save(); ctx.globalAlpha = phase(t, 0.1, 0.3); ctx.fillStyle = da.couleurs.accent; ctx.font = `800 300px 'Barlow Condensed', sans-serif`; ctx.fillText('?', W - 220, 360); ctx.restore();
      const hT = titreGros(ctx, o.champs.titre, 80, H * 0.3, W - 200, 116, da, t, 0.15, da.couleurs.fond, 4);
      const a = phase(t, 0.38, 0.62);
      ctx.save(); ctx.globalAlpha = a; ctx.translate(0, (1 - a) * 30); ctx.fillStyle = da.couleurs.fond; ctx.font = p.texte(48, 400);
      bloc(ctx, o.champs.texte, 80, H * 0.3 + hT + 50, W - 180, 66, 7); ctx.restore();
      bandeau(ctx, W, H, ident, da, o.logo, t);
    },
  },
  {
    id: 'verifiez', nom: 'Vérifiez-moi', aide: 'Votre licence, vérifiable en trois étapes.',
    champs: [['titre', 'Titre', 'Vérifiez ma licence en 3 étapes'], ['texte', 'Phrase de fin', 'Un agent sérieux se vérifie. Moi aussi.']],
    dessiner(ctx, W, H, o) {
      const { da, ident, t } = o; const p = polices(da);
      ctx.fillStyle = da.couleurs.fond; ctx.fillRect(0, 0, W, H);
      const r = W * (H > W * 1.5 ? 0.3 : 0.22), cx = W - r - 60, cy = r + 80;
      const a0 = phase(t, 0, 0.3);
      ctx.save(); ctx.globalAlpha = a0; ctx.beginPath(); ctx.arc(cx, cy, r * (0.9 + 0.1 * a0), 0, 7); ctx.clip(); couvrir(ctx, o.photo, cx - r, cy - r, 2 * r, 2 * r, 0.3); ctx.restore();
      ctx.save(); ctx.globalAlpha = a0; ctx.strokeStyle = da.couleurs.accent; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(cx, cy, r + 14, -1.57, -1.57 + 6.283 * a0); ctx.stroke(); ctx.restore();
      etiquette(ctx, 'Vérifiez-moi', 64, 80, da, t);
      let y = cy + r + 100;
      y += titreGros(ctx, o.champs.titre, 64, y, W - 128, 84, da, t, 0.15, da.couleurs.clair, 2) + 34;
      [['Le titre exact', ident.titre], ['Le numéro de licence', ident.licence ? `n° ${ident.licence}` : 'Demandez-le, il est personnel'], ['La liste officielle', 'Registre public des agents FIFA']].forEach(([k, v], i) => {
        const a = phase(t, 0.3 + i * 0.08, 0.5 + i * 0.08);
        ctx.save(); ctx.globalAlpha = a; ctx.translate((1 - a) * 40, 0);
        ctx.fillStyle = da.couleurs.accent; ctx.font = p.titre(60); ctx.fillText(String(i + 1), 64, y + 34);
        ctx.font = p.texte(32, 700); ctx.fillStyle = da.couleurs.clair; ctx.fillText(k, 130, y);
        ctx.globalAlpha = a * 0.8; ctx.font = p.texte(25, 400); bloc(ctx, v, 130, y + 36, W - 200, 32, 2);
        ctx.restore(); y += 104;
      });
      const af = phase(t, 0.5, 0.7); ctx.save(); ctx.globalAlpha = af; ctx.fillStyle = da.couleurs.accent; ctx.font = p.texte(30, 500); ctx.fillText(o.champs.texte || '', 64, Math.min(y + 10, H * 0.86)); ctx.restore();
      bandeau(ctx, W, H, ident, da, o.logo, t);
    },
  },
  {
    id: 'conseil', nom: 'Le conseil', aide: 'Une phrase forte sur votre photo.',
    champs: [['titre', 'Phrase', 'Le talent ouvre la porte. Le travail la garde ouverte.'], ['texte', 'Signature', 'Yannick']],
    dessiner(ctx, W, H, o) {
      const { da, ident, t } = o; const p = polices(da);
      couvrir(ctx, o.photo, 0, 0, W, H, 0.4, 1.1 - 0.1 * doux(t));
      ctx.fillStyle = rgba(da.couleurs.fond, 0.62); ctx.fillRect(0, 0, W, H);
      ctx.save(); ctx.globalAlpha = phase(t, 0.05, 0.25); ctx.fillStyle = da.couleurs.accent; ctx.font = `600 260px 'Lora', serif`; ctx.fillText('“', 50, H * 0.32); ctx.restore();
      ctx.font = p.titre(104); const txt = p.majuscules ? String(o.champs.titre).toUpperCase() : o.champs.titre;
      const n = lignes(ctx, txt, W - 160).slice(0, 6).length; const y0 = H * 0.46 - (n * 102) / 2 + 60;
      titreGros(ctx, o.champs.titre, 80, y0, W - 160, 104, da, t, 0.15, da.couleurs.clair, 6);
      const a = phase(t, 0.45, 0.65); ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = da.couleurs.accent; ctx.fillRect(80, y0 + n * 102 + 10, 90 * a, 6);
      ctx.font = `italic 400 44px 'Lora', serif`; ctx.fillText(o.champs.texte || ident.prenom, 190, y0 + n * 102 + 28); ctx.restore();
      bandeau(ctx, W, H, ident, da, o.logo, t);
    },
  },
  {
    id: 'annonce', nom: "L'annonce", aide: 'Une détection, un événement, un déplacement.',
    champs: [['titre', 'Événement', 'Journée de détection U15 – U17'], ['date', 'Date (JJ/MM)', '14/02'], ['texte', 'Lieu', 'Aix-en-Provence']],
    dessiner(ctx, W, H, o) {
      const { da, ident, t } = o; const p = polices(da);
      ctx.fillStyle = da.couleurs.fond; ctx.fillRect(0, 0, W, H);
      const a = phase(t, 0, 0.35);
      ctx.save(); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(W * (0.25 + 0.45 * a), 0); ctx.lineTo(W * (0.08 + 0.37 * a), H * 0.62); ctx.lineTo(0, H * 0.62); ctx.closePath(); ctx.clip();
      couvrir(ctx, o.photo, 0, 0, W * 0.72, H * 0.62, 0.35); ctx.restore();
      const [jj, mm] = String(o.champs.date || '').split('/');
      const mois = ['', 'JANV', 'FÉVR', 'MARS', 'AVR', 'MAI', 'JUIN', 'JUIL', 'AOÛT', 'SEPT', 'OCT', 'NOV', 'DÉC'][+mm] || '';
      const ad = phase(t, 0.2, 0.45);
      ctx.save(); ctx.globalAlpha = ad; ctx.textAlign = 'right'; ctx.fillStyle = da.couleurs.accent; ctx.font = `800 260px 'Barlow Condensed', sans-serif`; ctx.fillText(jj || '', W - 64, 300 + (1 - ad) * 40);
      ctx.fillStyle = da.couleurs.clair; ctx.font = `800 90px 'Barlow Condensed', sans-serif`; ctx.fillText(mois, W - 64, 400); ctx.restore();
      etiquette(ctx, 'Annonce', 64, H * 0.62 + 60, da, t, 0.25);
      const hT = titreGros(ctx, o.champs.titre, 64, H * 0.62 + 210, W - 128, 92, da, t, 0.32, da.couleurs.clair, 3);
      const al = phase(t, 0.45, 0.65); ctx.save(); ctx.globalAlpha = al; ctx.fillStyle = da.couleurs.accent; ctx.font = p.texte(34, 500); ctx.fillText(o.champs.texte || '', 64, H * 0.62 + 210 + hT + 30); ctx.restore();
      bandeau(ctx, W, H, ident, da, o.logo, t);
    },
  },
];

export function valeursParDefaut(modele, ident) {
  const v = {}; for (const [k, , d] of modele.champs) v[k] = d;
  if (modele.id === 'conseil') v.texte = ident.prenom;
  return v;
}

export function dessiner(canvas, modele, format, o) {
  const f = FORMATS[format];
  if (canvas.width !== f.l) canvas.width = f.l;
  if (canvas.height !== f.h) canvas.height = f.h;
  const ctx = canvas.getContext('2d');
  ctx.save(); ctx.clearRect(0, 0, f.l, f.h);
  modele.dessiner(ctx, f.l, f.h, { ...o, da: o.ident.couleurs ? { couleurs: o.ident.couleurs, police: o.ident.police } : o.da, t: o.t ?? 1 });
  ctx.restore();
}

// Photo d'exemple (dessinée) : un terrain sous les projecteurs, pour tester sans photo
export function photoExemple(variante = 0) {
  const c = document.createElement('canvas'); c.width = 1200; c.height = 1500; const x = c.getContext('2d');
  const ciel = x.createLinearGradient(0, 0, 0, 700); ciel.addColorStop(0, ['#0b1624', '#1a1030', '#0c1a14'][variante % 3]); ciel.addColorStop(1, '#22344a'); x.fillStyle = ciel; x.fillRect(0, 0, 1200, 700);
  for (const [px, py] of [[180, 120], [1020, 140]]) { const g = x.createRadialGradient(px, py, 0, px, py, 420); g.addColorStop(0, 'rgba(255,250,225,.95)'); g.addColorStop(0.12, 'rgba(255,245,210,.35)'); g.addColorStop(1, 'rgba(255,245,210,0)'); x.fillStyle = g; x.fillRect(0, 0, 1200, 900); }
  x.fillStyle = '#1b2533'; x.fillRect(0, 560, 1200, 120);
  for (let i = 0; i < 9; i++) { x.fillStyle = i % 2 ? '#2f7a3f' : '#2a6f39'; x.beginPath(); x.moveTo(0, 680 + i * 92); x.lineTo(1200, 680 + i * 92); x.lineTo(1200, 680 + (i + 1) * 92); x.lineTo(0, 680 + (i + 1) * 92); x.fill(); }
  x.strokeStyle = 'rgba(255,255,255,.7)'; x.lineWidth = 6; x.beginPath(); x.ellipse(600, 1050, 360, 120, 0, 0, 7); x.stroke(); x.beginPath(); x.moveTo(0, 1050); x.lineTo(1200, 1050); x.stroke();
  // silhouette de joueur
  x.fillStyle = '#0d141d'; x.beginPath(); x.arc(620, 600, 70, 0, 7); x.fill();
  x.beginPath(); x.moveTo(520, 690); x.quadraticCurveTo(620, 650, 720, 690); x.lineTo(760, 960); x.lineTo(700, 980); x.lineTo(690, 1300); x.lineTo(630, 1300); x.lineTo(615, 1010); x.lineTo(590, 1300); x.lineTo(530, 1300); x.lineTo(540, 980); x.lineTo(480, 960); x.closePath(); x.fill();
  x.fillStyle = '#f4f4f4'; x.beginPath(); x.arc(800, 1290, 46, 0, 7); x.fill(); x.fillStyle = '#111'; x.beginPath(); x.arc(800, 1290, 16, 0, 7); x.fill();
  return c;
}
