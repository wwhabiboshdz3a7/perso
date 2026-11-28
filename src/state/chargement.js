// Progression réelle du chargement, affichée par le préchargeur.
// Chaque étape pèse un certain poids ; elle est validée quand elle est
// vraiment terminée (polices prêtes, module 3D reçu, première image rendue…).

const etapes = {
  interface: { libelle: 'Interface', poids: 10, fait: false },
  polices: { libelle: 'Polices', poids: 15, fait: false },
  apercus: { libelle: 'Aperçus des démos', poids: 15, fait: false },
  moteur: { libelle: 'Moteur 3D', poids: 35, fait: false },
  image: { libelle: 'Première image', poids: 25, fait: false },
};

const ecouteurs = new Set();
let instantane = null;

function publier() {
  instantane = null;
  for (const ecouteur of ecouteurs) ecouteur();
}

/** Marque une étape comme terminée. */
export function valider(cle) {
  const etape = etapes[cle];
  if (!etape || etape.fait) return;
  etape.fait = true;
  publier();
}

/** État courant : `{ progression: 0..1, etapes: [{ cle, libelle, fait }] }`. */
export function lireChargement() {
  if (!instantane) {
    const liste = Object.entries(etapes).map(([cle, etape]) => ({ cle, libelle: etape.libelle, fait: etape.fait }));
    const total = Object.values(etapes).reduce((somme, etape) => somme + etape.poids, 0);
    const acquis = Object.values(etapes).reduce((somme, etape) => somme + (etape.fait ? etape.poids : 0), 0);
    instantane = { progression: acquis / total, etapes: liste };
  }
  return instantane;
}

/** Toutes les étapes sont-elles terminées, en ignorant éventuellement celles de `sauf` ? */
export function chargementTermine(sauf = []) {
  return Object.entries(etapes).every(([cle, etape]) => etape.fait || sauf.includes(cle));
}

export function abonnerChargement(ecouteur) {
  ecouteurs.add(ecouteur);
  return () => ecouteurs.delete(ecouteur);
}

/** Précharge une liste d'images ; résout même si certaines échouent. */
export function prechargerImages(adresses) {
  return Promise.all(
    adresses.map(
      (adresse) =>
        new Promise((resoudre) => {
          const image = new Image();
          image.onload = image.onerror = () => resoudre();
          image.src = adresse;
        }),
    ),
  );
}
