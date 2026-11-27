import { marque } from '../../config/brand.js';

/**
 * Logo de la marque : le nom en Syne, dont une lettre est remplacée par
 * l'anneau lumineux (le « o » qui brille).
 */
export default function Logo({ className = '' }) {
  const { texte, anneau, casse } = marque.logo;
  const lettres = [...texte];
  return (
    <span className={`logo logo--${casse} ${className}`} role="img" aria-label={marque.nom}>
      {lettres.map((lettre, indice) =>
        indice === anneau ? (
          <span key={indice} className="logo__anneau" aria-hidden="true" />
        ) : (
          <span key={indice} aria-hidden="true">
            {lettre}
          </span>
        ),
      )}
    </span>
  );
}
