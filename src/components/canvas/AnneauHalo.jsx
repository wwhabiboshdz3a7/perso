// Anneau halo : le « o » qui brille. Il se pose sur l'anneau de photons du trou
// noir (toujours face à la caméra, comme lui), sert de repère aux étapes de la
// méthode (perle et graduations), puis encadre l'appel à l'action.
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { borner } from '../../lib/maths.js';
import { scene } from '../../state/scene.js';
import { haloFragment, haloVertex } from '../../shaders/halo.js';
import { OMBRE, partage, systeme } from './partage.js';

const RAYON_PLAN = 0.62; // rayon de l'anneau, en fraction du demi-plan

export default function AnneauHalo() {
  const maille = useRef();
  const materiau = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: haloVertex,
        fragmentShader: haloFragment,
        uniforms: {
          uCouleur: partage.uAnneau,
          uCoeur: partage.uCoeur,
          uRouge: partage.uRouge,
          uTemps: partage.uTemps,
          uRayon: { value: RAYON_PLAN },
          uEpaisseur: { value: 0.01 },
          uOpacite: { value: 1 },
          uInterne: { value: 0 },
          uRepere: { value: 0 },
          uGraduations: { value: 0 },
          uLueur: { value: 1 },
        },
        side: THREE.DoubleSide,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      }),
    [],
  );
  useEffect(() => () => materiau.dispose(), [materiau]);

  useFrame(({ camera }) => {
    const pose = scene.pose;
    // L'anneau s'allume après le trou noir.
    const ouverture = borner((scene.allumage - 0.4) / 0.6);
    const opacite = pose.haloOpacite * ouverture * (1 - systeme.binaire);
    maille.current.visible = opacite > 0.004 && systeme.masse > 0.05;
    if (!maille.current.visible) return;

    // Face à la caméra, centré sur le trou noir, au rayon de l'anneau de photons.
    const rayon = OMBRE * systeme.echelle * systeme.masse * pose.haloEchelle;
    const demiPlan = Math.max(rayon, 0.01) / RAYON_PLAN;
    maille.current.position.copy(systeme.centre);
    maille.current.quaternion.copy(camera.quaternion);
    maille.current.scale.setScalar(demiPlan);

    const u = materiau.uniforms;
    u.uEpaisseur.value = pose.haloEpaisseur * RAYON_PLAN;
    u.uOpacite.value = opacite;
    u.uInterne.value = pose.haloInterne;
    u.uLueur.value = pose.haloLueur;
    u.uRepere.value = pose.haloRepere;
    u.uGraduations.value = pose.haloGraduations;
  });

  return (
    <mesh ref={maille} material={materiau} frustumCulled={false} renderOrder={5}>
      <planeGeometry args={[2, 2]} />
    </mesh>
  );
}
