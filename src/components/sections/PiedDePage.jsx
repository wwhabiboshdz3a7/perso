import { lienCourriel, marque } from '../../config/brand.js';
import Logo from '../ui/Logo.jsx';

/** Pied de page : domaine, e-mail, mentions légales (à compléter dans brand.js). */
export default function PiedDePage() {
  const annee = new Date().getFullYear();
  return (
    <footer className="page relative z-10 border-t border-white/10 bg-fond/70 py-10 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[110rem] flex-wrap items-center justify-between gap-x-10 gap-y-6">
        <Logo className="text-2xl" />
        <ul className="meta flex flex-wrap items-center gap-x-8 gap-y-3 text-gris">
          {marque.domaine ? (
            <li>
              <a href={marque.url} className="transition-colors hover:text-encre">
                {marque.domaine}
              </a>
            </li>
          ) : null}
          <li>
            <a href={lienCourriel()} className="transition-colors hover:text-encre">
              {marque.contact.email}
            </a>
          </li>
          <li>{marque.contact.villes.join(' · ')}</li>
          <li>
            <a href="#mentions" className="transition-colors hover:text-encre">
              Mentions légales
            </a>
          </li>
        </ul>
      </div>
      <div id="mentions" className="mx-auto mt-8 max-w-[110rem] border-t border-white/5 pt-6 text-xs leading-relaxed text-gris">
        <p>
          © {annee} {marque.nom}. Mentions légales à compléter avant la mise en ligne (raison sociale, SIRET, responsable de la
          publication, hébergeur). Les entreprises présentées dans les démos sont fictives.
        </p>
      </div>
    </footer>
  );
}
