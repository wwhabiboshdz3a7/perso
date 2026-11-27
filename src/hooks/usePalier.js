import { useSyncExternalStore } from 'react';
import { abonnerPalier, palier } from '../lib/qualite.js';

/** Palier de qualité actif ; le composant se met à jour quand il change. */
export function usePalier() {
  return useSyncExternalStore(abonnerPalier, palier, palier);
}
