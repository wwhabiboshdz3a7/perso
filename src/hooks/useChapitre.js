import { useEffect, useSyncExternalStore } from 'react';
import { useMotionValue } from 'framer-motion';
import { surImage } from '../lib/boucle.js';
import { abonner, scene } from '../state/scene.js';

/** Identifiant du chapitre dominant ; le composant se met à jour quand il change. */
export function useChapitreActif() {
  return useSyncExternalStore(
    (ecouteur) => abonner('chapitre', ecouteur),
    () => scene.chapitre,
    () => 'hero',
  );
}

/**
 * Progression locale d'un chapitre (0 en haut de la section, 1 en bas), sous
 * forme de valeur animée Framer Motion : à combiner avec `useTransform` pour
 * des révélations pilotées par le défilement, sans rendu React.
 */
export function useProgressionChapitre(id) {
  const valeur = useMotionValue(0);
  useEffect(() => surImage(() => valeur.set(scene.local[id] ?? 0), 20), [id, valeur]);
  return valeur;
}

/**
 * Progression du bloc épinglé (sticky) d'un chapitre : 0 quand le haut de la
 * section touche le haut de l'écran, 1 quand son bas touche le bas de l'écran.
 */
export function useEpingleChapitre(id) {
  const valeur = useMotionValue(0);
  useEffect(() => surImage(() => valeur.set(scene.epingle[id] ?? 0), 20), [id, valeur]);
  return valeur;
}

/** Poids d'un chapitre (1 quand il est au centre de l'écran, 0 quand un autre domine). */
export function usePoidsChapitre(id) {
  const valeur = useMotionValue(0);
  useEffect(() => surImage(() => valeur.set(scene.poids[id] ?? 0), 20), [id, valeur]);
  return valeur;
}

/** La supernova est-elle allumée ? (fin du préchargement) */
export function useAllumee() {
  return useSyncExternalStore(
    (ecouteur) => abonner('allumage', ecouteur),
    () => scene.allumee,
    () => false,
  );
}
