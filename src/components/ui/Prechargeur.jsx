// Préchargeur : l'anneau se trace à mesure que le site se charge (progression
// réelle : polices, aperçus, module 3D, première image), le compteur va de
// 0 % à 100 %, puis l'anneau s'ouvre et le trou noir s'allume.
//
// Lien direct vers une démo (`#demo=…`) : le bac à sable passe devant, le
// préchargeur ne s'affiche pas. Le site se charge derrière et le trou noir
// s'allume quand le visiteur referme la démo.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check } from 'lucide-react';
import { garderEveillee, surImage } from '../../lib/boucle.js';
import { MOUVEMENT_REDUIT, PARAMS } from '../../lib/env.js';
import { abonnerChargement, chargementTermine, lireChargement } from '../../state/chargement.js';
import { rendreInerte } from '../../lib/inerte.js';
import { abonner, allumer, figerDefilement, rejoindreAncre, scene } from '../../state/scene.js';
import Logo from './Logo.jsx';

const PERIMETRE = 2 * Math.PI * 46;
const DELAI_MAXIMAL = 14; // secondes : au-delà, on ouvre le site sans attendre la 3D

export default function Prechargeur() {
  const [termine, setTermine] = useState(PARAMS.capture);
  const chargement = useSyncExternalStore(abonnerChargement, lireChargement, lireChargement);
  // Une démo ouverte par-dessus (lien direct) : le préchargeur s'efface devant elle.
  const enPause = useSyncExternalStore(
    (ecouteur) => abonner('pause', ecouteur),
    () => scene.pause,
    () => false,
  );
  const compteur = useRef(null);
  const arc = useRef(null);
  const reel = useRef(0);
  reel.current = chargement.progression;

  useEffect(() => {
    if (PARAMS.capture) {
      allumer();
      rejoindreAncre();
      return undefined;
    }
    figerDefilement('prechargement', true);
    // Tant que le voile couvre la page, la tabulation n'atteint pas les liens cachés dessous.
    const page = document.getElementById('page');
    rendreInerte(page, 'prechargement', true);
    let affiche = 0;
    let ecoule = 0;
    let fini = false;
    let minuterie = 0;
    let desabonner = null;
    let retirer = null;
    // Le compteur avance même derrière une démo ouverte (lien direct) : la boucle ne s'endort pas avant.
    const liberer = garderEveillee(() => !fini);
    const ouvrir = () => {
      figerDefilement('prechargement', false);
      rendreInerte(page, 'prechargement', false);
      allumer();
      // Lien vers une section (#contact…) : on s'y place dès que la page est libérée.
      rejoindreAncre();
      setTermine(true);
    };
    retirer = surImage((dt) => {
      if (fini) return;
      ecoule += dt;
      // Bac à sable ouvert : la scène 3D est en pause et ne rendra sa première
      // image qu'à la fermeture. On ne l'attend pas.
      const reelle = scene.pause && chargementTermine(['image']) ? 1 : reel.current;
      const cible = ecoule > DELAI_MAXIMAL ? 1 : reelle;
      // Le compteur rejoint la progression réelle sans jamais la dépasser.
      const vitesse = Math.max((cible - affiche) * 3.2, 0.22);
      affiche = Math.min(cible, affiche + vitesse * dt);
      const pourcent = Math.round(affiche * 100);
      if (compteur.current) compteur.current.textContent = String(pourcent).padStart(3, '0');
      if (arc.current) arc.current.style.strokeDashoffset = String(PERIMETRE * (1 - affiche));
      if (affiche >= 0.999) {
        fini = true;
        // Le compteur est arrivé : il n'a plus rien à faire à chaque image.
        retirer?.();
        retirer = null;
        if (scene.pause) {
          // Une démo est ouverte par-dessus : le trou noir s'allumera à sa fermeture.
          setTermine(true);
          desabonner = abonner('pause', () => {
            if (scene.pause) return;
            desabonner?.();
            desabonner = null;
            ouvrir();
          });
        } else {
          minuterie = window.setTimeout(ouvrir, MOUVEMENT_REDUIT ? 0 : 320);
        }
      }
    }, 5);
    return () => {
      retirer?.();
      liberer();
      desabonner?.();
      window.clearTimeout(minuterie);
      figerDefilement('prechargement', false);
      rendreInerte(page, 'prechargement', false);
    };
  }, []);

  return (
    <AnimatePresence>
      {!termine ? (
        <motion.div
          key="prechargeur"
          className="prechargeur"
          data-efface={enPause}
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
