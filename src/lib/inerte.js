// Attribut `inert` partagé entre plusieurs demandeurs (préchargeur, bac à
// sable, menu mobile) : un élément ne redevient actif que lorsque tous l'ont
// relâché. Sans ce compte, le premier qui se referme réveillerait la page
// derrière la fenêtre encore ouverte.

const demandes = new WeakMap(); // élément → ensemble des motifs

/** Rend `element` inerte (ou le libère) pour le compte de `motif`. */
export function rendreInerte(element, motif, actif) {
  if (!element) return;
  let motifs = demandes.get(element);
  if (!motifs) {
    motifs = new Set();
    demandes.set(element, motifs);
  }
  if (actif) motifs.add(motif);
  else motifs.delete(motif);
  if (motifs.size) element.setAttribute('inert', '');
  else element.removeAttribute('inert');
}
