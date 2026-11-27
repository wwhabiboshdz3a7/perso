import { useMemo } from 'react';
import qrcode from 'qrcode-generator';

/**
 * QR code dessiné en SVG (généré dans le navigateur, sans service externe).
 * Modules sombres sur fond clair : le contraste dont les lecteurs ont besoin.
 */
export default function CodeQR({ texte, className = '', titre = 'QR code' }) {
  const { chemin, cote } = useMemo(() => {
    const code = qrcode(0, 'M');
    code.addData(texte);
    code.make();
    const nombre = code.getModuleCount();
    let trace = '';
    for (let ligne = 0; ligne < nombre; ligne += 1) {
      let debut = -1;
      for (let colonne = 0; colonne <= nombre; colonne += 1) {
        const sombre = colonne < nombre && code.isDark(ligne, colonne);
        if (sombre && debut < 0) debut = colonne;
        if (!sombre && debut >= 0) {
          // Une suite de modules sombres devient un seul rectangle.
          trace += `M${debut} ${ligne}h${colonne - debut}v1h-${colonne - debut}z`;
          debut = -1;
        }
      }
    }
    return { chemin: trace, cote: nombre };
  }, [texte]);

  const marge = 4; // zone de silence réglementaire, en modules
  const total = cote + marge * 2;
  return (
    <svg className={className} viewBox={`${-marge} ${-marge} ${total} ${total}`} role="img" aria-label={titre} shapeRendering="crispEdges">
      <rect x={-marge} y={-marge} width={total} height={total} fill="#f5f2ec" />
      <path d={chemin} fill="#030305" />
    </svg>
  );
}
