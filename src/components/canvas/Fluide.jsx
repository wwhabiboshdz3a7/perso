// Fluide visqueux : la matière épaisse qui entoure la supernova.
// Le pointeur, la vitesse de défilement et les astres y injectent de la force
// et de la chaleur ; le résultat est composé avec la scène en lumière additive
// et son champ de vitesse emporte aussi les particules.
import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { REGLAGES } from '../../config/choregraphie.js';
import { usePalier } from '../../hooks/usePalier.js';
import { borner } from '../../lib/maths.js';
import { scene } from '../../state/scene.js';
import { compositionFragment, compositionVertex } from '../../shaders/fluide.js';
import { SimulationFluide } from './fluide/simulation.js';
import { TEXTURE_VIDE, etoiles, partage, rampe } from './partage.js';

const PAS_FIXE = 1 / 60;
const PAS_DE_CHAUFFE = 150; // pas simulés avant une capture déterministe
const projete = new THREE.Vector3();

// Plan de l'anneau, vu à l'écran : une ellipse aplatie et basculée.
const APLATI = 0.42;
const COS_PLAN = Math.cos(0.3);
const SIN_PLAN = Math.sin(0.3);
// Bras de matière autour du noyau : rayon (en rayons de noyau), allure (rad/s),
// élan communiqué au fluide, chaleur déposée par seconde, taille de la tache.
const BRAS = [
  { rayon: 1.5, allure: 0.46, phase: 0, elan: 17, chaleur: 4.2, taille: 0.13 },
  { rayon: 1.5, allure: 0.46, phase: Math.PI, elan: 17, chaleur: 4.2, taille: 0.13 },
  { rayon: 2.3, allure: -0.3, phase: 1.9, elan: 11, chaleur: 2.6, taille: 0.11 },
];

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
  const memoire = useRef({ px: 0, py: 0, connu: false, horloge: 0, chauffe: 0, signature: '' });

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
    const parametres = {
      viscosite: REGLAGES.viscosite * pose.viscosite,
      dissipationVitesse: REGLAGES.dissipationVitesse,
      // Là où le chapitre demande une scène calme, la matière s'éteint plus vite.
      dissipationTeinture: REGLAGES.dissipationTeinture * (1 + 3.5 * (1 - Math.min(1, pose.fluide))),
    };

    // Injections communes : les astres, pour l'instant `t` et un pas `pas`.
    const nourrir = (t, pas) => {
      const nova = scene.ecran.nova;
      const debit = pose.fluide * scene.allumage;
      const cx = nova.x / size.width;
      const cy = 1 - nova.y / size.height;
      const rayon = (nova.unite * Math.max(pose.noyau, 0.25)) / size.height; // rayon du noyau, en hauteurs d'écran
      if (nova.visible && debit > 0.15 && pose.noyau > 0.05) {
        // Des bras de matière tournent dans le plan de l'anneau : la matière chaude
        // est lâchée le long de l'orbite, puis s'étire et refroidit en longs rubans.
        for (const bras of BRAS) {
          const angle = t * bras.allure + bras.phase;
          const cos = Math.cos(angle);
          const sin = Math.sin(angle);
          // Ellipse (orbite vue de trois quarts), basculée comme l'anneau.
          const ex = cos * COS_PLAN - sin * APLATI * SIN_PLAN;
          const ey = cos * SIN_PLAN + sin * APLATI * COS_PLAN;
          const tx = (-sin * COS_PLAN - cos * APLATI * SIN_PLAN) * Math.sign(bras.allure);
          const ty = (-sin * SIN_PLAN + cos * APLATI * COS_PLAN) * Math.sign(bras.allure);
          const portee = rayon * bras.rayon;
          const elan = rayon * bras.elan * debit * pas;
          simulation.eclabousser(
            cx + (ex * portee) / aspect,
            cy + ey * portee,
            (tx * 1.0 + ex * 0.35) * elan,
            (ty * 1.0 + ey * 0.35) * elan,
            bras.chaleur * debit * pas,
            rayon * bras.taille,
          );
        }
      }
      // Le défilement tire la matière : une colonne s'étire derrière le noyau.
      const tirage = scene.capture ? 0 : scene.vitesse;
      if (Math.abs(tirage) > 0.02) {
        simulation.eclabousser(cx, cy, 0, tirage * 2.6 * pas, 0, Math.max(rayon * 1.6, 0.14));
        if (nova.visible && debit > 0.15) simulation.eclabousser(cx, cy, 0, 0, Math.min(Math.abs(tirage), 2) * 1.6 * pas * debit, rayon * 0.5);
      }
      // Étoile double : chaque étoile laisse un sillage qui s'enroule autour de l'autre.
      if (etoiles.presence > 0.05) {
        const points = [etoiles.a, etoiles.b];
        for (let i = 0; i < 2; i += 1) {
          projete.copy(points[i]).project(camera);
          const x = projete.x * 0.5 + 0.5;
          const y = projete.y * 0.5 + 0.5;
          // Direction du mouvement : perpendiculaire au segment qui relie les deux étoiles.
          projete.copy(points[1 - i]).project(camera);
          const dx = (projete.x * 0.5 + 0.5 - x) * aspect;
          const dy = projete.y * 0.5 + 0.5 - y;
          const longueur = Math.hypot(dx, dy) || 1;
          simulation.eclabousser(x, y, (-dy / longueur) * 1.8 * pas, (dx / longueur) * 1.8 * pas, 2.4 * etoiles.presence * pas, 0.015);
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
            // Chaleur déposée par seconde de geste : un fil incandescent, pas une coulée.
            const chaleur = Math.min(9, rapidite * 14) * pas * (0.35 + 0.65 * pose.fluide);
            const etapes = Math.min(4, Math.ceil(distance / 0.02)); // geste rapide : plusieurs taches, pas de pointillés
            for (let i = 1; i <= etapes; i += 1) {
              const k = i / etapes;
              simulation.eclabousser(m.px + (x - m.px) * k, m.py + (y - m.py) * k, ((dx / pas) * force * 0.7) / etapes, ((dy / pas) * force * 0.7) / etapes, chaleur / etapes, 0.021);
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
    materiau.uniforms.uIntensite.value = 0.7 * (0.4 + 0.6 * Math.min(1, pose.fluide));
    partage.uFluide.value = simulation.textureVitesse;
  });

  return (
    <mesh material={materiau} frustumCulled={false} renderOrder={-10}>
      <planeGeometry args={[2, 2]} />
    </mesh>
  );
}
