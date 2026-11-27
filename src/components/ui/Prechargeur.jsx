// Préchargeur : l'anneau se trace à mesure que le site se charge (progression
// réelle : polices, aperçus, module 3D, première image), le compteur va de
// 0 % à 100 %, puis l'anneau s'ouvre et la supernova s'allume.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check } from 'lucide-react';
import { surImage } from '../../lib/boucle.js';
import { MOUVEMENT_REDUIT, PARAMS } from '../../lib/env.js';
import { abonnerChargement, lireChargement } from '../../state/chargement.js';
import { allumer } from '../../state/scene.js';
import Logo from './Logo.jsx';

const PERIMETRE = 2 * Math.PI * 46;
const DELAI_MAXIMAL = 14; // secondes : au-delà, on ouvre le site sans attendre la 3D

export default function Prechargeur() {
  const [termine, setTermine] = useState(PARAMS.capture);
  const chargement = useSyncExternalStore(abonnerChargement, lireChargement, lireChargement);
  const compteur = useRef(null);
  const arc = useRef(null);
  const reel = useRef(0);
  reel.current = chargement.progression;

  useEffect(() => {
    if (PARAMS.capture) {
      allumer();
      return undefined;
    }
    document.documentElement.classList.add('prechargement');
    let affiche = 0;
    let ecoule = 0;
    let fini = false;
    const retirer = surImage((dt) => {
      if (fini) return;
      ecoule += dt;
      const cible = ecoule > DELAI_MAXIMAL ? 1 : reel.current;
      // Le compteur rejoint la progression réelle sans jamais la dépasser.
      const vitesse = Math.max((cible - affiche) * 3.2, 0.22);
      affiche = Math.min(cible, affiche + vitesse * dt);
      const pourcent = Math.round(affiche * 100);
      if (compteur.current) compteur.current.textContent = String(pourcent).padStart(3, '0');
      if (arc.current) arc.current.style.strokeDashoffset = String(PERIMETRE * (1 - affiche));
      if (affiche >= 0.999) {
        fini = true;
        window.setTimeout(
          () => {
            document.documentElement.classList.remove('prechargement');
            allumer();
            setTermine(true);
          },
          MOUVEMENT_REDUIT ? 0 : 320,
        );
      }
    }, 5);
    return () => {
      retirer();
      document.documentElement.classList.remove('prechargement');
    };
  }, []);

  return (
    <AnimatePresence>
      {!termine ? (
        <motion.div
          key="prechargeur"
          className="prechargeur"
          role="status"
          aria-live="polite"
          aria-label="Chargement du site"
          exit={{ opacity: 0, transition: { duration: MOUVEMENT_REDUIT ? 0.2 : 1.1, ease: [0.65, 0, 0.35, 1], delay: MOUVEMENT_REDUIT ? 0 : 0.15 } }}
        >
          <div className="prechargeur__haut page">
            <Logo className="text-xl" />
            <span className="meta text-gris">Chargement</span>
          </div>

          <motion.div
            className="prechargeur__anneau"
            exit={MOUVEMENT_REDUIT ? undefined : { scale: 7, opacity: 0, transition: { duration: 1.25, ease: [0.7, 0, 0.3, 1] } }}
          >
            <svg viewBox="0 0 100 100" aria-hidden="true">
              <circle cx="50" cy="50" r="46" className="prechargeur__piste" />
              <circle
                ref={arc}
                cx="50"
                cy="50"
                r="46"
                className="prechargeur__arc"
                strokeDasharray={PERIMETRE}
                strokeDashoffset={PERIMETRE}
                transform="rotate(-90 50 50)"
              />
            </svg>
          </motion.div>

          <div className="prechargeur__bas page">
            <p className="prechargeur__compteur" aria-hidden="true">
              <span ref={compteur}>000</span>
              <span className="prechargeur__pourcent">%</span>
            </p>
            <ul className="prechargeur__etapes meta">
              {chargement.etapes.map((etape) => (
                <li key={etape.cle} data-fait={etape.fait}>
                  <span className="prechargeur__coche">{etape.fait ? <Check size={11} strokeWidth={3} aria-hidden="true" /> : null}</span>
                  {etape.libelle}
                </li>
              ))}
            </ul>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
