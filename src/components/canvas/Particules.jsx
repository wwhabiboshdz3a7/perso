// Particules : des dizaines de milliers de grains en orbite, animés sur le GPU.
// Trois populations : une coquille autour du noyau, un disque, un halo diffus.
// Chaque grain connaît aussi sa place dans le treillis (chapitre « Pourquoi »).
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { REGLAGES } from '../../config/choregraphie.js';
import { usePalier } from '../../hooks/usePalier.js';
import { hasard } from '../../lib/maths.js';
import { scene } from '../../state/scene.js';
import { particulesFragment, particulesVertex } from '../../shaders/particules.js';
import { partage, rampe } from './partage.js';

const TAU = Math.PI * 2;

// Treillis : arêtes et nœuds d'une grille de 7 × 4 × 4 cellules.
const CELLULES = [7, 4, 4];
const MAILLE = 0.84;
// Positions possibles le long d'une arête : moins de grains, moins de crans (les points restent nets).
const crans = (nombre) => (nombre > 50000 ? 14 : nombre > 25000 ? 10 : 7);

function construireTreillis() {
  const [nx, ny, nz] = CELLULES;
  const centre = [(nx * MAILLE) / 2, (ny * MAILLE) / 2, (nz * MAILLE) / 2];
  const aretes = [];
  for (let i = 0; i <= nx; i += 1) {
    for (let j = 0; j <= ny; j += 1) {
      for (let k = 0; k <= nz; k += 1) {
        if (i < nx) aretes.push([i, j, k, 0]);
        if (j < ny) aretes.push([i, j, k, 1]);
        if (k < nz) aretes.push([i, j, k, 2]);
      }
    }
  }
  return { aretes, centre };
}

function construire(nombre) {
  const alea = hasard(20261122);
  const gauss = () => Math.sqrt(-2 * Math.log(Math.max(alea(), 1e-6))) * Math.cos(TAU * alea());
  const { aretes, centre } = construireTreillis();
  const CRANS = crans(nombre);

  const orbites = new Float32Array(nombre * 4);
  const graines = new Float32Array(nombre * 4);
  const places = new Float32Array(nombre * 3);

  for (let n = 0; n < nombre; n += 1) {
    const famille = alea();
    let rayon;
    let inclinaison;
    if (famille < 0.5) {
      // Coquille d'éjectas, dans toutes les directions.
      rayon = Math.min(3.9, Math.max(1.42, 2.2 + gauss() * 0.44));
      inclinaison = Math.acos(1 - 2 * alea());
    } else if (famille < 0.8) {
      // Disque : orbites presque coplanaires, de plus en plus rares vers l'extérieur.
      rayon = 1.5 + 5.4 * Math.pow(alea(), 1.7);
      inclinaison = gauss() * 0.1;
    } else {
      // Halo diffus, lointain : donne la profondeur.
      rayon = 3.2 + 6.8 * Math.pow(alea(), 1.3);
      inclinaison = Math.acos(1 - 2 * alea());
    }
    orbites.set([rayon, inclinaison, alea() * TAU, alea() * TAU], n * 4);
    graines.set([alea(), alea(), alea(), alea()], n * 4);

    // Place dans le treillis : sur un nœud, ou à un cran précis d'une arête.
    const arete = aretes[Math.floor(alea() * aretes.length)];
    const cran = alea() < 0.16 ? 0 : Math.round(alea() * CRANS) / CRANS;
    const point = [arete[0], arete[1], arete[2]];
    point[arete[3]] += cran;
    places.set([point[0] * MAILLE - centre[0], point[1] * MAILLE - centre[1], point[2] * MAILLE - centre[2]], n * 3);
  }

  const geometrie = new THREE.BufferGeometry();
  geometrie.setAttribute('position', new THREE.BufferAttribute(places, 3));
  geometrie.setAttribute('aOrbite', new THREE.BufferAttribute(orbites, 4));
  geometrie.setAttribute('aGraine', new THREE.BufferAttribute(graines, 4));
  // Nombre moyen de grains superposés sur un même cran du treillis.
  geometrie.userData.empilement = nombre / (aretes.length * (CRANS + 1));
  return geometrie;
}

export default function Particules() {
  const points = useRef();
  const reglages = usePalier();
  const geometrie = useMemo(() => construire(reglages.particules), [reglages.particules]);
  const materiau = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: particulesVertex,
        fragmentShader: particulesFragment,
        uniforms: {
          uTemps: partage.uTemps,
          uRotation: { value: 0 },
          uEchelle: { value: 1000 },
          uTailleMax: { value: 48 },
          uTaille: { value: 0.03 },
          uOpacite: { value: 1 },
          uDispersion: { value: 1 },
          uTreillis: { value: 0 },
          uAngleTreillis: { value: 0 },
          uDisque: { value: 0 },
          uAgitation: { value: 1 },
          uAllumage: { value: 0 },
          uAttraction: { value: 1 },
          uAspect: { value: 1 },
          uPointeurLent: { value: new THREE.Vector2() },
          uPointeurTresLent: { value: new THREE.Vector2() },
          uElan: { value: new THREE.Vector2() },
          uOndes: partage.uOndes,
          uOndeForces: partage.uOndeForces,
          uFluide: partage.uFluide,
          uCouplage: { value: 0 },
          uGainTreillis: { value: 1 },
          ...rampe(),
        },
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    [],
  );
  useEffect(() => () => geometrie.dispose(), [geometrie]);
  useEffect(() => () => materiau.dispose(), [materiau]);

  useFrame(({ gl, size }) => {
    const pose = scene.pose;
    const u = materiau.uniforms;
    const hauteur = gl.domElement.height; // pixels réels du rendu
    u.uEchelle.value = hauteur / 2 / Math.tan(THREE.MathUtils.degToRad(REGLAGES.champ) / 2);
    u.uTailleMax.value = hauteur * 0.05;
    u.uAspect.value = size.width / size.height;
    u.uRotation.value = scene.rotation;
    u.uTaille.value = 0.024 * pose.partTaille;
    // Moins de grains : chacun brille un peu plus, la lumière totale reste comparable.
    u.uOpacite.value = pose.partOpacite * Math.min(1.5, Math.pow(72000 / reglages.particules, 0.3));
    u.uDispersion.value = pose.dispersion;
    u.uTreillis.value = pose.treillis;
    u.uAngleTreillis.value = scene.temps * 0.045 + scene.rotation * 0.25;
    u.uDisque.value = pose.disque;
    u.uAgitation.value = pose.agitation;
    u.uAllumage.value = scene.allumage;
    u.uAttraction.value = scene.pointeur.present ? pose.attraction : 0;
    u.uPointeurLent.value.set(scene.pointeurLent.x, scene.pointeurLent.y);
    u.uPointeurTresLent.value.set(scene.pointeurTresLent.x, scene.pointeurTresLent.y);
    u.uElan.value.set(scene.elan.x, scene.elan.y);
    u.uCouplage.value = 0.55 * Math.min(1, pose.fluide + 0.3);
    u.uGainTreillis.value = Math.min(2.2, 3.4 / geometrie.userData.empilement);
  });

  // Le nuage est incliné comme l'anneau : on le voit de trois quarts.
  return <points ref={points} geometry={geometrie} material={materiau} frustumCulled={false} rotation={[0.41, 0, 0.3, 'ZXY']} renderOrder={3} />;
}
