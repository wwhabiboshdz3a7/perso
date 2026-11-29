import { useEffect } from 'react';
import Lenis from 'lenis';
import { garderEveillee, surImage } from '../lib/boucle.js';
import { MOUVEMENT_REDUIT, PARAMS } from '../lib/env.js';
import { brancherDefilement, initialiserScene } from '../state/scene.js';

/**
 * Met en place le défilement fluide (Lenis) et la boucle d'état de la scène.
 * En mouvement réduit ou en mode capture, le défilement reste natif.
 */
export function useDefilementFluide() {
  useEffect(() => {
    initialiserScene();
    if (MOUVEMENT_REDUIT || PARAMS.capture) {
      brancherDefilement(null);
      return undefined;
    }
    const lenis = new Lenis({
      lerp: 0.085, // inertie du défilement : plus petit = plus onctueux
      wheelMultiplier: 0.9,
      smoothWheel: true,
      syncTouch: false, // le tactile garde son défilement natif
      autoRaf: false,
    });
    brancherDefilement(lenis);
    const retirer = surImage((dt, maintenant) => lenis.raf(maintenant), 0);
    // Pendant une glissade du défilement fluide, la boucle reste éveillée.
    const liberer = garderEveillee(() => !!lenis.isScrolling);
    return () => {
      retirer();
      liberer();
      lenis.destroy();
      brancherDefilement(null);
    };
  }, []);
}
