// D. Formules — deux formules aussi désirables l'une que l'autre : Éco (en
// ligne en 24 h, garanti) et Premium (le métier raconté comme une marque).
// Contenus dans src/config/brand.js ; prix et délai ne s'affichent que s'ils y
// sont renseignés. Chaque formule mène à ses démos (filtre du showroom) et au
// formulaire de contact, prérempli avec la formule.
// La scène : le disque vu de face, entre les deux cartes, et deux orbites, une
// serrée et rapide, une ample et lente (pose « formules »).
import { ArrowRight, ArrowUpRight, Check, Clock } from 'lucide-react';
import { marque } from '../../config/brand.js';
import { compter } from '../../data/demos.js';
import { souhaiterFormule } from '../../state/bacASable.js';
import { montrerDemos } from '../../state/filtreShowroom.js';
import Bouton from '../ui/Bouton.jsx';
import Chapitre from '../ui/Chapitre.jsx';
import Etiquette from '../ui/Etiquette.jsx';
import { Apparition, MotsReveles } from '../ui/Revelation.jsx';

const INDECIS = 'Je ne sais pas encore';

function Offre({ offre, indice }) {
  const nombre = compter(offre.cle);
  return (
    <Apparition auDefilement delai={indice * 0.1} as="li" className={`offre ${indice ? 'lg:col-span-5 lg:col-start-8' : 'lg:col-span-5'}`} data-offre={offre.cle}>
      {/* Son orbite : serrée et rapide pour l'Éco, ample et lente pour le Premium. */}
      <span className="offre__orbite" aria-hidden="true">
        <span />
      </span>
      <p className="meta text-gris">
        <span className="text-ambre">Formule {String(indice + 1).padStart(2, '0')}</span> · {offre.etiquette}
      </p>
      <h3 className="titre offre__nom">{offre.nom}</h3>
      <p className="chante offre__accroche">{offre.accroche}</p>
      {offre.prix || offre.delai ? (
        <p className="offre__repere">
          {offre.prix ? <span className="titre offre__prix">{offre.prix}</span> : null}
          {offre.delai ? (
            <span className="offre__delai meta">
              <Clock size={14} strokeWidth={1.75} aria-hidden="true" />
              {offre.delai}
            </span>
          ) : null}
        </p>
      ) : null}
      <p className="mt-5 text-[1rem] leading-relaxed text-encre/80 text-pretty">{offre.resume}</p>
      <ul className="formule__contenu">
        {offre.contenu.map((ligne) => (
          <li key={ligne}>
            <Check size={15} strokeWidth={2} aria-hidden="true" />
            {ligne}
          </li>
        ))}
      </ul>
      <div className="offre__actions">
        <Bouton href="#contact" icone={ArrowRight} onClick={() => souhaiterFormule(offre.nom)}>
          Choisir la formule {offre.nom}
        </Bouton>
        <button type="button" className="bouton-ligne" onClick={() => montrerDemos(offre.cle)}>
          Voir les {nombre} démos {offre.nom}
          <ArrowUpRight size={16} aria-hidden="true" />
        </button>
      </div>
    </Apparition>
  );
}

export default function Formules() {
  const section = marque.formules;
  if (!section) return null;
  return (
    <Chapitre id="formules" className="page py-[16vh]">
      <div className="mx-auto max-w-[110rem]">
        <div className="grid lg:grid-cols-12">
          <div className="lg:col-span-6">
            <Etiquette id="formules" className="mb-6">
              Formules
            </Etiquette>
            <h2 className="titre-geant max-w-[12ch] text-[clamp(2.5rem,6vw,6.25rem)]">
              <MotsReveles texte={section.titre} auDefilement chante={section.chante} />
            </h2>
            <Apparition auDefilement as="p" className="mt-8 max-w-lg text-lg leading-relaxed text-encre/75 text-pretty">
              {section.texte}
            </Apparition>
          </div>
        </div>

        <ul className="offres mt-[12vh] grid gap-6 lg:grid-cols-12">
          {section.offres.map((offre, indice) => (
            <Offre key={offre.cle} offre={offre} indice={indice} />
          ))}
        </ul>

        <Apparition auDefilement as="p" className="mt-12 max-w-2xl text-[1.02rem] leading-relaxed text-encre/70 text-pretty">
          Vous hésitez entre les deux ? Dites-nous ce que vous vendez, et à qui : on regarde votre métier avec vous.{' '}
          <a href="#contact" className="whitespace-nowrap text-encre underline decoration-ambre/60 underline-offset-4 hover:decoration-ambre" onClick={() => souhaiterFormule(INDECIS)}>
            Nous écrire
          </a>
        </Apparition>
      </div>
    </Chapitre>
  );
}
