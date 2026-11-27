// B. Manifeste — quelques phrases très grandes. Chaque mot s'allume au passage
// du défilement, pendant que la caméra plonge à travers la coquille de
// particules (pose « manifeste » : le texte tient à gauche, le noyau sort à droite).
import { useRef } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import { MOUVEMENT_REDUIT } from '../../lib/env.js';
import Chapitre from '../ui/Chapitre.jsx';
import Etiquette from '../ui/Etiquette.jsx';

// `chante` : les mots composés en serif italique. L'espace insécable ( )
// garde la ponctuation double collée à son mot.
const PHRASES = [
  { repere: 'Le principe', texte: 'Un site sur mesure ne ressemble qu’à vous.', chante: ['vous.'] },
  { repere: 'Le travail', texte: 'Nous le dessinons, puis nous le codons, ligne après ligne.', chante: ['codons,'] },
  { repere: 'La preuve', texte: 'Rien ne sort d’un gabarit. Vous pouvez le vérifier : tout se teste.', chante: ['teste.'] },
];

function Mot({ progression, debut, fin, accent, children }) {
  const opacity = useTransform(progression, [debut, fin], [0.13, 1]);
  return (
    <motion.span className={accent ? 'chante texte-incandescent text-[1.1em] leading-[0.8]' : undefined} style={MOUVEMENT_REDUIT ? undefined : { opacity }}>
      {children}
    </motion.span>
  );
}

function Phrase({ phrase, indice }) {
  const element = useRef(null);
  // La phrase s'allume entre le bas et le milieu de l'écran.
  const { scrollYProgress } = useScroll({ target: element, offset: ['start 0.92', 'center 0.52'] });
  const mots = phrase.texte.split(' ');
  return (
    <div className="flex min-h-[78svh] flex-col justify-center">
      <p className="meta mb-5 flex items-center gap-3 text-gris sm:mb-7">
        <span className="text-ambre">{String(indice + 1).padStart(2, '0')}</span>
        {phrase.repere}
      </p>
      <p ref={element} className="titre text-[clamp(2.1rem,5.6vw,6rem)] text-pretty">
        {mots.map((mot, position) => (
          <span key={`${mot}-${position}`}>
            <Mot progression={scrollYProgress} debut={(position / mots.length) * 0.82} fin={(position / mots.length) * 0.82 + 0.18} accent={phrase.chante.includes(mot)}>
              {mot}
            </Mot>
            {position < mots.length - 1 ? ' ' : null}
          </span>
        ))}
      </p>
    </div>
  );
}

export default function Manifeste() {
  return (
    <Chapitre id="manifeste" className="page">
      <div className="mx-auto grid max-w-[110rem] lg:grid-cols-12">
        <div className="lg:col-span-9">
          <div className="pt-[20svh]">
            <Etiquette id="manifeste" as="h2">
              Manifeste
            </Etiquette>
          </div>
          {PHRASES.map((phrase, indice) => (
            <Phrase key={phrase.repere} phrase={phrase} indice={indice} />
          ))}
        </div>
      </div>
    </Chapitre>
  );
}
