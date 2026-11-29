// Une seule boucle d'animation pour toute l'interface (défilement, état de la
// scène, curseur). La 3D a sa propre boucle de rendu et lit l'état partagé.
//
// Veille : quand rien ne bouge à l'écran (bac à sable ouvert, mouvement
// réduit, fond sans WebGL), la boucle s'endort au lieu de tourner pour rien.
// Le moindre geste (défilement, pointeur, clavier, redimensionnement) la réveille.

const taches = [];
const occupations = []; // animations en cours qui empêchent la veille (défilement fluide…)
let identifiant = 0;
let dernier = 0;
let eveilJusqua = 0;
let peutDormir = () => false;

const EVEIL = 1200; // ms d'éveil après le dernier geste

function image(maintenant) {
  identifiant = 0;
  // Pas de temps borné : un onglet réveillé ne provoque pas de saut.
  const dt = dernier ? Math.min((maintenant - dernier) / 1000, 0.1) : 1 / 60;
  dernier = maintenant;
  // Copie : une tâche peut se désinscrire pendant son propre appel.
  for (const tache of taches.slice()) if (!tache.retiree) tache.fonction(dt, maintenant);
  if (!taches.length || document.hidden) return;
  if (maintenant > eveilJusqua && peutDormir() && !occupations.some((occupee) => occupee())) {
    dernier = 0;
    return;
  }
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

/** Réveille la boucle (si elle dormait) pour au moins `duree` millisecondes. */
export function reveiller(duree = EVEIL) {
  eveilJusqua = Math.max(eveilJusqua, performance.now() + duree);
  demarrer();
}

/** Indique quand la boucle a le droit de s'endormir (fonction appelée à chaque image). */
export function definirVeille(condition) {
  peutDormir = condition;
  reveiller();
}

/** Tant que `occupee()` est vrai, la boucle reste éveillée. Retourne la désinscription. */
export function garderEveillee(occupee) {
  occupations.push(occupee);
  return () => {
    const indice = occupations.indexOf(occupee);
    if (indice >= 0) occupations.splice(indice, 1);
  };
}

if (typeof document !== 'undefined') {
  // Pause quand l'onglet est masqué.
  document.addEventListener('visibilitychange', () => (document.hidden ? arreter() : reveiller()));
  const geste = () => reveiller();
  for (const type of ['scroll', 'wheel', 'pointermove', 'pointerdown', 'touchstart', 'touchmove', 'keydown', 'resize', 'focusin']) {
    window.addEventListener(type, geste, { passive: true, capture: true });
  }
}

/**
 * Inscrit une fonction appelée à chaque image : `fonction(dt, maintenant)`.
 * `ordre` faible = appelée en premier. Retourne la fonction de désinscription.
 */
export function surImage(fonction, ordre = 0) {
  const tache = { fonction, ordre, retiree: false };
  taches.push(tache);
  taches.sort((a, b) => a.ordre - b.ordre);
  reveiller();
  return () => {
    tache.retiree = true;
    const indice = taches.indexOf(tache);
    if (indice >= 0) taches.splice(indice, 1);
    if (!taches.length) arreter();
  };
}
