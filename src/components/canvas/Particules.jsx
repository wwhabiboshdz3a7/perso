// Particules : des milliers de filets de matière qui spiralent vers l'horizon,
// animés sur le GPU (voir shaders/particules.js). Elles vivent dans le repère
// du disque : elles suivent son inclinaison et le couple de trous noirs.
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { usePalier } from '../../hooks/usePalier.js';
import { hasard } from '../../lib/maths.js';
import { scene } from '../../state/scene.js';
import { particulesFragment, particulesVertex } from '../../shaders/particules.js';
import { OMBRE, partage, rampe, systeme } from './partage.js';

const centreVue = new THREE.Vector3();

function construire(nombre) {
  const alea = hasard(20261129);
  // Deux sommets par grain : la queue et la tête du filet.
  const graines = new Float32Array(nombre * 2 * 4);
  const bouts = new Float32Array(nombre * 2);
  for (let n = 0; n < nombre; n += 1) {
    const g = [alea(), alea(), alea(), alea()];
    graines.set(g, n * 8);
    graines.set(g, n * 8 + 4);
    bouts[n * 2] = 0;
    bouts[n * 2 + 1] = 1;
  }
  const geometrie = new THREE.BufferGeometry();
  // Positions calculées dans le shader : l'attribut ne sert qu'au décompte des sommets.
  geometrie.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nombre * 2 * 3), 3));
  geometrie.setAttribute('aGraine', new THREE.BufferAttribute(graines, 4));
  geometrie.setAttribute('aBout', new THREE.BufferAttribute(bouts, 1));
  return geometrie;
}

/** Centre de l'ombre d'un corps dans le repère de la caméra, et son rayon (unités de scène). */
function ombre(sortie, monde, masse, camera) {
  if (masse <= 0) {
    sortie.set(0, 0, 0, 0);
    return;
  }
  centreVue.copy(monde).applyMatrix4(camera.matrixWorldInverse);
  sortie.set(centreVue.x, centreVue.y, centreVue.z, OMBRE * masse * systeme.echelle);
}

export default function Particules() {
  const reglages = usePalier();
  const lignes = useRef();
  const geometrie = useMemo(() => construire(reglages.particules), [reglages.particules]);
  const materiau = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: particulesVertex,
        fragmentShader: particulesFragment,
        uniforms: {
          uTemps: partage.uTemps,
          uRotation: { value: 0 },
          uDispersion: { value: 1 },
          uAgitation: { value: 1 },
          uOrbites: { value: 0 },
          uAllumage: { value: 0 },
          uOpacite: { value: 1 },
          uAttraction: { value: 1 },
          uAspect: { value: 1 },
          uCorpsA: { value: systeme.a },
          uCorpsB: { value: systeme.b },
          uRayonA: { value: 11 },
          uRayonB: { value: 0 },
          uPointeurLent: { value: new THREE.Vector2() },
          uPointeurTresLent: { value: new THREE.Vector2() },
          uElan: { value: new THREE.Vector2() },
          uOnde: { value: new THREE.Vector2() },
          uFluide: partage.uFluide,
          uCouplage: { value: 0 },
          uOmbreA: { value: new THREE.Vector4() },
          uOmbreB: { value: new THREE.Vector4() },
          uEncre: partage.uEncre,
          uGris: partage.uGris,
          uAnneau: partage.uAnneau,
          ...rampe(),
        },
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      }),
    [],
  );
  useEffect(() => () => geometrie.dispose(), [geometrie]);
  useEffect(() => () => materiau.dispose(), [materiau]);

  useFrame(({ camera, size }) => {
    const pose = scene.pose;
    const u = materiau.uniforms;
    // Le nuage vit dans le repère du disque.
    lignes.current.matrix.copy(systeme.repere);
    lignes.current.matrixWorld.copy(systeme.repere);
    u.uAspect.value = size.width / size.height;
    u.uRotation.value = scene.rotation;
    // Moins de grains : chacun brille un peu plus, la lumière totale reste comparable.
    u.uOpacite.value = pose.partOpacite * 0.32 * Math.min(1.6, Math.pow(30000 / reglages.particules, 0.35));
    u.uDispersion.value = pose.dispersion;
    u.uAgitation.value = pose.agitation;
    u.uOrbites.value = pose.orbites;
    u.uAllumage.value = scene.allumage;
    u.uAttraction.value = scene.pointeur.present ? pose.attraction : 0;
    u.uRayonA.value = systeme.rayonA;
    u.uRayonB.value = systeme.rayonB;
    u.uPointeurLent.value.set(scene.pointeurLent.x, scene.pointeurLent.y);
    u.uPointeurTresLent.value.set(scene.pointeurTresLent.x, scene.pointeurTresLent.y);
    u.uElan.value.set(scene.elan.x, scene.elan.y);
    u.uOnde.value.set(partage.uOnde.value.x / systeme.echelle, partage.uOnde.value.y);
    u.uCouplage.value = 0.5 * Math.min(1, pose.fluide + 0.3);
    ombre(u.uOmbreA.value, systeme.mondeA, systeme.a.w, camera);
    ombre(u.uOmbreB.value, systeme.mondeB, systeme.b.w, camera);
  });

  return <lineSegments ref={lignes} geometry={geometrie} material={materiau} frustumCulled={false} matrixAutoUpdate={false} renderOrder={3} />;
}
