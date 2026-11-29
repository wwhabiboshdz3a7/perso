// En-tête fixe : logo, navigation par ancres, repère du chapitre en cours et
// accès direct au bac à sable. Il s'efface quand on descend, revient quand on remonte.
import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Menu, X } from 'lucide-react';
import { CHAPITRES, numeroChapitre } from '../../config/navigation.js';
import { DEMO_VEDETTE } from '../../data/demos.js';
import { useAllumee, useChapitreActif } from '../../hooks/useChapitre.js';
import { surImage } from '../../lib/boucle.js';
import { rendreInerte } from '../../lib/inerte.js';
import { PARAMS } from '../../lib/env.js';
import { ouvrirDemo } from '../../state/bacASable.js';
import { figerDefilement, scene } from '../../state/scene.js';
import Bouton from './Bouton.jsx';
import Logo from './Logo.jsx';

const LIENS = CHAPITRES.filter((chapitre) => chapitre.menu);

export default function EnTete() {
  const actif = useChapitreActif();
  const allumee = useAllumee();
  const [cache, setCache] = useState(false);
  const [detache, setDetache] = useState(false);
  const [ouvert, setOuvert] = useState(false);

  useEffect(
    () =>
      surImage(() => {
        const loin = scene.defilement > scene.hauteur * 0.6;
        setDetache(scene.defilement > 24);
        if (!loin || scene.vitesse < -0.08) setCache(false);
        else if (scene.vitesse > 0.25) setCache(true);
      }, 40),
    [],
  );

  // Menu mobile : fermeture avec Échap, page figée et inerte derrière (la
  // tabulation reste entre l'en-tête et le menu).
  useEffect(() => {
    if (!ouvert) return undefined;
    const surTouche = (evenement) => evenement.key === 'Escape' && setOuvert(false);
    window.addEventListener('keydown', surTouche);
    figerDefilement('menu', true);
    const fond = [...document.querySelectorAll('#contenu, .rail, .pied, .evitement')];
    fond.forEach((element) => rendreInerte(element, 'menu', true));
    return () => {
      window.removeEventListener('keydown', surTouche);
      figerDefilement('menu', false);
      fond.forEach((element) => rendreInerte(element, 'menu', false));
    };
  }, [ouvert]);

  const chapitre = CHAPITRES.find((entree) => entree.id === actif);

  return (
    <>
      <motion.header
        className="entete"
        data-detache={detache}
        initial={PARAMS.capture ? false : { y: '-110%' }}
        animate={{ y: !allumee || (cache && !ouvert) ? '-110%' : '0%' }}
        transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1], delay: allumee && !detache ? 0.5 : 0 }}
      >
        <div className="entete__barre page">
          {/* Le nom accessible du lien est celui du logo (le nom de la marque). */}
          <a href="#hero" className="entete__logo" title="Retour en haut de page">
            <Logo className="text-[1.35rem]" />
          </a>

          <nav className="entete__nav" aria-label="Sections du site">
            {LIENS.map((lien) => (
              <a key={lien.id} href={`#${lien.id}`} className="entete__lien" aria-current={actif === lien.id ? 'true' : undefined}>
                {lien.court || lien.libelle}
              </a>
            ))}
          </nav>

          <div className="entete__droite">
            <p className="entete__repere meta" aria-hidden="true">
              <span className="text-ambre">{numeroChapitre(actif)}</span>
              <span className="opacity-40"> / {String(CHAPITRES.length).padStart(2, '0')}</span>
              <span className="entete__repere-nom"> — {chapitre?.court || chapitre?.libelle}</span>
            </p>
            <Bouton variante="verre" taille="petit" temoin className="entete__action" onClick={() => ouvrirDemo(DEMO_VEDETTE.id)}>
              Tester une démo
            </Bouton>
            <button type="button" className="entete__menu" aria-expanded={ouvert} aria-controls="menu-mobile" onClick={() => setOuvert((valeur) => !valeur)}>
              <span className="sr-only">{ouvert ? 'Fermer le menu' : 'Ouvrir le menu'}</span>
              {ouvert ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
            </button>
          </div>
        </div>
      </motion.header>

      <AnimatePresence>
        {ouvert ? (
          <motion.nav
            id="menu-mobile"
            className="menu-mobile page"
            aria-label="Menu"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
            data-lenis-prevent
          >
            <ul>
              {LIENS.map((lien, indice) => (
                <motion.li
                  key={lien.id}
                  initial={{ y: 28, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1], delay: 0.05 + indice * 0.05 }}
                >
                  <a href={`#${lien.id}`} onClick={() => setOuvert(false)}>
                    <span className="meta text-ambre">{numeroChapitre(lien.id)}</span>
                    <span className="titre text-4xl">{lien.libelle}</span>
                  </a>
                </motion.li>
              ))}
            </ul>
            <Bouton
              className="self-start"
              onClick={() => {
                setOuvert(false);
                ouvrirDemo(DEMO_VEDETTE.id);
              }}
            >
              Tester une démo en live
            </Bouton>
          </motion.nav>
        ) : null}
      </AnimatePresence>
    </>
  );
}
