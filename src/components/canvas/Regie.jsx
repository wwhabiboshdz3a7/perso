// Régie : à chaque image, avant tout le reste, elle place la caméra d'après la
// pose courante (avec une légère parallaxe qui suit le pointeur), calcule la
// géométrie du système (un trou noir, ou deux qui tournent l'un autour de
// l'autre puis fusionnent), met à jour les uniformes partagés, publie la
// position du trou noir à l'écran et ajuste le palier de qualité selon la
// cadence d'images mesurée.
import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { POSE_NEUTRE, REGLAGES } from '../../config/choregraphie.js';
import { ORDRE, creerRegulateur, definirPalier, palier, palierForce, plafondPalier } from '../../lib/qualite.js';
import { borner, seuilDoux, sortieCubique } from '../../lib/maths.js';
import { scene } from '../../state/scene.js';
import { OMBRE, partage, systeme } from './partage.js';

const vise = new THREE.Vector3();
const projete = new THREE.Vector3();
const vue = new THREE.Vector3();
const rotX = new THREE.Matrix4();
const rotZ = new THREE.Matrix4();
const rotation4 = new THREE.Matrix4();
const echelle4 = new THREE.Matrix4();
const local = new THREE.Vector3();

/** Projette un point du monde en pixels ; retourne la profondeur (distance devant la caméra). */
function versEcran(point, camera, taille, sortie) {
  projete.copy(point).project(camera);
  sortie.x = (projete.x * 0.5 + 0.5) * taille.width;
  sortie.y = (-projete.y * 0.5 + 0.5) * taille.height;
  vue.copy(point).applyMatrix4(camera.matrixWorldInverse);
  return { profondeur: -vue.z, ndcX: projete.x, ndcY: projete.y };
}

/** Géométrie du système pour la pose courante. */
function calculerSysteme(pose, dt) {
  // Apparition : à l'allumage, l'horizon grandit depuis rien.
  const apparition = sortieCubique(seuilDoux(0, 0.55, scene.allumage));
  systeme.echelle = REGLAGES.rayon * Math.max(pose.masse, 0.01);

  // Orientation du disque : bascule vers la caméra, puis roulis dans le cadre.
  rotX.makeRotationX(pose.inclinaison);
  rotZ.makeRotationZ(pose.roulis);
  rotation4.multiplyMatrices(rotZ, rotX);
  systeme.rotation.setFromMatrix4(rotation4);
  systeme.inverse.copy(systeme.rotation).transpose();
  echelle4.makeScale(systeme.echelle, systeme.echelle, systeme.echelle);
  systeme.repere.multiplyMatrices(rotation4, echelle4).setPosition(systeme.centre);

  // Un trou noir, ou deux. `fusion` vaut 1 quand le couple n'en forme plus qu'un :
  // le trou noir né de la fusion est alors le même que celui des autres chapitres.
  const b = borner(pose.binaire);
  const separation = Math.max(0, pose.separation);
  const fusion = 1 - seuilDoux(0.0, 0.5, separation);
  const seul = fusion + (1 - fusion) * (1 - seuilDoux(0.0, 0.5, b));
  const couple = (1 - fusion) * 0.5 * seuilDoux(0.5, 1.0, b);
  systeme.binaire = couple > 0 ? 1 - fusion : 0;
  systeme.approche = couple > 0 ? (1 - borner(separation / POSE_NEUTRE.separation)) * b : 0;

  // Les deux corps tournent d'autant plus vite qu'ils sont proches (loi de Kepler).
  if (scene.capture || scene.mouvementReduit) {
    systeme.phaseOrbitale = scene.temps * 0.45 + systeme.approche * systeme.approche * 9;
  } else {
    const vitesse = 0.45 * Math.min(9, Math.pow(POSE_NEUTRE.separation / Math.max(separation, 0.8), 1.5));
    systeme.phaseOrbitale += dt * (vitesse * pose.rotation + Math.abs(scene.vitesse) * 0.8);
  }

  if (couple > 0) {
    // Le couple : deux masses égales. Pendant la fusion, la masse totale reste 1.
    const total = seul + 2 * couple;
    const demi = separation / 2;
    const angle = systeme.phaseOrbitale;
    systeme.a.set(Math.cos(angle) * demi, 0, Math.sin(angle) * demi, (total / 2) * apparition);
    systeme.b.set(-Math.cos(angle) * demi, 0, -Math.sin(angle) * demi, (total / 2) * apparition);
    // Mini-disques : chacun s'arrête avant la moitié du chemin vers l'autre,
    // puis ils se fondent en un seul disque au moment de la fusion.
    const mini = Math.min(pose.rayonDisque, (0.42 * separation) / Math.max(total / 2, 0.05));
    systeme.rayonA = systeme.rayonB = mini + (pose.rayonDisque - mini) * fusion;
  } else {
    systeme.a.set(0, 0, 0, seul * apparition);
    systeme.b.set(0, 0, 0, 0);
    systeme.rayonA = pose.rayonDisque;
    systeme.rayonB = 0;
  }
  systeme.masse = systeme.a.w + systeme.b.w;

  // Positions des corps dans le monde.
  systeme.mondeA.copy(local.set(systeme.a.x, systeme.a.y, systeme.a.z)).applyMatrix4(systeme.repere);
  systeme.mondeB.copy(local.set(systeme.b.x, systeme.b.y, systeme.b.z)).applyMatrix4(systeme.repere);
}

