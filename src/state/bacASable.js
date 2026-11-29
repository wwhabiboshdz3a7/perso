// Bac à sable : quelle démo est ouverte, et quelle démo préremplit le contact.
//
// La démo ouverte est portée par l'adresse (`#demo=<identifiant>`) : le lien
// peut être envoyé tel quel à un prospect, et le bouton « précédent » referme.
//
// Historique : ouvrir une démo ajoute une entrée ; la refermer revient à
// l'entrée précédente au lieu d'en empiler une nouvelle. « Précédent » après
// une fermeture ne rouvre donc jamais la démo.
import { useSyncExternalStore } from 'react';
import { demoParId } from '../data/demos.js';
import { allerVers } from './scene.js';

const PREFIXE = '#demo=';
// Marque les entrées d'historique ajoutées par cette page (et non par une
// visite précédente : `history.state` survit au rechargement de la page).
const JETON = Math.random().toString(36).slice(2);
// Longueur de l'historique juste après l'ouverture. Si la démo a navigué dans
// son cadre, elle a ajouté ses propres entrées : revenir en arrière ne
// refermerait pas le bac, on remplace alors l'adresse.
let longueurOuverture = 0;
// Position de la page et élément actif au moment de l'ouverture : on les
// retrouve à la fermeture (voir revenir()).
let ouverture = null;
const ecouteurs = new Set();
// Démo ou formule à préremplir dans le formulaire. Un nouvel objet à chaque
// demande : le formulaire réagit même si l'on redemande la même chose.
let souhait = { id: null, formule: null, jeton: 0 };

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

/** Identifiant lu dans l'adresse, ou `null`. Une adresse mal encodée (`#demo=%`) n'ouvre rien. */
function lireIdentifiant() {
  const ancre = window.location.hash;
  if (!ancre.startsWith(PREFIXE)) return null;
  try {
    return decodeURIComponent(ancre.slice(PREFIXE.length)) || null;
  } catch {
    return null;
  }
}

const adresseSansAncre = () => window.location.pathname + window.location.search;

/**
 * Ouvre une démo dans le bac à sable (met à jour l'adresse). Si une démo est
 * déjà ouverte (démo jumelle), elle est remplacée sans nouvelle entrée d'historique.
 */
export function ouvrirDemo(id) {
  if (!demoParId(id)) return;
  const adresse = `${PREFIXE}${encodeURIComponent(id)}`;
  if (lireIdentifiant()) {
    window.history.replaceState(window.history.state, '', adresse);
  } else {
    ouverture = { y: window.scrollY, element: document.activeElement };
    window.history.pushState({ bac: JETON }, '', adresse);
    longueurOuverture = window.history.length;
  }
  publier();
}

// Retour dans l'historique vers une entrée qui porte une ancre (`#showroom`) :
// le navigateur fait défiler la page jusqu'à la section et lui donne le focus.
// Après la fermeture du bac (Échap, bouton, « précédent »), on remet la page
// là où le visiteur l'avait laissée, et le focus sur ce qui avait ouvert la démo.
function revenir() {
  if (!ouverture || lireIdentifiant()) return;
  const { y, element } = ouverture;
  ouverture = null;
  if (Math.abs(window.scrollY - y) > 1) allerVers(y, { immediat: true });
  if (element?.isConnected && element !== document.body) element.focus({ preventScroll: true });
}
if (typeof window !== 'undefined') {
  // `hashchange` part après le défilement et le focus imposés par le navigateur.
  window.addEventListener('hashchange', revenir);
}

/**
 * Referme le bac à sable. Retourne une promesse résolue quand l'adresse ne
 * désigne plus aucune démo (le retour dans l'historique est asynchrone).
 */
export function fermerDemo() {
  if (!lireIdentifiant()) return Promise.resolve();
  if (window.history.state?.bac === JETON && window.history.length === longueurOuverture) {
    // Ouverte depuis le site : on revient simplement à l'entrée précédente.
    return new Promise((resoudre) => {
      let fini = false;
      let secours = 0;
      const terminer = () => {
        if (fini) return;
        fini = true;
        window.removeEventListener('hashchange', terminer);
        window.clearTimeout(secours);
        // Si le navigateur n'a pas pu revenir en arrière, on nettoie l'adresse.
        if (lireIdentifiant()) {
          window.history.replaceState(null, '', adresseSansAncre());
          publier();
          revenir();
        }
        resoudre();
      };
      secours = window.setTimeout(terminer, 1500);
      // L'ancre change forcément (#demo=… → autre chose) : `hashchange` suit le retour.
      window.addEventListener('hashchange', terminer);
      window.history.back();
    });
  }
  // Arrivée par un lien direct : on retire la démo de l'adresse, sans ajouter d'entrée.
  window.history.replaceState(null, '', adresseSansAncre());
  publier();
  revenir();
  return Promise.resolve();
}

/** Démo actuellement ouverte (objet de src/data/demos.js) ou `null`. */
export function useDemoOuverte() {
  const id = useSyncExternalStore(abonner, lireIdentifiant, () => null);
  return id ? demoParId(id) : null;
}

/** Lien direct vers une démo, à partager. */
export function lienDirect(id) {
  return `${window.location.origin}${adresseSansAncre()}${PREFIXE}${encodeURIComponent(id)}`;
}

/** « Commander une architecture similaire » : mémorise la démo pour le formulaire de contact. */
export function souhaiterDemo(id) {
  souhait = { id: id && demoParId(id) ? id : null, formule: null, jeton: souhait.jeton + 1 };
  publier();
}

/** « Choisir cette formule » (section Formules) : mémorise la formule pour le formulaire de contact. */
export function souhaiterFormule(nom) {
  souhait = { id: null, formule: nom || null, jeton: souhait.jeton + 1 };
  publier();
}

/**
 * Dernière demande de préremplissage : `{ id, formule, jeton }`. `jeton` change
 * à chaque appel de souhaiterDemo() ou souhaiterFormule(), même pour une demande identique.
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
