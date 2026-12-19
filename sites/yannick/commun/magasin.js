// Stockage local (démo) : tout est gardé dans le navigateur. En production : base de données du client.
import { CLE, DEFAUT, POLICES } from './donnees.js';

const copie = (o) => JSON.parse(JSON.stringify(o));
function fusion(base, ajout) {
  if (Array.isArray(base) || typeof base !== 'object' || base === null) return ajout === undefined ? base : ajout;
  const r = { ...base };
  for (const k of Object.keys(ajout || {})) r[k] = (k in base) ? fusion(base[k], ajout[k]) : ajout[k];
  return r;
}

export function charger() {
  try {
    const brut = localStorage.getItem(CLE);
    if (!brut) return copie(DEFAUT);
    return fusion(copie(DEFAUT), JSON.parse(brut));
  } catch { return copie(DEFAUT); }
}

export function enregistrer(d) {
  try { localStorage.setItem(CLE, JSON.stringify(d)); return true; }
  catch (e) { console.warn('Stockage plein', e); return false; }
}

export function reinitialiser() { localStorage.removeItem(CLE); return copie(DEFAUT); }

export function surChangement(fn) {
  window.addEventListener('storage', (e) => { if (e.key === CLE) fn(charger()); });
}

// Applique la DA (couleurs + polices) en variables CSS
export function appliquerDA(d, el = document.documentElement) {
  const c = d.identite.couleurs, p = POLICES[d.identite.police] || POLICES.sport;
  el.style.setProperty('--fond', c.fond);
  el.style.setProperty('--accent', c.accent);
  el.style.setProperty('--clair', c.clair);
  el.style.setProperty('--police-titre', p.titre);
  el.style.setProperty('--poids-titre', p.poidsTitre);
  el.style.setProperty('--police-texte', p.texte);
}

export const echapper = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));

export function dateFr(iso, options = { day: 'numeric', month: 'long', year: 'numeric' }) {
  try { return new Date(iso).toLocaleDateString('fr-FR', options); } catch { return ''; }
}
