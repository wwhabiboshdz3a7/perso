// Fluide visqueux : la matière épaisse qui tombe dans le trou noir.
// Le pointeur et le défilement y injectent de la force et de la chaleur ; un
// tourbillon calé sur le disque (vu de biais : une ellipse) l'enroule, et
// l'horizon l'avale. Le résultat est composé avec la scène en lumière
// additive : de longues coulées lumineuses, comme du miel ou de la lave.
// Son champ de vitesse emporte aussi les particules.
import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { REGLAGES } from '../../config/choregraphie.js';
import { usePalier } from '../../hooks/usePalier.js';
import { borner } from '../../lib/maths.js';
import { scene } from '../../state/scene.js';
import { compositionFragment, compositionVertex } from '../../shaders/fluide.js';
import { SimulationFluide } from './fluide/simulation.js';
import { TEXTURE_VIDE, partage, rampe, systeme } from './partage.js';

const PAS_FIXE = 1 / 60;
const PAS_DE_CHAUFFE = 150; // pas simulés avant une capture déterministe
const HAUT = new THREE.Vector3(0, 1, 0);
const normale = new THREE.Vector3();
const versCamera = new THREE.Vector3();
const axe = new THREE.Vector3();
const projete = new THREE.Vector3();
const centreEcran = new THREE.Vector3();

// Coulées d'ambiance : deux sources lentes au bord du disque.
const SOURCES = [
  { rayon: 9.5, allure: 0.32, phase: 0.4, chaleur: 0.75 },
  { rayon: 8.0, allure: 0.32, phase: 3.5, chaleur: 0.6 },
];

/** Géométrie du disque à l'écran : centre, échelle, aplatissement, grand axe. */
function disqueAEcran(camera, size, trou) {
  const t = scene.ecran.trou;
  const aspect = size.width / size.height;
  normale.copy(HAUT).applyMatrix3(systeme.rotation);
  versCamera.setFromMatrixPosition(camera.matrixWorld).sub(systeme.centre).normalize();
  const cote = normale.dot(versCamera);
  // Grand axe : la droite du plan du disque perpendiculaire à la ligne de visée.
  axe.crossVectors(normale, versCamera);
  if (axe.lengthSq() < 1e-6) axe.set(1, 0, 0).applyMatrix3(systeme.rotation);
  axe.normalize();
  centreEcran.copy(systeme.centre).project(camera);
  projete.copy(axe).multiplyScalar(systeme.echelle * 4).add(systeme.centre).project(camera);
  let ax = (projete.x - centreEcran.x) * aspect;
  let ay = projete.y - centreEcran.y;
  const l = Math.hypot(ax, ay) || 1;
  ax /= l;
  ay /= l;
  trou.x = t.x / size.width;
  trou.y = 1 - t.y / size.height;
  trou.rs = (t.unite * systeme.echelle * Math.max(systeme.masse, 0.05)) / size.height;
  trou.ombre = systeme.masse > 0.05 ? t.rayon / size.height : 0;
  trou.aplati = Math.max(Math.abs(cote), 0.08);
  trou.axeX = ax;
  trou.axeY = ay;
  trou.sens = cote >= 0 ? 1 : -1; // vu d'en dessous, la rotation s'inverse
  return trou;
}

/** Point du disque à l'écran (0 → 1) et direction de la rotation, pour un rayon en Rs et un angle. */
function pointDuDisque(trou, aspect, rayon, angle, sortie) {
  const nx = -trou.axeY;
  const ny = trou.axeX;
  const qx = Math.cos(angle) * rayon * trou.rs;
  const qy = Math.sin(angle) * rayon * trou.rs * trou.aplati;
  sortie.x = trou.x + (qx * trou.axeX + qy * nx) / aspect;
  sortie.y = trou.y + qx * trou.axeY + qy * ny;
  // Tangente (sens horaire dans le disque déplié).
  const tx = Math.sin(angle) * trou.sens;
  const ty = -Math.cos(angle) * trou.aplati * trou.sens;
  sortie.tx = tx * trou.axeX + ty * nx;
  sortie.ty = tx * trou.axeY + ty * ny;
  return sortie;
}

