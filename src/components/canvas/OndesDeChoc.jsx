// Ondes de choc : fronts lumineux qui se propagent depuis le noyau.
// Un plan porte tous les anneaux ; des bulles sphériques leur donnent du volume.
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { usePalier } from '../../hooks/usePalier.js';
import { NB_ONDES, bulleFragment, bulleVertex, ondesFragment, ondesVertex } from '../../shaders/ondes.js';
import { partage } from './partage.js';

const ETENDUE = 11;

const additif = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false };

export default function OndesDeChoc() {
  const reglages = usePalier();
  const bulles = useRef([]);

  const anneaux = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: ondesVertex,
        fragmentShader: ondesFragment,
        uniforms: {
          uOndes: partage.uOndes,
          uOndeForces: partage.uOndeForces,
          uEtendue: { value: ETENDUE },
          uTemps: partage.uTemps,
          uIntensite: { value: 1 },
          uOrange: partage.uOrange,
          uAmbre: partage.uAmbre,
          uCoeur: partage.uCoeur,
        },
        side: THREE.DoubleSide,
        ...additif,
      }),
    [],
  );

  // Bulles : l'onde d'événement, puis une ou deux ondes périodiques selon le palier.
  const indices = useMemo(() => [NB_ONDES - 1, 0, 2].slice(0, reglages.bulles + 1), [reglages.bulles]);
  const materiauxBulles = useMemo(
    () =>
      indices.map(
        () =>
          new THREE.ShaderMaterial({
            vertexShader: bulleVertex,
            fragmentShader: bulleFragment,
            uniforms: { uCouleur: partage.uAmbre, uForce: { value: 0 } },
            side: THREE.BackSide,
            ...additif,
          }),
      ),
    [indices],
  );

  useEffect(() => () => anneaux.dispose(), [anneaux]);
  useEffect(() => () => materiauxBulles.forEach((materiau) => materiau.dispose()), [materiauxBulles]);

  useFrame(() => {
    anneaux.uniforms.uIntensite.value = 1.15;
    indices.forEach((indice, i) => {
      const maille = bulles.current[i];
      if (!maille) return;
      const force = partage.uOndeForces.value[indice];
      maille.visible = force > 0.01;
      maille.scale.setScalar(Math.max(partage.uOndes.value[indice], 0.01));
      materiauxBulles[i].uniforms.uForce.value = force * (indice === NB_ONDES - 1 ? 1.1 : 0.42);
    });
  });

  return (
    <group rotation={[0.41, 0, 0.3, 'ZXY']}>
      <mesh material={anneaux} rotation={[-Math.PI / 2, 0, 0]} scale={ETENDUE} frustumCulled={false} renderOrder={4}>
        <planeGeometry args={[2, 2]} />
      </mesh>
      {indices.map((indice, i) => (
        <mesh key={indice} ref={(maille) => (bulles.current[i] = maille)} material={materiauxBulles[i]} frustumCulled={false} renderOrder={4}>
          <sphereGeometry args={[1, 48, 32]} />
        </mesh>
      ))}
    </group>
  );
}
