import { useMotionTemplate, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { MOUVEMENT_REDUIT, TACTILE } from '../lib/env.js';

const RESSORT = { stiffness: 160, damping: 18, mass: 0.7 };
const INACTIF = TACTILE || MOUVEMENT_REDUIT;

/**
 * Incline un élément en 3D vers le pointeur qui le survole, avec un reflet qui
 * suit le geste. Sans effet sur écran tactile ou en mouvement réduit.
 *
 *   const { style, reflet, presence, suivre, relacher } = useInclinaison({ amplitude: 7 });
 *   <div style={{ perspective: 1100 }}>
 *     <motion.div style={style} onPointerMove={suivre} onPointerLeave={relacher}>
 *       …<motion.span style={{ background: reflet, opacity: presence }} />
 *     </motion.div>
 *   </div>
 */
export function useInclinaison({ amplitude = 7 } = {}) {
  const x = useMotionValue(0.5); // position du pointeur dans l'élément, 0 → 1
  const y = useMotionValue(0.5);
  const presence = useSpring(0, { stiffness: 120, damping: 20 });
  const rotateX = useSpring(useTransform(y, [0, 1], [amplitude, -amplitude]), RESSORT);
  const rotateY = useSpring(useTransform(x, [0, 1], [-amplitude, amplitude]), RESSORT);
  const refletX = useTransform(x, (valeur) => `${(valeur * 100).toFixed(1)}%`);
  const refletY = useTransform(y, (valeur) => `${(valeur * 100).toFixed(1)}%`);
  const reflet = useMotionTemplate`radial-gradient(circle at ${refletX} ${refletY}, rgba(255, 236, 205, 0.22), rgba(255, 160, 60, 0.07) 32%, transparent 60%)`;

  if (INACTIF) return { style: {}, reflet: 'none', presence, suivre: undefined, relacher: undefined };

  const suivre = (evenement) => {
    const cadre = evenement.currentTarget.getBoundingClientRect();
    x.set((evenement.clientX - cadre.left) / cadre.width);
    y.set((evenement.clientY - cadre.top) / cadre.height);
    presence.set(1);
  };
  const relacher = () => {
    x.set(0.5);
    y.set(0.5);
    presence.set(0);
  };

  return {
    style: { rotateX, rotateY, transformStyle: 'preserve-3d' },
    reflet,
    presence,
    suivre,
    relacher,
  };
}
