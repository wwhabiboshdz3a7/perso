// Noyau énergétique : sphère déformée en lobes qui fusionnent, matière
// incandescente en convection lente. Sert aussi aux deux étoiles de l'étoile double.
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { usePalier } from '../../hooks/usePalier.js';
import { scene } from '../../state/scene.js';
import { LOBES, noyauFragment, noyauVertex } from '../../shaders/noyau.js';
import { partage, rampe } from './partage.js';

/** Crée le matériau du noyau (une instance par astre). */
export function creerMateriauNoyau({ octaves, graine = 0, serrage = 3.4 }) {
  return new THREE.ShaderMaterial({
    vertexShader: noyauVertex,
    fragmentShader: noyauFragment,
    defines: { OCTAVES: octaves },
    uniforms: {
      uTemps: partage.uTemps,
      uGraine: { value: graine },
      uEnergie: { value: 1 },
      uSerrage: { value: serrage },
      uLobes: { value: Array.from({ length: LOBES }, () => new THREE.Vector4(0, 1, 0, 0)) },
      ...rampe(),
    },
    toneMapped: false,
  });
}

/**
 * Anime les lobes : cinq directions qui dérivent lentement sur la sphère.
 * Quand deux directions se rapprochent, leurs bosses se soudent.
 */
export function animerLobes(materiau, temps, amplitude = 1, decalage = 0) {
  const lobes = materiau.uniforms.uLobes.value;
  for (let i = 0; i < LOBES; i += 1) {
    const a = temps * (0.05 + 0.013 * i) + i * 2.1 + decalage;
    const b = temps * (0.037 + 0.011 * i) + i * 1.3 + decalage * 0.7;
    const x = Math.sin(a) * Math.cos(b);
    const y = Math.sin(b * 1.3 + i);
    const z = Math.cos(a) * Math.cos(b);
    const norme = Math.hypot(x, y, z) || 1;
    const force = (0.36 + 0.16 * Math.sin(temps * 0.09 + i * 1.7 + decalage)) * amplitude;
    lobes[i].set(x / norme, y / norme, z / norme, force);
  }
}

export default function Noyau() {
  const maille = useRef();
  const reglages = usePalier();
  const materiau = useMemo(() => creerMateriauNoyau({ octaves: reglages.octaves, graine: 3.7 }), [reglages.octaves]);
  useEffect(() => () => materiau.dispose(), [materiau]);

  useFrame(() => {
    const pose = scene.pose;
    const a = scene.allumage;
    // Allumage : le noyau gonfle, dépasse légèrement sa taille, puis se pose.
    const gonflement = a >= 1 ? 1 : (1 - Math.pow(1 - a, 3)) * (1 + 0.22 * Math.sin(Math.PI * a));
    const echelle = pose.noyau * gonflement;
    maille.current.visible = echelle > 0.004;
    if (!maille.current.visible) return;
    // Pulsation subtile.
    const pouls = 1 + 0.012 * Math.sin(scene.temps * 1.3) + 0.006 * Math.sin(scene.temps * 2.9);
    maille.current.scale.setScalar(echelle * pouls);
    maille.current.rotation.y = scene.rotation * 0.55;
    maille.current.rotation.z = 0.18;
    animerLobes(materiau, scene.temps);
    materiau.uniforms.uEnergie.value = pose.energie * (0.35 + 0.65 * a) * (1 + 1.4 * Math.sin(Math.PI * a) * (a < 1 ? 1 : 0));
  });

  return (
    <mesh ref={maille} material={materiau} frustumCulled={false}>
      <sphereGeometry args={[1, reglages.noyau[0], reglages.noyau[1]]} />
    </mesh>
  );
}
