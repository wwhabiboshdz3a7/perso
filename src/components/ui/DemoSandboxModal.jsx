// -----------------------------------------------------------------------------
// BAC À SABLE — VERSION PROVISOIRE (étape 1)
//
// Ouvre la démo choisie en plein écran, dans une iframe, avec le strict
// nécessaire : nom, ouverture dans un nouvel onglet, fermeture (Échap).
// La version complète (gabarits ordinateur / tablette / mobile, mesures,
// QR code, lien direct, commande d'une architecture similaire) remplacera ce
// fichier. L'état vit dans src/state/bacASable.js et dans l'adresse (#demo=…).
// -----------------------------------------------------------------------------
import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, X } from 'lucide-react';
import { FORMULES, urlDemo } from '../../data/demos.js';
import { fermerDemo, useDemoOuverte } from '../../state/bacASable.js';
import { definirPause } from '../../state/scene.js';

export default function DemoSandboxModal() {
  const demo = useDemoOuverte();
  const fermeture = useRef(null);

  // Tant que la démo est ouverte : scène 3D et défilement en pause, Échap pour fermer.
  useEffect(() => {
    if (!demo) return undefined;
    const precedent = document.activeElement;
    definirPause(true);
    fermeture.current?.focus();
    const surTouche = (evenement) => evenement.key === 'Escape' && fermerDemo();
    window.addEventListener('keydown', surTouche);
    return () => {
      window.removeEventListener('keydown', surTouche);
      definirPause(false);
      precedent?.focus?.();
    };
  }, [demo]);

  return (
    <AnimatePresence>
      {demo ? (
        <motion.div
          key={demo.id}
          className="bac"
          role="dialog"
          aria-modal="true"
          aria-label={`Démo ${demo.nom}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.35 }}
          data-lenis-prevent
        >
          <motion.div
            className="bac__cadre"
            initial={{ y: 24, scale: 0.985 }}
            animate={{ y: 0, scale: 1 }}
            exit={{ y: 16, scale: 0.99 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          >
            <header className="bac__barre">
              <p className="min-w-0">
                <span className="meta block text-ambre">
                  {FORMULES[demo.formule].nom} · {demo.metier}
                </span>
                <span className="titre block truncate text-lg">{demo.nom}</span>
              </p>
              <div className="flex shrink-0 items-center gap-2">
                <a className="bac__bouton" href={urlDemo(demo)} target="_blank" rel="noreferrer">
                  <span className="hidden sm:inline">Ouvrir dans un nouvel onglet</span>
                  <ArrowUpRight size={18} aria-hidden="true" />
                  <span className="sr-only sm:hidden">Ouvrir dans un nouvel onglet</span>
                </a>
                <button ref={fermeture} type="button" className="bac__bouton" onClick={fermerDemo}>
                  <span className="hidden sm:inline">Fermer</span>
                  <X size={18} aria-hidden="true" />
                  <span className="sr-only sm:hidden">Fermer</span>
                </button>
              </div>
            </header>
            <iframe className="bac__vue" src={urlDemo(demo)} title={`Démo ${demo.nom}`} loading="eager" />
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
