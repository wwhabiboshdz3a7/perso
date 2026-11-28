// Carte phare de la grille bento : grande image, inclinée en 3D vers le
// pointeur, avec un reflet qui suit le geste. Un clic ouvre le bac à sable.
import { motion } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';
import { FORMULES } from '../../../data/demos.js';
import { useInclinaison } from '../../../hooks/useInclinaison.js';
import { useVideoSurvol } from '../../../hooks/useVideoSurvol.jsx';
import { ouvrirDemo } from '../../../state/bacASable.js';

export default function CartePhare({ demo, rang, className = '' }) {
  const { style, reflet, presence, suivre, relacher } = useInclinaison({ amplitude: 6 });
  const boucle = useVideoSurvol(demo, 'phare__video');

  return (
    <li className={`phare ${className}`}>
      <motion.button
        type="button"
        className="phare__carte group"
        style={{ ...style, '--teinte': demo.accent }}
        onPointerEnter={boucle.entrer}
        onPointerMove={suivre}
        onPointerLeave={(evenement) => {
          relacher?.(evenement);
          boucle.sortir();
        }}
        onClick={() => ouvrirDemo(demo.id)}
        data-curseur="Tester"
      >
        {/* Le nom accessible du bouton est son contenu, précédé de ce préfixe. */}
        <span className="sr-only">Tester la démo : </span>
        <span className="phare__image" aria-hidden="true">
          <img src={demo.apercu.replace('.webp', '-grand.webp')} alt="" decoding="async" width="1280" height="800" />
          {boucle.element}
          <span className="phare__voile" />
          <motion.span className="phare__reflet" style={{ background: reflet, opacity: presence }} />
        </span>

        <span className="phare__haut">
          <span className="meta flex items-center gap-2 text-encre/80">
            <span className="text-ambre" aria-hidden="true">
              {String(rang).padStart(2, '0')}
            </span>
            <span className="h-px w-5 bg-white/30" aria-hidden="true" />
            {FORMULES[demo.formule].nom} · {demo.secteur}
          </span>
          <span className="phare__fleche" aria-hidden="true">
            <ArrowUpRight size={18} strokeWidth={1.75} />
          </span>
        </span>

        <span className="phare__bas">
          <span className="meta block text-ambre">{demo.metier}</span>
          <span className="phare__nom titre mt-2 block">{demo.nom}</span>
          <span className="chante mt-2 block text-[clamp(1.15rem,1.5vw,1.6rem)] leading-tight text-encre/85">{demo.accroche}</span>
          <span className="phare__essai mt-4 hidden text-sm leading-snug text-encre/65 lg:block">
            <span className="meta mr-2 text-gris">À tester</span>
            {demo.aTester}
          </span>
        </span>
      </motion.button>
    </li>
  );
}
