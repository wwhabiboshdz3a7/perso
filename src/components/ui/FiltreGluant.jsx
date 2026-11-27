/**
 * Filtre SVG de l'effet « gluant » : un flou suivi d'un fort contraste sur la
 * transparence. Deux formes proches se soudent comme deux gouttes de miel.
 * Utilisé par les boutons magnétiques (style `filter: url(#gluant)`).
 */
export default function FiltreGluant() {
  return (
    <svg aria-hidden="true" focusable="false" width="0" height="0" style={{ position: 'absolute' }}>
      <defs>
        <filter id="gluant" x="-20%" y="-20%" width="140%" height="140%" colorInterpolationFilters="sRGB">
          <feGaussianBlur in="SourceGraphic" stdDeviation="8" result="flou" />
          <feColorMatrix in="flou" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 24 -10" />
        </filter>
      </defs>
    </svg>
  );
}
