// Petits morceaux partagés par les deux versions du site.
import { echapper as e, dateFr } from './magasin.js';

export function barreDemo(courant, racine) {
  const l = (id, href, txt) => `<a href="${racine}${href}"${courant === id ? ' aria-current="page"' : ''}>${txt}</a>`;
  return `<div class="demo-barre"><b>DÉMO NODEA</b><span>Données fictives</span>${l('base', '', 'Version de base')}${l('immersif', 'immersif/', 'Version immersive')}${l('studio', 'studio/', 'Tableau de bord')}</div>`;
}

export function initiales(ident) {
  const mots = (ident.agence || 'YB').split(/\s+/);
  if (/^[A-Z0-9]{2,3}$/.test(mots[0])) return mots[0];
  return mots.map((m) => m[0]).join('').slice(0, 2).toUpperCase();
}

export function postsDuSite(d) {
  return d.posts.filter((p) => p.surSite && p.statut === 'publie').sort((a, b) => (b.date || '').localeCompare(a.date || ''));
}

export function carteActu(p) {
  return `<article class="actu"><div class="actu-img">${p.image ? `<img src="${p.image}" alt="${e(p.titre)}" loading="lazy">` : ''}</div>
  <div class="actu-txt"><span class="actu-date">${e(dateFr(p.date))}</span><h3>${e(p.titre)}</h3><p>${e((p.legende || '').split('\n')[1] || '')}</p></div></article>`;
}

// Assistant de questions (démo : réponses tirées des pages du site ; en production : IA Claude)
export function repondre(question, d) {
  const q = question.toLowerCase();
  const mots = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/\W+/).filter((m) => m.length > 3);
  const qm = mots(q);
  let best = null, score = 0;
  for (const [question2, rep] of d.site.faq) {
    const s = mots(question2 + ' ' + rep).filter((m) => qm.includes(m)).length;
    if (s > score) { score = s; best = rep; }
  }
  if (/(mineur|\b1[0-7]\s?ans|fils|fille|enfant)/.test(q)) return d.site.faq.find((f) => /16 ans/.test(f[0]))?.[1] || best;
  if (/(pai|combien|prix|tarif|commission|%)/.test(q)) return d.site.faq[0][1];
  if (best && score > 0) return best;
  return "Je préfère vous répondre personnellement : laissez-moi un message dans le formulaire de contact, je reviens vers vous rapidement.";
}
