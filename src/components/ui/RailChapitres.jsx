// Rail latéral : un repère par chapitre, le chapitre en cours est mis en avant.
// Masqué sur petit écran.
import { CHAPITRES, numeroChapitre } from '../../config/navigation.js';
import { useAllumee, useChapitreActif } from '../../hooks/useChapitre.js';

export default function RailChapitres() {
  const actif = useChapitreActif();
  const allumee = useAllumee();
  return (
    <nav className="rail" aria-label="Chapitres" data-visible={allumee}>
      <ol>
        {CHAPITRES.map((chapitre) => (
          <li key={chapitre.id}>
            <a href={`#${chapitre.id}`} className="rail__lien" aria-current={actif === chapitre.id ? 'true' : undefined}>
              <span className="rail__nom meta">
                {numeroChapitre(chapitre.id)} · {chapitre.court || chapitre.libelle}
              </span>
              <span className="rail__trait" aria-hidden="true" />
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