export default function Regie() {
  const camera = useThree((etat) => etat.camera);
  const taille = useThree((etat) => etat.size);
  const regulateur = useRef(null);
  if (!regulateur.current) regulateur.current = creerRegulateur();
  const stables = useRef(0);

  useEffect(() => {
    camera.fov = REGLAGES.champ;
    camera.near = 0.05;
    camera.far = 90;
    camera.updateProjectionMatrix();
  }, [camera, taille]);

  useFrame(({ gl }, dt) => {
    const pose = scene.pose;

    // Caméra : position (avec parallaxe), point visé, puis décalage d'objectif
    // (la scène glisse dans le cadre sans changer de perspective).
    const p = scene.pointeur.present ? scene.pointeurTresLent : { x: 0, y: 0 };
    const recul = pose.camZ / 12;
    camera.position.set(pose.camX + p.x * 0.7 * pose.parallaxe * recul, pose.camY + p.y * 0.45 * pose.parallaxe * recul, pose.camZ);
    camera.lookAt(vise.set(pose.visX, pose.visY, pose.visZ));
    camera.updateMatrixWorld();
    const m = camera.projectionMatrix.elements;
    m[8] = -pose.ecranX;
    m[9] = -pose.ecranY;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();

    // Géométrie du système et uniformes partagés.
    calculerSysteme(pose, Math.min(dt, 0.1));
    partage.uTemps.value = scene.temps;
    const age = (scene.temps - scene.onde.depart) / 4.2;
    if (age >= 0 && age < 1) partage.uOnde.value.set(0.4 + 13 * sortieCubique(age), scene.onde.force * Math.pow(1 - age, 1.3) * borner(age / 0.03));
    else partage.uOnde.value.set(0, 0);

    // Position et rayon apparent du trou noir, en pixels (curseur, fluide, interface).
    const trou = scene.ecran.trou;
    const { profondeur, ndcX, ndcY } = versEcran(systeme.centre, camera, taille, trou);
    const pixelsParUnite = taille.height / 2 / Math.tan(THREE.MathUtils.degToRad(REGLAGES.champ) / 2) / Math.max(profondeur, 0.1);
    trou.unite = pixelsParUnite; // pixels par unité de scène, à la profondeur du trou noir
    trou.rayon = pixelsParUnite * OMBRE * systeme.echelle * systeme.masse; // rayon de l'ombre
    trou.visible = profondeur > 0.5 && Math.abs(ndcX) < 1.3 && Math.abs(ndcY) < 1.3 && systeme.masse > 0.05;

    // Les deux corps du couple, pour les étiquettes de l'équipe.
    const corps = scene.ecran.trous;
    versEcran(systeme.mondeA, camera, taille, corps[0]);
    versEcran(systeme.mondeB, camera, taille, corps[1]);
    const lisibles = systeme.binaire > 0.95 && pose.binaire > 0.9 && pose.separation > 3.2;
    corps[0].visible = corps[1].visible = lisibles;
    // Rayon de l'ombre et du mini-disque de chaque corps, en pixels (place des étiquettes).
    corps[0].ombre = pixelsParUnite * OMBRE * systeme.echelle * systeme.a.w;
    corps[1].ombre = pixelsParUnite * OMBRE * systeme.echelle * systeme.b.w;
    corps[0].disque = pixelsParUnite * systeme.echelle * systeme.a.w * systeme.rayonA;
    corps[1].disque = pixelsParUnite * systeme.echelle * systeme.b.w * systeme.rayonB;

    // Témoin « image stable » (attendu par les captures et le mode mouvement réduit).
    scene.images += 1;
    if (scene.enChauffe || scene.allumage < 1) stables.current = 0;
    else if (!scene.pret && (stables.current += 1) > 3) scene.pret = true;

    // Cadence d'images et adaptation du palier (voir creerRegulateur).
    scene.diagnostic.dpr = gl.getPixelRatio();
    scene.diagnostic.programmes = gl.info.programs?.length ?? 0;
    if (scene.pause) return;
    const indice = ORDRE.indexOf(palier().cle);
    const adaptation = !(palierForce() || scene.capture || scene.mouvementReduit);
    const mesure = regulateur.current.image(dt, { indice, plafond: plafondPalier(), actif: adaptation });
    if (!mesure) return;
    scene.ips = Math.round(mesure.ips);
    if (mesure.indice !== indice) definirPalier(ORDRE[mesure.indice]);
  }, -10);

  return null;
}
