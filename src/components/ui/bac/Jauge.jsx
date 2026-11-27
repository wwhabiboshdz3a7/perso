const RAYON = 20;
const PERIMETRE = 2 * Math.PI * RAYON;

/**
 * Jauge circulaire d'un score Lighthouse (0 à 100).
 *   - `score` renseigné : l'arc est plein jusqu'au score, le nombre est affiché ;
 *   - sinon : l'arc est en pointillés et indique l'`objectif`, libellé comme tel.
 */
export default function Jauge({ libelle, score = null, objectif = 90 }) {
  const mesure = typeof score === 'number';
  const part = (mesure ? score : objectif) / 100;
  return (
    <div className="jauge" data-mesure={mesure}>
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <circle cx="24" cy="24" r={RAYON} className="jauge__piste" />
        <circle
          cx="24"
          cy="24"
          r={RAYON}
          className="jauge__arc"
          strokeDasharray={mesure ? `${PERIMETRE * part} ${PERIMETRE}` : '1.5 3.2'}
          transform="rotate(-90 24 24)"
        />
      </svg>
      <span className="jauge__valeur">{mesure ? score : `${objectif}+`}</span>
      <span className="jauge__libelle">{libelle}</span>
      <span className="sr-only">{mesure ? `${libelle} : ${score} sur 100, mesuré.` : `${libelle} : objectif ${objectif} ou plus, pas encore mesuré.`}</span>
    </div>
  );
}
