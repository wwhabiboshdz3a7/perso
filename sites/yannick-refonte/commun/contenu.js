// Morceaux partagés par les deux versions du site.
import { echapper as e, dateFr } from './magasin.js';

// Fichiers de la marque, résolus quel que soit le dossier de la page (racine, immersif/, studio/)
const url = (f) => new URL(`./marque/${f}`, import.meta.url).href;
export const MARQUE = {
  logo: url('logo-ybsm-1200.png'),
  logoSombre: url('logo-ybsm-sombre-1200.png'),
  mono: url('mono-ybsm.png'),
  barre: url('barre-or.svg'),
  photoTransfert: url('rod-fanni-montreal-2018.jpg'),
};
export const logoDe = (i) => i.logo || MARQUE.logo;
export const photoTransfert = (s) => s.transfert.photo || MARQUE.photoTransfert;

export function barreDemo(courant, racine) {
  const l = (id, href, txt) => `<a href="${racine}${href}"${courant === id ? ' aria-current="page"' : ''}>${txt}</a>`;
  return `<div class="demo-barre"><b>Démo NODEA</b>${l('base', '', 'Version de base')}${l('immersif', 'immersif/', 'Version immersive')}${l('studio', 'studio/', 'Tableau de bord et studio')}</div>`;
}

export function initiales(ident) { return ident.sigle || 'YBSM'; }

export function postsDuSite(d) {
  return d.posts.filter((p) => p.surSite && p.statut === 'publie').sort((a, b) => (b.date || '').localeCompare(a.date || ''));
}

export function carteActu(p) {
  return `<article class="actu"><div class="actu-img">${p.image ? `<img src="${p.image}" alt="${e(p.titre)}" loading="lazy">` : ''}</div>
  <div class="actu-txt"><span class="actu-date">${e(dateFr(p.date))}</span><h3>${e(p.titre)}</h3><p>${e((p.legende || '').split('\n')[1] || '')}</p></div></article>`;
}

// Titre en deux temps : la partie après la virgule passe en or (« Un agent proche, un réseau ouvert »)
export function titreOr(t) {
  const i = t.indexOf(',');
  return i < 0 ? e(t) : `${e(t.slice(0, i + 1))} <em>${e(t.slice(i + 1).trim())}</em>`;
}

export const mailto = (i, sujet) => `mailto:${i.email}?subject=${encodeURIComponent(sujet)}`;

export const SUJETS = {
  joueur: ['Je suis joueur', 'Joueur : présentation et projet'],
  famille: ['Je suis un parent', 'Famille : demande de renseignements'],
  club: ['Je représente un club', 'Club : recherche de profil'],
};

export function mentionsLegales(i) {
  return `Éditeur : ${e(i.nomComplet)}, ${e(i.agence)}, ${e(i.ville)} · ${e(i.email)}. Hébergement : à compléter à la mise en ligne. Les photos sont publiées avec l'accord des personnes représentées.`;
}
