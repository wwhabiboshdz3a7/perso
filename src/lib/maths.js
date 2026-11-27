// Petites fonctions mathématiques partagées par l'interface et la scène 3D.

export const borner = (valeur, min = 0, max = 1) => Math.min(max, Math.max(min, valeur));

export const melanger = (a, b, t) => a + (b - a) * t;

/** Interpolation lisse entre deux seuils (0 avant `a`, 1 après `b`). */
export function seuilDoux(a, b, x) {
  const t = borner((x - a) / (b - a || 1e-6));
  return t * t * (3 - 2 * t);
}

/**
 * Amortissement indépendant de la cadence d'images : rapproche `actuel` de `cible`.
 * `raideur` élevée = réponse vive ; faible = réponse lente et épaisse.
 */
export function amortir(actuel, cible, raideur, dt) {
  return actuel + (cible - actuel) * (1 - Math.exp(-raideur * dt));
}

export const sortieExpo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
export const sortieCubique = (t) => 1 - Math.pow(1 - t, 3);
export const entreeSortie = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** Générateur pseudo-aléatoire déterministe (mulberry32) : même graine, même scène. */
export function hasard(graine = 1) {
  let etat = graine >>> 0;
  return () => {
    etat = (etat + 0x6d2b79f5) >>> 0;
    let t = etat;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
