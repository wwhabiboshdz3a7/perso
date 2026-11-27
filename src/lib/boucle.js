// Une seule boucle d'animation pour toute l'interface (défilement, état de la
// scène, curseur). La 3D a sa propre boucle de rendu et lit l'état partagé.

const taches = [];
let identifiant = 0;
let dernier = 0;

function image(maintenant) {
  // Pas de temps borné : un onglet réveillé ne provoque pas de saut.
  const dt = dernier ? Math.min((maintenant - dernier) / 1000, 0.1) : 1 / 60;
  dernier = maintenant;
  for (let i = 0; i < taches.length; i += 1) taches[i].fonction(dt, maintenant);
  identifiant = requestAnimationFrame(image);
}

function demarrer() {
  if (!identifiant && taches.length && !document.hidden) {
    dernier = 0;
    identifiant = requestAnimationFrame(image);
  }
}

function arreter() {
  cancelAnimationFrame(identifiant);
  identifiant = 0;
}

if (typeof document !== 'undefined') {
  // Pause quand l'onglet est masqué.
  document.addEventListener('visibilitychange', () => (document.hidden ? arreter() : demarrer()));
}

/**
 * Inscrit une fonction appelée à chaque image : `fonction(dt, maintenant)`.
 * `ordre` faible = appelée en premier. Retourne la fonction de désinscription.
 */
export function surImage(fonction, ordre = 0) {
  const tache = { fonction, ordre };
  taches.push(tache);
  taches.sort((a, b) => a.ordre - b.ordre);
  demarrer();
  return () => {
    const indice = taches.indexOf(tache);
    if (indice >= 0) taches.splice(indice, 1);
    if (!taches.length) arreter();
  };
}
