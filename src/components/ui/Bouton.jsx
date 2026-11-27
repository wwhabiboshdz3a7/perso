import { useRef } from 'react';
import { useMagnetique } from '../../hooks/useMagnetique.js';

/**
 * Bouton magnétique à effet gluant.
 *
 *   <Bouton href="#showroom" icone={ArrowDown}>Explorer le Showroom</Bouton>
 *   <Bouton variante="verre" onClick={…}>Tester une démo</Bouton>
 *
 * `variante` : 'plein' (dégradé incandescent) ou 'verre' (verre sombre).
 * `taille`   : 'normal' ou 'petit'.
 * Rendu en <a> si `href` est fourni, sinon en <button>.
 */
export default function Bouton({ href, variante = 'plein', taille = 'normal', icone: Icone, temoin = false, className = '', children, ...autres }) {
  const element = useRef(null);
  const goutte = useRef(null);
  useMagnetique(element, { goutte });
  const Balise = href ? 'a' : 'button';

  return (
    <Balise
      ref={element}
      href={href}
      type={href ? undefined : 'button'}
      className={`bouton bouton--${variante} bouton--${taille} ${className}`}
      {...autres}
    >
      {/* Calque gluant : le fond du bouton et la goutte du curseur fusionnent. */}
      <span className="bouton__gluant" style={{ filter: 'url(#gluant)' }} aria-hidden="true">
        <span className="bouton__fond" />
        <span ref={goutte} className="bouton__goutte" />
      </span>
      <span className="bouton__contenu">
        {temoin ? <span className="bouton__temoin" aria-hidden="true" /> : null}
        <span>{children}</span>
        {Icone ? <Icone className="bouton__icone" aria-hidden="true" strokeWidth={1.75} /> : null}
      </span>
    </Balise>
  );
}
