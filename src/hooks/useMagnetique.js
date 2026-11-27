import { useEffect } from 'react';
import { surImage } from '../lib/boucle.js';
import { MOUVEMENT_REDUIT, TACTILE } from '../lib/env.js';
import { amortir } from '../lib/maths.js';
import { curseur } from '../state/curseur.js';
import { scene } from '../state/scene.js';

/**
 * Rend un élément magnétique : il glisse vers le pointeur quand celui-ci entre
 * dans son champ, puis revient en place.
 *
 *   const bouton = useRef(null);
 *   const goutte = useRef(null);            // facultatif : la goutte de l'effet gluant
 *   useMagnetique(bouton, { goutte });
 *
 * Options : `champ` (pixels autour de l'élément), `force` (0 → 1), `goutte` (ref).
 * Sans effet sur écran tactile ou en mouvement réduit.
 */
export function useMagnetique(ref, { champ = 70, force = 0.3, goutte = null } = {}) {
  useEffect(() => {
    const element = ref.current;
    if (!element || TACTILE || MOUVEMENT_REDUIT) return undefined;

    let visible = false;
    const observateur = new IntersectionObserver(([entree]) => (visible = entree.isIntersecting));
    observateur.observe(element);

    let x = 0;
    let y = 0;
    let presence = 0;
    let repos = true;

    const retirer = surImage((dt) => {
      const p = scene.pointeur;
      if (!visible || !p.present) return;
      const cadre = element.getBoundingClientRect();
      // Centre de l'élément au repos (on retire son déplacement en cours).
      const cx = cadre.left + cadre.width / 2 - x;
      const cy = cadre.top + cadre.height / 2 - y;
      const dx = p.px - cx;
      const dy = p.py - cy;
      // Distance du pointeur au bord de l'élément.
      const distance = Math.hypot(Math.max(Math.abs(dx) - cadre.width / 2, 0), Math.max(Math.abs(dy) - cadre.height / 2, 0));
      const dedans = distance < champ;

      if (!dedans && repos) return;
      x = amortir(x, dedans ? dx * force : 0, dedans ? 10 : 6, dt);
      y = amortir(y, dedans ? dy * force : 0, dedans ? 10 : 6, dt);
      presence = amortir(presence, dedans ? 1 : 0, dedans ? 12 : 7, dt);
      repos = !dedans && Math.abs(x) < 0.05 && Math.abs(y) < 0.05 && presence < 0.01;
      element.style.transform = repos ? '' : `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;

      if (dedans) curseur.absorbePar = element;
      else if (curseur.absorbePar === element) curseur.absorbePar = null;

      // La goutte suit le pointeur, dans le repère de l'élément déplacé.
      const tache = goutte?.current;
      if (tache) {
        tache.style.transform = `translate3d(${(dx - x).toFixed(1)}px, ${(dy - y).toFixed(1)}px, 0) scale(${presence.toFixed(3)})`;
      }
    }, 25);

    return () => {
      retirer();
      observateur.disconnect();
      if (curseur.absorbePar === element) curseur.absorbePar = null;
      element.style.transform = '';
    };
  }, [ref, champ, force, goutte]);
}
