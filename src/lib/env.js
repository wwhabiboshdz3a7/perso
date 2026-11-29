// Paramètres d'URL de test et détection des capacités du navigateur.
//
//   ?qualite=basse|moyenne|haute   force un palier de qualité (désactive l'adaptation)
//   ?capture                       saute le préchargeur, fige le temps : image déterministe
//   ?capture=12.5                  idem, en choisissant l'instant figé (secondes)
//   ?marque=halo                   aperçu d'un préréglage de marque (voir src/config/brand.js)
//   ?webgl=non                     force le repli sans WebGL
//   ?mouvement=reduit              force le mode « mouvement réduit »
//   ?seul=noyau,particules         n'affiche que certains calques de la scène
//                                  (fluide, noyau, couronne, particules, ondes, halo, binaire)

const recherche = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams();

const QUALITES = ['basse', 'moyenne', 'haute'];
const qualiteDemandee = (recherche.get('qualite') || '').toLowerCase();
const instant = parseFloat(recherche.get('capture'));

export const PARAMS = {
  qualite: QUALITES.includes(qualiteDemandee) ? qualiteDemandee : null,
  capture: recherche.has('capture'),
  instantCapture: Number.isFinite(instant) ? instant : 21.4,
  webgl: recherche.get('webgl') !== 'non',
  mouvementReduit: recherche.get('mouvement') === 'reduit',
  seul: (recherche.get('seul') || '').split(',').filter(Boolean),
};

const media = (requete) => typeof window !== 'undefined' && window.matchMedia?.(requete).matches;

/** L'utilisateur demande moins d'animations (réglage du système) ou le paramètre de test le force. */
export const MOUVEMENT_REDUIT = PARAMS.mouvementReduit || (!PARAMS.capture && media('(prefers-reduced-motion: reduce)'));

/** Écran tactile sans survol : pas de curseur personnalisé. */
export const TACTILE = media('(hover: none), (pointer: coarse)');

/** Petit écran tactile : version allégée de la scène. */
export const MOBILE = TACTILE && typeof window !== 'undefined' && Math.min(window.innerWidth, window.innerHeight) < 820;

let webglTeste = null;
/** WebGL 2 et le rendu en demi-flottants sont-ils disponibles ? (résultat mémorisé) */
export function webglDisponible() {
  if (webglTeste !== null) return webglTeste;
  if (!PARAMS.webgl || typeof document === 'undefined') return (webglTeste = false);
  // Test déjà fait par le script en tête de index.html (site construit).
  const deja = window.__vitrineWebgl;
  if (deja && typeof deja.ok === 'boolean') {
    webglDisponible.moteur = deja.moteur || '';
    webglDisponible.flottants = !!deja.flottants;
    return (webglTeste = deja.ok);
  }
  try {
    const toile = document.createElement('canvas');
    const contexte = toile.getContext('webgl2', { failIfMajorPerformanceCaveat: false });
    if (contexte) {
      const info = contexte.getExtension('WEBGL_debug_renderer_info');
      webglDisponible.moteur = info ? String(contexte.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
      // Les textures en demi-flottants sont nécessaires au fluide et au rendu HDR.
      webglDisponible.flottants = !!contexte.getExtension('EXT_color_buffer_float') || !!contexte.getExtension('EXT_color_buffer_half_float');
      webglTeste = webglDisponible.flottants;
      contexte.getExtension('WEBGL_lose_context')?.loseContext();
    } else {
      webglTeste = false;
    }
  } catch {
    webglTeste = false;
  }
  return webglTeste;
}
webglDisponible.moteur = '';
webglDisponible.flottants = false;
