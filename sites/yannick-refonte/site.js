// Version de base : les pages arrivent déjà écrites en HTML (référencement).
// Ce script ajoute la barre de démo, le menu mobile, et réaffiche le contenu
// quand Yannick l'a modifié depuis le studio (données gardées dans le navigateur).
import { CLE } from './commun/donnees.js';
import { charger, surChangement } from './commun/magasin.js';
import { barreDemo } from './commun/contenu.js';
import { corpsAccueil, corpsService, corpsContact } from './commun/gabarits.js';

const r = document.body.dataset.racine || '';
const page = document.body.dataset.page;
const $ = (id) => document.getElementById(id);
$('barre').innerHTML = barreDemo('base', r);

function reafficher(d) {
  const main = $('contenu');
  if (page === 'accueil') main.innerHTML = corpsAccueil(d, r);
  else if (page?.startsWith('service-')) main.innerHTML = corpsService(d, +page.split('-')[1], r);
  else if (page === 'contact') main.innerHTML = corpsContact(d, r);
}
if (localStorage.getItem(CLE)) reafficher(charger());
surChangement(reafficher);

// Menu sur téléphone
const tete = $('tete'), burger = $('burger');
burger.addEventListener('click', () => {
  const ouvert = tete.classList.toggle('ouvert');
  burger.setAttribute('aria-expanded', ouvert);
  burger.setAttribute('aria-label', ouvert ? 'Fermer le menu' : 'Ouvrir le menu');
});
$('nav').addEventListener('click', (ev) => { if (ev.target.closest('a')) { tete.classList.remove('ouvert'); burger.setAttribute('aria-expanded', false); } });
addEventListener('scroll', () => tete.classList.toggle('collee', scrollY > 8), { passive: true });
