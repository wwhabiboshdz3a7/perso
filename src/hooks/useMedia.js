import { useSyncExternalStore } from 'react';

/** Suit une requête média CSS : `const large = useMedia('(min-width: 64rem)')`. */
export function useMedia(requete) {
  return useSyncExternalStore(
    (ecouteur) => {
      const media = window.matchMedia(requete);
      media.addEventListener('change', ecouteur);
      return () => media.removeEventListener('change', ecouteur);
    },
    () => window.matchMedia(requete).matches,
    () => false,
  );
}
