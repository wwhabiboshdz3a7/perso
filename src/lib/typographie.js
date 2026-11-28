// Typographie française. Devant « : ; ? ! » et à l'intérieur des guillemets,
// l'espace doit être insécable : sinon un signe peut se retrouver seul en début
// de ligne. Les textes du site restent écrits normalement dans les sources ;
// la correction est faite ici, sur le texte affiché.

const INSECABLE = ' ';
const A_CORRIGER = /« | [:;?!»]/;

/** Remplace les espaces ordinaires par des espaces insécables là où la typographie l'exige. */
export function typographier(texte) {
  return texte.replace(/ ([:;?!»])/g, `${INSECABLE}$1`).replace(/« /g, `«${INSECABLE}`);
}

/**
 * Corrige tout le texte affiché sous `racine`, puis celui qui y apparaît ou y
 * change par la suite. Retourne la fonction d'arrêt.
 */
export function surveillerTypographie(racine) {
  if (!racine || typeof MutationObserver === 'undefined') return () => {};

  const corriger = (noeud) => {
    const valeur = noeud.nodeValue;
    if (valeur && A_CORRIGER.test(valeur)) noeud.nodeValue = typographier(valeur);
  };
  const parcourir = (noeud) => {
    if (noeud.nodeType === Node.TEXT_NODE) {
      corriger(noeud);
    } else if (noeud.nodeType === Node.ELEMENT_NODE) {
      const marcheur = document.createTreeWalker(noeud, NodeFilter.SHOW_TEXT);
      while (marcheur.nextNode()) corriger(marcheur.currentNode);
    }
  };

  parcourir(racine);
  const observateur = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      if (mutation.type === 'characterData') corriger(mutation.target);
      else mutation.addedNodes.forEach(parcourir);
    }
  });
  observateur.observe(racine, { childList: true, subtree: true, characterData: true });
  return () => observateur.disconnect();
}
