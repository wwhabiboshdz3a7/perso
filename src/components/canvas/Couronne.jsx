// Couronne et lueurs : un carré toujours face à la caméra, en lumière additive,
// centré sur un astre (le noyau par défaut).
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { usePalier } from '../../hooks/usePalier.js';
import { scene } from '../../state/scene.js';
import { couronneFragment, couronneVertex } from '../../shaders/couronne.js';
import { partage, rampe } from './partage.js';

const ETENDUE = 4.4; // demi-côté du carré, en rayons de noyau

export function creerMateriauCouronne({ octaves, graine = 0 }) {
  return new THREE.ShaderMaterial({
    vertexShader: couronneVertex,
    fragmentShader: couronneFragment,
    defines: { OCTAVES: Math.max(2, octaves - 1) },
    uniforms: {
      uTemps: partage.uTemps,
      uGraine: { value: graine },
      uEnergie: { value: 1 },
      uLimbe: { value: 1.08 / ETENDUE },
      uEclair: { value: 0 },
      ...rampe(),
    },
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
}

/** Oriente le carré face à la caméra et règle sa taille. */
export function poserCouronne(maille, camera, rayon) {
  maille.quaternion.copy(camera.quaternion);
  maille.scale.setScalar(rayon * ETENDUE);
}

export default function Couronne() {
  const maille = useRef();
  const reglages = usePalier();
  const materiau = useMemo(() => creerMateriauCouronne({ octaves: reglages.octaves, graine: 1.3 }), [reglages.octaves]);
  useEffect(() => () => materiau.dispose(), [materiau]);

  useFrame(({ camera }) => {
    const pose = scene.pose;
    const a = scene.allumage;
    const energie = pose.couronne * pose.energie * Math.min(1, pose.noyau * 1.6) * a;
    maille.current.visible = energie > 0.004;
    if (!maille.current.visible) return;
    poserCouronne(maille.current, camera, Math.max(pose.noyau, 0.05) * (a >= 1 ? 1 : 1 - Math.pow(1 - a, 3)));
    materiau.uniforms.uEnergie.value = energie;
    // Sursaut de lumière pendant l'allumage.
    materiau.uniforms.uEclair.value = a < 1 ? Math.pow(Math.sin(Math.PI * a), 2) : 0;
  });

  return (
    <mesh ref={maille} material={materiau} frustumCulled={false} renderOrder={2}>
      <planeGeometry args={[2, 2]} />
    </mesh>
  );
}
