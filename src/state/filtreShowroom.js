// Filtre du showroom demandé depuis une autre section (« Voir les démos Éco »
// dans la section Formules) : la collection l'applique, puis la page y descend.
import { useSyncExternalStore } from 'react';
import { allerVers } from './scene.js';

let demande = { formule: null, jeton: 0 };
const ecouteurs = new Set();

/** Affiche dans la collection les démos d'une formule ('eco' ou 'premium'), et y fait défiler la page. */
export function montrerDemos(formule) {
  demande = { formule, jeton: demande.jeton + 1 };
  ecouteurs.forEach((ecouteur) => ecouteur());
  // Après le rendu du filtre : la hauteur de la collection a pu changer.
  requestAnimationFrame(() => {
    const cible = document.getElementById('collection');
    if (cible) allerVers(cible, { decalage: -96 });
  });
}

/** Dernière demande de filtre : `{ formule, jeton }`. */
export function useDemandeFiltre() {
  return useSyncExternalStore(
    (ecouteur) => {
      ecouteurs.add(ecouteur);
      return () => ecouteurs.delete(ecouteur);
    },
    () => demande,
    () => demande,
  );
}
