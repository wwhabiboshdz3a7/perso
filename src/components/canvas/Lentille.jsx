// Lentille : le trou noir lui-même (horizon, disque d'accrétion, anneau de
// photons, étoiles déviées). La marche de rayons (shaders/lentille.js) est
// rendue dans une texture à résolution réduite, puis étirée en fond d'écran,
// derrière le fluide, les particules et l'anneau halo.
import { useEffect, useLayoutEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { REGLAGES } from '../../config/choregraphie.js';
import { usePalier } from '../../hooks/usePalier.js';
import { borner } from '../../lib/maths.js';
import { scene } from '../../state/scene.js';
import { compositionLentilleFragment, compositionLentilleVertex, lentilleFragment, lentilleVertex } from '../../shaders/lentille.js';
import { partage, rampe, systeme } from './partage.js';
import { textureBruit } from './textureBruit.js';

export default function Lentille() {
  const { lentille } = usePalier();
  const gl = useThree((etat) => etat.gl);
  const taille = useThree((etat) => etat.size);

  const passe = useMemo(() => {
    const cible = new THREE.WebGLRenderTarget(4, 4, {
      type: THREE.HalfFloatType,
      format: THREE.RGBAFormat,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
      stencilBuffer: false,
      generateMipmaps: false,
    });
    const materiau = new THREE.ShaderMaterial({
      vertexShader: lentilleVertex,
      fragmentShader: lentilleFragment,
      uniforms: {
        uProjInv: { value: new THREE.Matrix4() },
        uCamMonde: { value: new THREE.Matrix4() },
        uCamPos: { value: new THREE.Vector3() },
        uVersLocal: { value: systeme.inverse },
        uVersMonde: { value: systeme.rotation },
        uCentre: { value: systeme.centre },
        uEchelle: { value: 1 },
        uCorpsA: { value: systeme.a },
        uCorpsB: { value: systeme.b },
        uRayonA: { value: 11 },
        uRayonB: { value: 0 },
        uPas: { value: 64 },
        uFinesse: { value: 0.1 },
        uTour: { value: 0 },
        uDisque: { value: 1 },
        uAnneauEclat: { value: 1 },
        uEtoiles: { value: 1 },
        uAllumage: { value: 0 },
        uPixel: { value: 0.05 },
        uOnde: { value: new THREE.Vector2() },
        uSpirale: { value: new THREE.Vector2() },
        uBruit: { value: textureBruit() },
        uAnneau: partage.uAnneau,
        uEncre: partage.uEncre,
        uGris: partage.uGris,
        uFond: partage.uFond,
        ...rampe(),
      },
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
    // Un seul grand triangle couvre la texture.
    const geometrie = new THREE.BufferGeometry();
    geometrie.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const maille = new THREE.Mesh(geometrie, materiau);
    maille.frustumCulled = false;
    const decor = new THREE.Scene();
    decor.add(maille);
    return { cible, materiau, geometrie, decor, camera: new THREE.Camera() };
  }, []);

  const composition = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: compositionLentilleVertex,
        fragmentShader: compositionLentilleFragment,
        uniforms: { uImage: { value: passe.cible.texture } },
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      }),
    [passe],
  );

  // Résolution du rendu : une fraction des pixels CSS de l'écran (palier de qualité).
  useEffect(() => {
    const l = Math.max(2, Math.round(taille.width * lentille.echelle));
    const h = Math.max(2, Math.round(taille.height * lentille.echelle));
    passe.cible.setSize(l, h);
    scene.diagnostic.lentille = `${l}×${h}, ${lentille.pas} pas`;
  }, [passe, taille, lentille]);

  // Compilé d'emblée, derrière le préchargeur (voir Prechauffage.jsx).
  useLayoutEffect(() => {
    gl.compile(passe.decor, passe.camera);
  }, [gl, passe]);

  useEffect(
    () => () => {
      passe.cible.dispose();
      passe.materiau.dispose();
      passe.geometrie.dispose();
      composition.dispose();
    },
    [passe, composition],
  );

  useFrame(({ camera }) => {
    const pose = scene.pose;
    const u = passe.materiau.uniforms;
    u.uProjInv.value.copy(camera.projectionMatrixInverse);
    u.uCamMonde.value.copy(camera.matrixWorld);
    u.uCamPos.value.setFromMatrixPosition(camera.matrixWorld);
    u.uEchelle.value = systeme.echelle;
    u.uRayonA.value = systeme.rayonA;
    u.uRayonB.value = systeme.rayonB;
    u.uPas.value = lentille.pas;
    u.uFinesse.value = lentille.finesse;
    // Le disque tourne de lui-même ; le défilement l'accélère et l'avive.
    u.uTour.value = scene.temps * REGLAGES.vitesseDisque + scene.rotation * 2.2;
    const elan = Math.min(Math.abs(scene.vitesse), 2.5);
    const pouls = 1 + 0.035 * Math.sin(scene.temps * 1.1) + 0.02 * Math.sin(scene.temps * 2.7);
    u.uDisque.value = pose.disque * pouls * (1 + 0.22 * elan);
    u.uAnneauEclat.value = pose.anneau * borner((scene.allumage - 0.25) / 0.5);
    u.uEtoiles.value = pose.etoiles;
    u.uAllumage.value = scene.allumage;
    // Taille d'un pixel du rendu, en unités locales, à la distance du trou noir.
    u.uPixel.value = 1 / Math.max(scene.ecran.trou.unite * lentille.echelle * systeme.echelle, 1e-3);
    u.uOnde.value.set(partage.uOnde.value.x / systeme.echelle, partage.uOnde.value.y);
    u.uSpirale.value.set(0.28 * systeme.approche * systeme.approche, systeme.phaseOrbitale);

    gl.setRenderTarget(passe.cible);
    gl.render(passe.decor, passe.camera);
    gl.setRenderTarget(null);
  });

  return (
    <mesh material={composition} frustumCulled={false} renderOrder={-20}>
      <planeGeometry args={[2, 2]} />
    </mesh>
  );
}
