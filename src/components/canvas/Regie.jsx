// Régie : à chaque image, avant tout le reste, elle place la caméra d'après la
// pose courante, met à jour les uniformes partagés (temps, ondes de choc),
// publie la position du noyau à l'écran et ajuste le palier de qualité selon
// la cadence d'images mesurée.
import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { REGLAGES } from '../../config/choregraphie.js';
import { ORDRE, definirPalier, palier, palierForce, plafondPalier } from '../../lib/qualite.js';
import { borner, sortieCubique } from '../../lib/maths.js';
import { scene } from '../../state/scene.js';
import { NB_ONDES } from '../../shaders/ondes.js';
import { partage } from './partage.js';

const vise = new THREE.Vector3();
const projete = new THREE.Vector3();
const bord = new THREE.Vector3();

/** Rayons et intensités des fronts d'onde pour l'instant `temps`. */
function calculerOndes(temps, intensite) {
  const rayons = partage.uOndes.value;
  const forces = partage.uOndeForces.value;
  const periodiques = NB_ONDES - 1;
  for (let i = 0; i < periodiques; i += 1) {
    const phase = (((temps / REGLAGES.periodeOndes + i / periodiques) % 1) + 1) % 1;
    // Le front part vite puis ralentit, et s'éteint en s'éloignant.
    rayons[i] = 0.95 + 8.2 * (1 - Math.pow(1 - phase, 2.1));
    forces[i] = intensite * Math.pow(1 - phase, 1.7) * borner(phase / 0.05);
  }
  // Onde d'événement : allumage, fusion de l'étoile double.
  const age = (temps - scene.onde.depart) / 4.2;
  if (age >= 0 && age < 1) {
    rayons[periodiques] = 0.5 + 11.5 * sortieCubique(age);
    forces[periodiques] = scene.onde.force * Math.pow(1 - age, 1.4) * borner(age / 0.03);
  } else {
    rayons[periodiques] = 0;
    forces[periodiques] = 0;
  }
}

export default function Regie() {
  const camera = useThree((etat) => etat.camera);
  const taille = useThree((etat) => etat.size);
  const mesure = useRef({ duree: 0, images: 0, attente: 3, bonnes: 0, plancher: -1, lentes: 0 });
  const stables = useRef(0);

  useEffect(() => {
    camera.fov = REGLAGES.champ;
    camera.near = 0.05;
    camera.far = 90;
    camera.updateProjectionMatrix();
  }, [camera, taille]);

  useFrame((_, dt) => {
    const pose = scene.pose;

    // Caméra : position, point visé, puis décalage d'objectif (la scène glisse
    // dans le cadre sans changer de perspective).
    camera.position.set(pose.camX, pose.camY, pose.camZ);
    camera.lookAt(vise.set(pose.visX, pose.visY, pose.visZ));
    camera.updateMatrixWorld();
    const m = camera.projectionMatrix.elements;
    m[8] = -pose.ecranX;
    m[9] = -pose.ecranY;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();

    // Uniformes partagés.
    partage.uTemps.value = scene.temps;
    calculerOndes(scene.temps, pose.ondes * scene.allumage);

    // Position et rayon apparent du noyau, en pixels (pour le curseur et l'interface).
    projete.set(0, 0, 0).project(camera);
    const nova = scene.ecran.nova;
    nova.x = (projete.x * 0.5 + 0.5) * taille.width;
    nova.y = (-projete.y * 0.5 + 0.5) * taille.height;
    bord.set(0, 0, 0).applyMatrix4(camera.matrixWorldInverse);
    const profondeur = -bord.z;
    const pixelsParUnite = taille.height / 2 / Math.tan(THREE.MathUtils.degToRad(REGLAGES.champ) / 2) / Math.max(profondeur, 0.1);
    nova.unite = pixelsParUnite; // pixels par unité de scène, à la profondeur du noyau
    nova.rayon = pixelsParUnite * Math.max(pose.noyau, pose.haloOpacite > 0.5 ? pose.haloRayon * 0.6 : 0.2);
    nova.visible = profondeur > 0.5 && Math.abs(projete.x) < 1.3 && Math.abs(projete.y) < 1.3;

    // Témoin « image stable » (attendu par les captures et le mode mouvement réduit).
    scene.images += 1;
    if (scene.enChauffe || scene.allumage < 1) stables.current = 0;
    else if (!scene.pret && (stables.current += 1) > 3) scene.pret = true;

    // Cadence d'images et adaptation du palier.
    const etat = mesure.current;
    if (scene.pause) return;
    // Une image très longue isolée (onglet réveillé) est ignorée ; une suite d'images
    // très longues est une vraie lenteur et compte dans la mesure.
    if (dt > 0.25) {
      etat.lentes += 1;
      if (etat.lentes < 4) return;
    } else {
      etat.lentes = 0;
    }
    if (etat.attente > 0) {
      etat.attente -= dt;
      return;
    }
    etat.duree += Math.min(dt, 1);
    etat.images += 1;
    if (etat.duree < 2) return;
    const ips = etat.images / etat.duree;
    scene.ips = Math.round(ips);
    etat.duree = 0;
    etat.images = 0;
    if (palierForce() || scene.capture || scene.mouvementReduit) return;

    const indice = ORDRE.indexOf(palier().cle);
    if (ips < 41 && indice > 0) {
      // Trop lent : on descend d'un palier et on ne remontera plus à celui-ci.
      etat.plancher = indice;
      etat.attente = 3;
      etat.bonnes = 0;
      definirPalier(ORDRE[indice - 1]);
    } else if (ips > 57 && indice < plafondPalier() && indice + 1 !== etat.plancher) {
      etat.bonnes += 1;
      if (etat.bonnes >= 4) {
        etat.attente = 3;
        etat.bonnes = 0;
        definirPalier(ORDRE[indice + 1]);
      }
    } else {
      etat.bonnes = 0;
    }
  }, -10);

  return null;
}
