import { useCallback, useEffect, useRef, useState } from 'react';
import { urlVideo } from '../data/demos.js';
import { MOUVEMENT_REDUIT, TACTILE } from '../lib/env.js';

// Si une boucle ne se charge pas (démos injoignables), on n'insiste pas pour les suivantes.
let injoignables = false;

/**
 * Boucle vidéo d'aperçu lue au survol d'une carte. La vidéo vient du catalogue
 * de démos : si elle ne répond pas, l'image d'aperçu reste simplement en place.
 *
 *   const boucle = useVideoSurvol(demo);
 *   <button onPointerEnter={boucle.entrer} onPointerLeave={boucle.sortir}>
 *     <img … />{boucle.element}
 *   </button>
 */
export function useVideoSurvol(demo, className = '') {
  const source = TACTILE || MOUVEMENT_REDUIT || navigator.connection?.saveData ? null : urlVideo(demo);
  const [active, setActive] = useState(false);
  const [lue, setLue] = useState(false);
  const attente = useRef(0);

  const entrer = useCallback(() => {
    if (!source || injoignables) return;
    // Un court délai : on ne charge rien quand le pointeur ne fait que traverser.
    attente.current = window.setTimeout(() => setActive(true), 160);
  }, [source]);

  const sortir = useCallback(() => {
    window.clearTimeout(attente.current);
    setActive(false);
    setLue(false);
  }, []);

  useEffect(() => () => window.clearTimeout(attente.current), []);

  const brancher = useCallback((video) => {
    if (!video) return;
    video.muted = true; // indispensable à la lecture automatique
    video.play().catch(() => {});
  }, []);

  const element =
    active && source ? (
      <video
        ref={brancher}
        className={className}
        src={source}
        loop
        playsInline
        preload="auto"
        aria-hidden="true"
        tabIndex={-1}
        data-lue={lue}
        onPlaying={() => setLue(true)}
        onError={() => {
          injoignables = true;
          setActive(false);
        }}
      />
    ) : null;

  return { entrer, sortir, element };
}
