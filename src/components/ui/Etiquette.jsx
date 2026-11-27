import { numeroChapitre } from '../../config/navigation.js';

/** Étiquette de section : numéro du chapitre, trait, intitulé (chasse fixe). */
export default function Etiquette({ id, children, as: Balise = 'p', className = '' }) {
  return (
    <Balise className={`meta flex items-center gap-3 text-gris ${className}`}>
      <span className="text-ambre">{numeroChapitre(id)}</span>
      <span className="h-px w-8 bg-white/20" aria-hidden="true" />
      {children}
    </Balise>
  );
}
