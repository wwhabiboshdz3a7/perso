// Étoile double : deux étoiles tournent l'une autour de l'autre, reliées par
// un trait de constellation, puis fusionnent. C'est l'origine de la supernova
// (chapitre « Équipe » : Alexandre à Marseille, Ibrahim à Montpellier).
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { usePalier } from '../../hooks/usePalier.js';
import { borner, seuilDoux } from '../../lib/maths.js';
import { scene } from '../../state/scene.js';
import { liaisonFragment, liaisonVertex } from '../../shaders/liaison.js';
import { creerMateriauHalo, dimensionnerHalo } from './AnneauHalo.jsx';
import { creerMateriauCouronne, poserCouronne } from './Couronne.jsx';
import { animerLobes, creerMateriauNoyau } from './Noyau.jsx';
import { etoiles, partage } from './partage.js';

const RAYON = 0.4; // rayon de chaque étoile
const SEPARATION_MAX = 3.3;
const projete = new THREE.Vector3();
const inverse = new THREE.Quaternion();

function geometrieLiaison() {
  const geometrie = new THREE.BufferGeometry();
  geometrie.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));
  geometrie.setAttribute('aBout', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 1]), 1));
  geometrie.setAttribute('aCote', new THREE.BufferAttribute(new Float32Array([-1, 1, -1, 1]), 1));
  geometrie.setIndex([0, 1, 2, 2, 1, 3]);
  return geometrie;
}

