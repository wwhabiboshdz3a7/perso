import { useEffect, useRef } from 'react';
import { enregistrerChapitre } from '../../state/scene.js';

/**
 * Une section du site qui pilote la scène 3D.
 *
 *   <Chapitre id="showroom">…</Chapitre>
 *   <Chapitre id="formules" pose="pourquoi">…</Chapitre>
 *
 * `id`   : ancre de la section et clé de sa progression (scene.local[id]).
 * `pose` : nom d'une pose de src/config/choregraphie.js (par défaut : l'id).
 */
export default function Chapitre({ id, pose, as: Balise = 'section', className = '', children, ...autres }) {
  const element = useRef(null);
  useEffect(() => enregistrerChapitre(element.current, { id, pose }), [id, pose]);
  return (
    <Balise id={id} ref={element} data-chapitre={id} className={`relative ${className}`} {...autres}>
      {children}
    </Balise>
  );
}