export default function Fluide() {
  const reglages = usePalier();
  const gl = useThree((etat) => etat.gl);
  const simulation = useMemo(() => new SimulationFluide(gl, reglages.fluide), [gl, reglages.fluide]);
  const materiau = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: compositionVertex,
        fragmentShader: compositionFragment,
        uniforms: {
          uTeinture: { value: TEXTURE_VIDE },
          uTexel: { value: new THREE.Vector2(1 / 256, 1 / 256) },
          uIntensite: { value: 1 },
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
  const memoire = useRef({ px: 0, py: 0, connu: false, horloge: 0, chauffe: 0, signature: '', trou: {}, point: {} });

  useEffect(
    () => () => {
      simulation.liberer();
      partage.uFluide.value = TEXTURE_VIDE;
      scene.enChauffe = false;
    },
    [simulation],
  );
  useEffect(() => () => materiau.dispose(), [materiau]);

  useFrame(({ camera, size }, dt) => {
    const aspect = size.width / size.height;
    simulation.dimensionner(aspect);
    const pose = scene.pose;
    const m = memoire.current;
    const trou = disqueAEcran(camera, size, m.trou);
    const actif = scene.ecran.trou.visible ? 1 : 0;
    // Le tourbillon : rotation et chute, proportionnées à la taille du trou noir à l'écran.
    trou.tourbillon = 2.6 * trou.rs * trou.sens * (0.6 + 0.4 * pose.rotation) * (1 + 0.6 * Math.min(Math.abs(scene.vitesse), 2));
    trou.chute = 2.4 * trou.rs;
    trou.portee = Math.max(18, pose.rayonDisque * 2);
    trou.force = actif * scene.allumage * Math.min(1, 0.4 + pose.fluide);
    const parametres = {
      viscosite: REGLAGES.viscosite * pose.viscosite,
      dissipationVitesse: REGLAGES.dissipationVitesse,
      // Là où le chapitre demande une scène calme, la matière s'éteint plus vite.
      dissipationTeinture: REGLAGES.dissipationTeinture * (1 + 3 * (1 - Math.min(1, pose.fluide))),
      trou,
    };

    // Injections communes : coulées d'ambiance et défilement, pour l'instant `t` et un pas `pas`.
    const nourrir = (t, pas) => {
      const debit = pose.fluide * scene.allumage * actif;
      if (debit <= 0.02 || trou.rs <= 0) return;
      const p = m.point;
      // Pas de coulées d'ambiance autour du couple de trous noirs : seul le geste en dépose.
      const ambiance = 1 - systeme.binaire;
      for (const source of ambiance > 0.05 ? SOURCES : []) {
        pointDuDisque(trou, aspect, source.rayon, t * source.allure + source.phase, p);
        simulation.eclabousser(p.x, p.y, p.tx * trou.rs * 18 * pas, p.ty * trou.rs * 18 * pas, source.chaleur * debit * ambiance * pas, trou.rs * 0.6);
      }
      // Le défilement nourrit le disque : la matière entre par les deux bouts du grand axe.
      // Un saut rapide (lien du menu) ne dépose rien : la matière jaillirait en gouttes
      // éparses pendant que le trou noir traverse l'écran.
      const vitesse = Math.abs(scene.vitesse);
      const tirage = scene.capture || vitesse > 2.2 ? 0 : Math.min(vitesse, 1.2);
      if (tirage > 0.04 && systeme.binaire < 0.05) {
        for (const angle of [0, Math.PI]) {
          pointDuDisque(trou, aspect, 8.5, angle + t * 0.2, p);
          simulation.eclabousser(p.x, p.y, p.tx * tirage * trou.rs * 9 * pas, p.ty * tirage * trou.rs * 9 * pas, tirage * 1.1 * debit * pas, trou.rs * 0.8);
        }
      }
    };

    if (scene.capture || scene.mouvementReduit) {
      // Image déterministe : on repart d'un fluide au repos et on simule un
      // nombre fixe de pas, avec une horloge qui ne dépend pas de la machine.
      const signature = `${Math.round(scene.position * 200)}|${size.width}x${size.height}|${reglages.cle}`;
      if (signature !== m.signature) {
        m.signature = signature;
        m.chauffe = 0;
        scene.enChauffe = true;
        scene.pret = false;
        simulation.vider();
      }
      if (m.chauffe < PAS_DE_CHAUFFE && scene.allumage >= 1) {
        for (let i = 0; i < 11 && m.chauffe < PAS_DE_CHAUFFE; i += 1) {
          nourrir(scene.temps - (PAS_DE_CHAUFFE - m.chauffe) * PAS_FIXE * 2, PAS_FIXE * 2);
          simulation.pas(PAS_FIXE * 2, parametres);
          m.chauffe += 1;
        }
      } else if (m.chauffe >= PAS_DE_CHAUFFE) {
        scene.enChauffe = false;
      }
    } else if (!scene.pause) {
      const pas = Math.min(dt, 1 / 30);
      m.horloge += pas;

      // Pointeur : le geste pousse le fluide et y dépose de la matière chaude.
      const p = scene.pointeur;
      if (p.present) {
        const x = p.x * 0.5 + 0.5;
        const y = p.y * 0.5 + 0.5;
        if (m.connu) {
          const dx = (x - m.px) * aspect; // en hauteurs d'écran
          const dy = y - m.py;
          const distance = Math.hypot(dx, dy);
          if (distance > 0.0006) {
            const rapidite = distance / pas;
            const force = borner(rapidite, 0, 3) / Math.max(rapidite, 1e-4);
            // Chaleur déposée par seconde de geste : un filet épais et lumineux, que le
            // tourbillon étire ensuite en longue coulée.
            const chaleur = Math.min(7, rapidite * 10) * pas * (0.45 + 0.55 * pose.fluide);
            const etapes = Math.min(4, Math.ceil(distance / 0.02)); // geste rapide : plusieurs taches, pas de pointillés
            for (let i = 1; i <= etapes; i += 1) {
              const k = i / etapes;
              simulation.eclabousser(m.px + (x - m.px) * k, m.py + (y - m.py) * k, ((dx / pas) * force * 0.8) / etapes, ((dy / pas) * force * 0.8) / etapes, chaleur / etapes, 0.017);
            }
          }
        }
        m.px = x;
        m.py = y;
        m.connu = true;
      }

      nourrir(m.horloge, pas);
      simulation.pas(pas, parametres);
    }

    materiau.uniforms.uTeinture.value = simulation.textureTeinture;
    materiau.uniforms.uTexel.value.copy(simulation.texelTeinture);
    materiau.uniforms.uIntensite.value = 0.95 * (0.4 + 0.6 * Math.min(1, pose.fluide));
    partage.uFluide.value = simulation.textureVitesse;
  });

  return (
    <mesh material={materiau} frustumCulled={false} renderOrder={-10}>
      <planeGeometry args={[2, 2]} />
    </mesh>
  );
}
