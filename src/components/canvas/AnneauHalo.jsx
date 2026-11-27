// Anneau halo : le « o » qui brille. Il entoure le noyau, se resserre pour
// servir de repère aux étapes, puis encadre l'appel à l'action.
// Il suit légèrement le pointeur.
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { amortir, borner } from '../../lib/maths.js';
import { scene } from '../../state/scene.js';
import { haloFragment, haloVertex } from '../../shaders/halo.js';
import { partage } from './partage.js';

const RAYON_PLAN = 0.62; // rayon de l'anneau, en fraction du demi-plan

export function creerMateriauHalo() {
  return new THREE.ShaderMaterial({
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
      uTirets: { value: 0 },
      uLueur: { value: 1 },
    },
    side: THREE.DoubleSide,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
}

/** Règle la taille du plan pour un anneau de rayon et d'épaisseur donnés (unités de scène). */
export function dimensionnerHalo(maille, materiau, rayon, epaisseur) {
  const demiPlan = Math.max(rayon, 0.01) / RAYON_PLAN;
  maille.scale.setScalar(demiPlan);
  materiau.uniforms.uEpaisseur.value = epaisseur / demiPlan;
}

export default function AnneauHalo() {
  const maille = useRef();
  const suivi = useRef({ x: 0, y: 0 });
  const materiau = useMemo(creerMateriauHalo, []);
  useEffect(() => () => materiau.dispose(), [materiau]);

  useFrame((_, dt) => {
    const pose = scene.pose;
    // L'anneau s'allume après le noyau, en s'ouvrant.
    const a = borner((scene.allumage - 0.35) / 0.65);
    const ouverture = 1 - Math.pow(1 - a, 3);
    const opacite = pose.haloOpacite * ouverture;
    maille.current.visible = opacite > 0.004;
    if (!maille.current.visible) return;

    dimensionnerHalo(maille.current, materiau, pose.haloRayon * (0.55 + 0.45 * ouverture), pose.haloEpaisseur);

    // Il s'incline vers le pointeur, avec retard.
    const s = suivi.current;
    s.x = amortir(s.x, scene.pointeur.present ? scene.pointeurLent.x : 0, 2.4, dt);
    s.y = amortir(s.y, scene.pointeur.present ? scene.pointeurLent.y : 0, 2.4, dt);
    // Ordre ZXY : l'anneau bascule (X), puis pivote dans le cadre (Z), comme le nuage de particules.
    maille.current.rotation.set(pose.haloInclX - s.y * 0.2, s.x * 0.24, pose.haloInclZ, 'ZXY');

    const u = materiau.uniforms;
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
