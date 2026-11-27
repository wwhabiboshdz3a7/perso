// -----------------------------------------------------------------------------
// GABARITS DU BAC À SABLE — les trois écrans sur lesquels on teste une démo.
//
// `largeur` × `hauteur` : taille réelle de l'écran simulé, en pixels CSS. La démo
// est rendue à cette largeur exacte, puis l'appareil entier est mis à l'échelle
// pour tenir dans la fenêtre du visiteur.
// -----------------------------------------------------------------------------
import { borner } from '../lib/maths.js';

export const GABARITS = [
  { cle: 'ordinateur', nom: 'Ordinateur', modele: 'fenêtre de navigateur', largeur: 1440, hauteur: 900, pivote: false, touche: '1' },
  { cle: 'tablette', nom: 'Tablette', modele: 'format 4:3', largeur: 768, hauteur: 1024, pivote: true, touche: '2' },
  { cle: 'mobile', nom: 'Mobile', modele: 'iPhone 15 Pro', largeur: 393, hauteur: 852, pivote: true, touche: '3' },
];

export const gabaritParCle = (cle) => GABARITS.find((gabarit) => gabarit.cle === cle) || GABARITS[0];

// Habillage des appareils (pixels, avant mise à l'échelle).
const BARRE_NAVIGATEUR = 44; // barre d'adresse de la fenêtre d'ordinateur
const BORD_TABLETTE = 22;
const BORD_MOBILE = 14;
const BARRE_STATUT = 50; // heure, encoche et batterie du téléphone

/**
 * Calcule la géométrie de l'appareil pour la place disponible.
 *
 *   zone    : { largeur, hauteur } de la scène, en pixels
 *   paysage : tablette ou mobile tournés d'un quart de tour
 *   etroit  : le visiteur est lui-même sur un petit écran (le gabarit mobile
 *             occupe alors toute la place, sans cadre décoratif)
 *
 * Retourne { ecran, cadre, marges, echelle, fluide } :
 *   ecran  : taille de l'iframe (la démo est rendue à cette taille exacte)
 *   cadre  : taille de l'appareil, habillage compris
 *   marges : position de l'écran dans le cadre
 */
export function calculerCadre(gabarit, { zone, paysage = false, etroit = false }) {
  const place = { l: Math.max(zone.largeur, 160), h: Math.max(zone.hauteur, 160) };

  if (gabarit.cle === 'ordinateur') {
    const l = gabarit.largeur;
    let echelle = Math.min(1, place.l / (l + 2));
    // La hauteur de la fenêtre s'adapte à la place disponible (entre 640 et 1000 px).
    const h = Math.round(borner(place.h / echelle - BARRE_NAVIGATEUR - 2, 640, 1000));
    echelle = Math.min(echelle, place.h / (h + BARRE_NAVIGATEUR + 2));
    return {
      ecran: { l, h },
      cadre: { l: l + 2, h: h + BARRE_NAVIGATEUR + 2 },
      marges: { haut: BARRE_NAVIGATEUR + 1, gauche: 1 },
      echelle,
      fluide: false,
    };
  }

  const tourne = paysage && gabarit.pivote;

  if (gabarit.cle === 'mobile') {
    if (etroit && !tourne) {
      // Sur un téléphone, le gabarit mobile prend toute la place disponible, avec
      // un liseré pour seul cadre : on teste la démo presque en vraie grandeur.
      const bord = 6;
      const l = gabarit.largeur;
      const echelle = Math.min(1, place.l / (l + 2 * bord));
      const h = Math.round(Math.min(gabarit.hauteur, place.h / echelle - 2 * bord));
      return { ecran: { l, h }, cadre: { l: l + 2 * bord, h: h + 2 * bord }, marges: { haut: bord, gauche: bord }, echelle, fluide: true };
    }
    const ecran = tourne
      ? { l: gabarit.hauteur - BARRE_STATUT, h: gabarit.largeur }
      : { l: gabarit.largeur, h: gabarit.hauteur - BARRE_STATUT };
    const cadre = tourne
      ? { l: gabarit.hauteur + 2 * BORD_MOBILE, h: gabarit.largeur + 2 * BORD_MOBILE }
      : { l: gabarit.largeur + 2 * BORD_MOBILE, h: gabarit.hauteur + 2 * BORD_MOBILE };
    const marges = tourne ? { haut: BORD_MOBILE, gauche: BORD_MOBILE + BARRE_STATUT } : { haut: BORD_MOBILE + BARRE_STATUT, gauche: BORD_MOBILE };
    return { ecran, cadre, marges, echelle: Math.min(1, place.l / cadre.l, place.h / cadre.h), fluide: false };
  }

  // Tablette.
  const ecran = tourne ? { l: gabarit.hauteur, h: gabarit.largeur } : { l: gabarit.largeur, h: gabarit.hauteur };
  const cadre = { l: ecran.l + 2 * BORD_TABLETTE, h: ecran.h + 2 * BORD_TABLETTE };
  return { ecran, cadre, marges: { haut: BORD_TABLETTE, gauche: BORD_TABLETTE }, echelle: Math.min(1, place.l / cadre.l, place.h / cadre.h), fluide: false };
}