export default function EtoileDouble() {
  const reglages = usePalier();
  const groupe = useRef();
  const astres = useRef([]);
  const lueurs = useRef([]);
  const orbite = useRef();
  const trait = useRef();

  const materiaux = useMemo(() => {
    const astre = (graine) => creerMateriauNoyau({ octaves: Math.max(2, reglages.octaves - 1), graine, serrage: 2.6 });
    const lueur = (graine) => creerMateriauCouronne({ octaves: reglages.octaves, graine });
    const cercle = creerMateriauHalo();
    cercle.uniforms.uTirets.value = 72;
    cercle.uniforms.uLueur.value = 0.25;
    const liaison = new THREE.ShaderMaterial({
      vertexShader: liaisonVertex,
      fragmentShader: liaisonFragment,
      uniforms: {
        uA: { value: etoiles.a },
        uB: { value: etoiles.b },
        uLargeur: { value: 1.4 },
        uCadre: { value: new THREE.Vector2(1, 1) },
        uCouleur: partage.uCoeur,
        uOpacite: { value: 1 },
        uTemps: partage.uTemps,
      },
      side: THREE.DoubleSide,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
    });
    return { astres: [astre(11.3), astre(47.9)], lueurs: [lueur(5.1), lueur(8.6)], cercle, liaison };
  }, [reglages.octaves]);
  const liaison = useMemo(geometrieLiaison, []);

  useEffect(
    () => () => {
      [...materiaux.astres, ...materiaux.lueurs, materiaux.cercle, materiaux.liaison].forEach((materiau) => materiau.dispose());
    },
    [materiaux],
  );
  useEffect(() => () => liaison.dispose(), [liaison]);

  useFrame(({ camera, gl, size }) => {
    const pose = scene.pose;
    const presence = borner(pose.binaire) * scene.allumage;
    etoiles.presence = presence;
    groupe.current.visible = presence > 0.004;
    const ecran = scene.ecran.etoiles;
    if (!groupe.current.visible) {
      // Le trait vit hors du groupe : il faut l'éteindre lui aussi.
      trait.current.visible = false;
      ecran[0].visible = false;
      ecran[1].visible = false;
      return;
    }

    // Plus elles se rapprochent, plus elles tournent vite (le défilement serre la spirale).
    const separation = Math.max(pose.separation, 0);
    const rapprochement = 1 - borner(separation / SEPARATION_MAX);
    const angle = scene.temps * 0.4 + rapprochement * rapprochement * 9;
    const demi = separation / 2;
    etoiles.a.set(Math.cos(angle) * demi, 0, Math.sin(angle) * demi);
    etoiles.b.set(-Math.cos(angle) * demi, 0, -Math.sin(angle) * demi);
    // Les positions sont exprimées dans le repère du groupe (plan de l'orbite), puis dans le monde.
    groupe.current.updateMatrixWorld();

    // Au contact, les deux étoiles se fondent l'une dans l'autre puis laissent place au noyau.
    const contact = 1 - seuilDoux(0.0, 0.75, separation);
    const taille = RAYON * (1 + 0.35 * contact) * (0.6 + 0.4 * presence);
    const energie = presence * (1 + 1.6 * contact) * (1 - 0.85 * seuilDoux(0.85, 1, contact) * borner(pose.noyau * 2));

    for (let i = 0; i < 2; i += 1) {
      const local = i === 0 ? etoiles.a : etoiles.b;
      const astre = astres.current[i];
      const lueur = lueurs.current[i];
      astre.position.copy(local);
      astre.scale.setScalar(taille);
      astre.rotation.y = scene.temps * 0.25 + i * 2;
      animerLobes(materiaux.astres[i], scene.temps, 0.7, i * 3.1);
      materiaux.astres[i].uniforms.uEnergie.value = energie * 1.15;
      lueur.position.copy(local);
      // La couronne doit faire face à la caméra malgré l'inclinaison du groupe.
      poserCouronne(lueur, camera, taille);
      lueur.quaternion.premultiply(inverse.copy(groupe.current.quaternion).invert());
      materiaux.lueurs[i].uniforms.uEnergie.value = energie * 0.9;
      materiaux.lueurs[i].uniforms.uEclair.value = contact * 0.6;

      // Position à l'écran, pour ancrer les prénoms dans l'interface.
      projete.copy(local).applyMatrix4(groupe.current.matrixWorld);
      if (i === 0) etoiles.a.copy(projete);
      else etoiles.b.copy(projete);
      projete.project(camera);
      ecran[i].x = (projete.x * 0.5 + 0.5) * size.width;
      ecran[i].y = (-projete.y * 0.5 + 0.5) * size.height;
      ecran[i].visible = presence > 0.6 && separation > 1.3;
    }

    // Tracé de l'orbite (tirets) et trait de constellation.
    const lisible = presence * (1 - contact);
    orbite.current.visible = lisible > 0.01 && demi > 0.05;
    if (orbite.current.visible) {
      dimensionnerHalo(orbite.current, materiaux.cercle, demi, 0.006);
      materiaux.cercle.uniforms.uOpacite.value = lisible * 0.5;
    }
    trait.current.visible = lisible > 0.01;
    materiaux.liaison.uniforms.uOpacite.value = lisible * 0.9;
    materiaux.liaison.uniforms.uLargeur.value = 1.3 * gl.getPixelRatio();
    materiaux.liaison.uniforms.uCadre.value.set(gl.domElement.width, gl.domElement.height);
  });

  return (
    <>
      <group ref={groupe} rotation={[0.41, 0, 0.3, 'ZXY']}>
        {[0, 1].map((i) => (
          <mesh key={`astre-${i}`} ref={(maille) => (astres.current[i] = maille)} material={materiaux.astres[i]} frustumCulled={false}>
            <sphereGeometry args={[1, 56, 42]} />
          </mesh>
        ))}
        {[0, 1].map((i) => (
          <mesh key={`lueur-${i}`} ref={(maille) => (lueurs.current[i] = maille)} material={materiaux.lueurs[i]} frustumCulled={false} renderOrder={2}>
            <planeGeometry args={[2, 2]} />
          </mesh>
        ))}
        <mesh ref={orbite} material={materiaux.cercle} rotation={[-Math.PI / 2, 0, 0]} frustumCulled={false} renderOrder={5}>
          <planeGeometry args={[2, 2]} />
        </mesh>
      </group>
      {/* Le trait est calculé dans le monde : il reste hors du groupe incliné. */}
      <mesh ref={trait} geometry={liaison} material={materiaux.liaison} frustumCulled={false} renderOrder={6} />
    </>
  );
}
