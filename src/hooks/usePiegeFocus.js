import { useEffect } from 'react';

const FOCALISABLES = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), iframe, [tabindex]:not([tabindex="-1"])';

/**
 * Piège à focus pour une fenêtre modale : la touche Tab tourne à l'intérieur de
 * `ref`, le reste de la page devient inerte, et le focus revient à l'élément
 * de départ à la fermeture.
 *
 *   usePiegeFocus(ref, ouvert, { initial: refDuBoutonFermer, inertes: '#page' });
 */
export function usePiegeFocus(ref, actif, { initial = null, inertes = '#page' } = {}) {
  useEffect(() => {
    const conteneur = ref.current;
    if (!actif || !conteneur) return undefined;
    const precedent = document.activeElement;
    const fond = inertes ? [...document.querySelectorAll(inertes)] : [];
    fond.forEach((element) => element.setAttribute('inert', ''));
    (initial?.current || conteneur).focus({ preventScroll: true });

    const surTouche = (evenement) => {
      if (evenement.key !== 'Tab') return;
      const elements = [...conteneur.querySelectorAll(FOCALISABLES)].filter((element) => element.getClientRects().length > 0);
      if (!elements.length) return;
      const premier = elements[0];
      const dernier = elements[elements.length - 1];
      if (evenement.shiftKey && (document.activeElement === premier || !conteneur.contains(document.activeElement))) {
        evenement.preventDefault();
        dernier.focus();
      } else if (!evenement.shiftKey && document.activeElement === dernier) {
        evenement.preventDefault();
        premier.focus();
      }
    };
    // Si le focus s'échappe (clic hors de la fenêtre), on le ramène.
    const surFocus = (evenement) => {
      if (!conteneur.contains(evenement.target)) (initial?.current || conteneur).focus({ preventScroll: true });
    };
    document.addEventListener('keydown', surTouche);
    document.addEventListener('focusin', surFocus);
    return () => {
      document.removeEventListener('keydown', surTouche);
      document.removeEventListener('focusin', surFocus);
      fond.forEach((element) => element.removeAttribute('inert'));
      precedent?.focus?.({ preventScroll: true });
    };
  }, [ref, actif, initial, inertes]);
}
