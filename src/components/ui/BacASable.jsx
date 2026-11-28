// Porte d'entrée du bac à sable. Le simulateur (DemoSandboxModal.jsx, avec ses
// mesures et son QR code) est chargé à la demande : il n'alourdit pas
// l'ouverture du site. Il est préchargé dès que la supernova est allumée, pour
// que le premier clic sur une démo l'ouvre sans attendre.
import { Suspense, lazy, useEffect, useState } from 'react';
import { useAllumee } from '../../hooks/useChapitre.js';
import { useDemoOuverte } from '../../state/bacASable.js';

const charger = () => import('./DemoSandboxModal.jsx');
const Simulateur = lazy(charger);

export default function BacASable() {
  const demo = useDemoOuverte();
  const allumee = useAllumee();
  const [requis, setRequis] = useState(false);

  // Une fois demandé, le simulateur reste monté : il gère lui-même ses
  // animations d'ouverture et de fermeture.
  if (demo && !requis) setRequis(true);

  useEffect(() => {
    if (!allumee) return undefined;
    if (window.requestIdleCallback) {
      const tache = window.requestIdleCallback(charger, { timeout: 4000 });
      return () => window.cancelIdleCallback(tache);
    }
    const minuterie = window.setTimeout(charger, 1500);
    return () => window.clearTimeout(minuterie);
  }, [allumee]);

  return requis ? (
    <Suspense fallback={null}>
      <Simulateur />
    </Suspense>
  ) : null;
}
