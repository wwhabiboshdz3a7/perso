// Carte de la collection : vignette, formule, nom, métier, accroche.
// En liste compacte sur mobile, en vignette à partir de 640 px.
import { forwardRef } from 'react';
import { motion } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';
import { FORMULES } from '../../../data/demos.js';
import { useVideoSurvol } from '../../../hooks/useVideoSurvol.jsx';
import { ouvrirDemo } from '../../../state/bacASable.js';

const DOUX = [0.16, 1, 0.3, 1];

const CarteDemo = forwardRef(function CarteDemo({ demo }, ref) {
  const boucle = useVideoSurvol(demo, 'carte-demo__video');
  return (
    <motion.li
      ref={ref}
      layout
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.5, ease: DOUX, layout: { duration: 0.6, ease: DOUX } }}
    >
      <button
        type="button"
        className="carte-demo group"
        onClick={() => ouvrirDemo(demo.id)}
        onPointerEnter={boucle.entrer}
        onPointerLeave={boucle.sortir}
        data-curseur="Tester"
        data-formule={demo.formule}
      >
        {/* Le nom accessible du bouton est son contenu, précédé de ce préfixe. */}
        <span className="sr-only">Tester la démo : </span>
        <span className="carte-demo__image" aria-hidden="true">
          <img src={demo.apercu} alt="" loading="lazy" decoding="async" width="720" height="450" />
          {boucle.element}
        </span>
        <span className="carte-demo__corps">
          <span className="meta flex flex-wrap items-center gap-x-2 gap-y-0.5 text-gris sm:flex-nowrap">
            <span className="carte-demo__formule">{FORMULES[demo.formule].nom}</span>
            <span className="sm:truncate">{demo.metier}</span>
          </span>
          <span className="carte-demo__nom titre">{demo.nom}</span>
          <span className="carte-demo__accroche">{demo.accroche}</span>
        </span>
        <ArrowUpRight className="carte-demo__fleche" size={18} strokeWidth={1.75} aria-hidden="true" />
      </button>
    </motion.li>
  );
});

export default CarteDemo;
