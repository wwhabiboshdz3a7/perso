import { motion } from 'framer-motion';
import { MOUVEMENT_REDUIT, PARAMS } from '../../lib/env.js';
import { typographier } from '../../lib/typographie.js';

const DOUX = [0.16, 1, 0.3, 1];
const IMMEDIAT = PARAMS.capture || MOUVEMENT_REDUIT;

/**
 * Révèle un texte mot par mot : chaque mot monte derrière un masque.
 *
 *   <MotsReveles texte="Un site ne se remplit pas." visible={allumee} />
 *   <MotsReveles texte="…" auDefilement />      // se révèle en entrant dans l'écran
 *
 * `chante` : indices (ou mots) à composer en serif italique incandescente.
 */
export function MotsReveles({ texte, visible = true, auDefilement = false, delai = 0, pas = 0.055, chante = [], className = '' }) {
  // Les espaces insécables gardent « : ; ? ! » collés au mot qui précède.
  const mots = typographier(texte).split(' ');
  const etat = auDefilement ? undefined : visible ? 'montre' : 'cache';
  return (
    <motion.span
      className={className}
      initial={IMMEDIAT ? 'montre' : 'cache'}
      animate={etat}
      whileInView={auDefilement ? 'montre' : undefined}
      viewport={auDefilement ? { once: true, amount: 0.6 } : undefined}
      transition={{ staggerChildren: pas, delayChildren: delai }}
    >
      {mots.map((mot, indice) => {
        const accent = chante.includes(indice) || chante.includes(mot);
        return (
          <span key={`${mot}-${indice}`} className="mot">
            <motion.span
              className={`mot__interieur ${accent ? 'chante texte-incandescent mot--chante' : ''}`}
              variants={{ cache: { y: '112%' }, montre: { y: '0%' } }}
              transition={{ duration: IMMEDIAT ? 0 : 1.1, ease: DOUX }}
            >
              {mot}
            </motion.span>
            {indice < mots.length - 1 ? ' ' : null}
          </span>
        );
      })}
    </motion.span>
  );
}

/** Fait apparaître un bloc en fondu, avec une légère montée. */
export function Apparition({ visible = true, auDefilement = false, delai = 0, className = '', as = 'div', children, ...autres }) {
  const Balise = motion[as] || motion.div;
  const etat = auDefilement ? undefined : visible ? 'montre' : 'cache';
  return (
    <Balise
      className={className}
      initial={IMMEDIAT ? 'montre' : 'cache'}
      animate={etat}
      whileInView={auDefilement ? 'montre' : undefined}
      viewport={auDefilement ? { once: true, amount: 0.4 } : undefined}
      variants={{ cache: { opacity: 0, y: 24 }, montre: { opacity: 1, y: 0 } }}
      transition={{ duration: IMMEDIAT ? 0 : 1, ease: DOUX, delay: delai }}
      {...autres}
    >
      {children}
    </Balise>
  );
}
