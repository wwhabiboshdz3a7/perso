// Bac à sable : quelle démo est ouverte, et quelle démo préremplit le contact.
//
// La démo ouverte est portée par l'adresse (`#demo=<identifiant>`) : le lien
// peut être envoyé tel quel à un prospect, et le bouton « précédent » referme.
import { useSyncExternalStore } from 'react';
import { demoParId } from '../data/demos.js';

const PREFIXE = '#demo=';
const ecouteurs = new Set();
// Démo à préremplir dans le formulaire. Un nouvel objet à chaque demande : le
// formulaire réagit même si l'on redemande la même démo.
let souhait = { id: null, jeton: 0 };

const publier = () => ecouteurs.forEach((ecouteur) => ecouteur());

function abonner(ecouteur) {
  ecouteurs.add(ecouteur);
  window.addEventListener('hashchange', ecouteur);
  window.addEventListener('popstate', ecouteur);
  return () => {
    ecouteurs.delete(ecouteur);
    window.removeEventListener('hashchange', ecouteur);
    window.removeEventListener('popstate', ecouteur);
  };
}

function lireIdentifiant() {
  const ancre = window.location.hash;
  return ancre.startsWith(PREFIXE) ? decodeURIComponent(ancre.slice(PREFIXE.length)) : null;
}

/** Ouvre une démo dans le bac à sable (met à jour l'adresse). */
export function ouvrirDemo(id) {
  if (!demoParId(id)) return;
  window.history.pushState(null, '', `${PREFIXE}${encodeURIComponent(id)}`);
  publier();
}

/** Referme le bac à sable. */
export function fermerDemo() {
  if (!lireIdentifiant()) return;
  window.history.pushState(null, '', window.location.pathname + window.location.search);
  publier();
}

/** Démo actuellement ouverte (objet de src/data/demos.js) ou `null`. */
export function useDemoOuverte() {
  const id = useSyncExternalStore(abonner, lireIdentifiant, () => null);
  return id ? demoParId(id) : null;
}

/** Lien direct vers une démo, à partager. */
export function lienDirect(id) {
  return `${window.location.origin}${window.location.pathname}${window.location.search}${PREFIXE}${encodeURIComponent(id)}`;
}

/** « Commander une architecture similaire » : mémorise la démo pour le formulaire de contact. */
export function souhaiterDemo(id) {
  souhait = { id: id && demoParId(id) ? id : null, jeton: souhait.jeton + 1 };
  publier();
}

/**
 * Dernière demande de préremplissage : `{ id, jeton }`. `jeton` change à chaque
 * appel de souhaiterDemo(), même pour une démo identique.
 */
export function useSouhait() {
  return useSyncExternalStore(
    abonner,
    () => souhait,
    () => souhait,
  );
}

/** Démo à préremplir dans le formulaire de contact, ou `null`. */
export function useDemoSouhaitee() {
  const { id } = useSouhait();
  return id ? demoParId(id) : null;
}
