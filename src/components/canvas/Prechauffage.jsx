// Préchauffage : tous les shaders de la scène sont compilés d'emblée, derrière
// le préchargeur, y compris ceux des calques encore invisibles (anneau, étoile
// double, trait de constellation). Sans cela, chaque calque provoquerait un
// à-coup de compilation à sa première apparition, en plein défilement.
//
// `Preload` (drei) compile la scène, puis la rend une fois hors écran. Pendant
// l'opération, on lui présente une cible de rendu : les shaders compilés sont
// ainsi exactement ceux du rendu réel, qui passe par le post-traitement (rendu
// dans une texture, en couleurs linéaires), sans variante inutile.
import { useEffect, useLayoutEffect, useMemo } from 'react';
import { Preload } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { HalfFloatType, WebGLRenderTarget } from 'three';

/** Fixe la cible de rendu courante (les effets de mise en page s'exécutent dans l'ordre des composants). */
function Cible({ cible }) {
  const gl = useThree((etat) => etat.gl);
  useLayoutEffect(() => {
    gl.setRenderTarget(cible);
  }, [gl, cible]);
  return null;
}

export default function Prechauffage() {
  const cible = useMemo(() => new WebGLRenderTarget(8, 8, { type: HalfFloatType, depthBuffer: false }), []);
  useEffect(() => () => cible.dispose(), [cible]);
  return (
    <>
      <Cible cible={cible} />
      <Preload all />
      <Cible cible={null} />
    </>
  );
}
