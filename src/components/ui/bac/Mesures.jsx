// Panneau de mesures du bac à sable. Tout ce qui est affiché ici est soit
// mesuré à l'instant dans le navigateur du visiteur, soit tiré de demos.js.
// Un score Lighthouse absent n'est jamais remplacé par un chiffre inventé :
// la jauge montre un objectif, libellé « objectif ».
import { ArrowUpRight } from 'lucide-react';
import { FORMULES, OBJECTIF_LIGHTHOUSE, RUBRIQUES_LIGHTHOUSE, demoParId } from '../../../data/demos.js';
import { ouvrirDemo } from '../../../state/bacASable.js';
import Jauge from './Jauge.jsx';

const secondes = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const jour = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });

export const formaterDuree = (ms) => (ms < 1000 ? `${Math.round(ms)} ms` : `${secondes.format(ms / 1000)} s`);

function formaterDate(texte) {
  const date = new Date(texte);
  return Number.isNaN(date.getTime()) ? texte : jour.format(date);
}

export default function Mesures({ demo, etat, mesure, chrono = null, verifiable = true }) {
  const scores = demo.lighthouse && demo.lighthouse.date ? demo.lighthouse : null;
  const jumelle = demo.jumelle ? demoParId(demo.jumelle) : null;

  return (
    <div className="mesures">
      <section className="mesures__bloc">
        <h3 className="meta text-gris">Temps de chargement</h3>
        {etat === 'pret' && mesure ? (
          <>
            <p className="mesures__nombre titre">{formaterDuree(mesure.total)}</p>
            {verifiable ? (
              <p className="mesures__note">Chargement complet de la démo, mesuré à l’instant dans votre navigateur.</p>
            ) : (
              <p className="mesures__note">
                Temps d’affichage de la page, mesuré à l’instant dans votre navigateur. La démo est hébergée sur un autre domaine : votre navigateur ne nous dit pas si elle a répondu sans erreur.
              </p>
            )}
            <p className="mesures__note text-gris">Ce temps dépend de votre connexion et de ce que votre navigateur a déjà en mémoire.</p>
          </>
        ) : etat === 'chargement' || etat === 'lente' ? (
          <>
            <p className="mesures__nombre titre text-encre/50">
              {chrono} s
            </p>
            <p className="mesures__note">Mesure en cours…</p>
          </>
        ) : (
          <>
            <p className="mesures__nombre titre text-encre/40">—</p>
            <p className="mesures__note">Aucune mesure : la démo n’a pas répondu.</p>
          </>
        )}
      </section>

      <section className="mesures__bloc">
        <h3 className="meta text-gris">Lighthouse</h3>
        <div className="mesures__jauges">
          {RUBRIQUES_LIGHTHOUSE.map((rubrique) => (
            <Jauge key={rubrique.cle} libelle={rubrique.nom} score={scores ? scores[rubrique.cle] : null} objectif={OBJECTIF_LIGHTHOUSE} />
          ))}
        </div>
        {scores ? (
          <p className="mesures__note">Scores mesurés le {formaterDate(scores.date)}.</p>
        ) : (
          <p className="mesures__note">
            <span className="mesures__objectif meta">Objectif</span>
            Cette démo n’a pas encore été mesurée. Nous visons {OBJECTIF_LIGHTHOUSE} et plus, le seuil des notes que Lighthouse classe comme bonnes.
          </p>
        )}
      </section>

      <section className="mesures__bloc">
        <h3 className="meta text-gris">Pile technique</h3>
        <ul className="mesures__pile">
          {demo.pile.map((brique) => (
            <li key={brique}>{brique}</li>
          ))}
        </ul>
      </section>

      {demo.aTester ? (
        <section className="mesures__bloc">
          <h3 className="meta text-gris">À essayer dans cette démo</h3>
          <p className="mt-2 text-sm leading-relaxed text-encre/80">{demo.aTester}.</p>
        </section>
      ) : null}

      {jumelle ? (
        <section className="mesures__bloc">
          <h3 className="meta text-gris">Même métier, formule {FORMULES[jumelle.formule].nom}</h3>
          {/* La jumelle remplace la démo ouverte, sans nouvelle entrée d'historique. */}
          <button type="button" className="mesures__jumelle group" onClick={() => ouvrirDemo(jumelle.id)}>
            <img src={jumelle.apercu} alt="" width="72" height="45" loading="lazy" decoding="async" />
            <span className="min-w-0">
              <span className="titre block truncate text-base">{jumelle.nom}</span>
              <span className="block truncate text-xs text-encre/60">{jumelle.metier}</span>
            </span>
            <ArrowUpRight size={16} aria-hidden="true" className="ml-auto shrink-0 text-gris transition-colors group-hover:text-ambre" />
          </button>
        </section>
      ) : null}
    </div>
  );
}
