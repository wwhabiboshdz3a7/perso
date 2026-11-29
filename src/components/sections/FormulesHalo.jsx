// Préréglage « halo » uniquement : les formules Lueur, Éclat, Aura et
// l'abonnement Orbite. Contenus et prix viennent de src/config/brand.js
// (document interne, NON VALIDÉ : à ne pas publier tel quel). Elle prend la
// place de la section Formules Éco / Premium, avec la même pose de scène.
import { ArrowRight, Check } from 'lucide-react';
import { marque } from '../../config/brand.js';
import Bouton from '../ui/Bouton.jsx';
import Chapitre from '../ui/Chapitre.jsx';
import Etiquette from '../ui/Etiquette.jsx';
import { Apparition, MotsReveles } from '../ui/Revelation.jsx';

function Offre({ offre, indice, total }) {
  // De Lueur à Aura, l'anneau de la carte brille de plus en plus fort.
  const eclat = total > 1 ? indice / (total - 1) : 1;
  return (
    <Apparition auDefilement delai={indice * 0.08} as="li" className="formule" style={{ '--eclat': eclat.toFixed(2) }} data-forte={indice === total - 1}>
      <span className="formule__anneau" aria-hidden="true" />
      <p className="meta text-gris">{offre.etiquette}</p>
      <h3 className="titre mt-5 text-[clamp(2rem,3vw,2.75rem)]">{offre.nom}</h3>
      <p className="formule__prix titre">
        {offre.prix}
        {offre.periode ? <span className="meta ml-2 text-gris">{offre.periode}</span> : null}
      </p>
      <p className="mt-4 text-[0.95rem] leading-relaxed text-encre/75">{offre.resume}</p>
      <ul className="formule__contenu">
        {offre.contenu.map((ligne) => (
          <li key={ligne}>
            <Check size={15} strokeWidth={2} aria-hidden="true" />
            {ligne}
          </li>
        ))}
      </ul>
    </Apparition>
  );
}

export default function FormulesHalo() {
  const formules = marque.formules;
  if (!formules) return null;
  const { abonnement } = formules;
  return (
    <Chapitre id="formules" className="page py-[18vh]">
      <div className="mx-auto max-w-[110rem]">
        <div className="grid lg:grid-cols-12">
          <div className="lg:col-span-7">
            <Etiquette id="formules" className="mb-6">
              Formules
            </Etiquette>
            <h2 className="titre-geant text-[clamp(2.4rem,6vw,6.5rem)]">
              <MotsReveles texte={formules.titre} auDefilement chante={['brillent']} />
            </h2>
            <Apparition auDefilement as="p" className="mt-8 max-w-lg text-lg leading-relaxed text-encre/75 text-pretty">
              Trois formules pour créer votre site, un abonnement pour qu’il reste à jour et qu’on continue à vous trouver.
            </Apparition>
          </div>
        </div>

        <ul className="mt-14 grid gap-5 md:grid-cols-3">
          {formules.offres.map((offre, indice) => (
            <Offre key={offre.cle} offre={offre} indice={indice} total={formules.offres.length} />
          ))}
        </ul>

        <Apparition auDefilement className="orbite mt-5">
          <span className="orbite__trace" aria-hidden="true" />
          <div className="lg:col-span-5">
            <p className="meta text-ambre">{abonnement.etiquette}</p>
            <h3 className="titre mt-4 text-[clamp(2rem,3.4vw,3.25rem)]">{abonnement.nom}</h3>
            <p className="formule__prix titre">
              {abonnement.prix}
              <span className="meta ml-2 text-gris">{abonnement.periode}</span>
            </p>
            <p className="mt-4 max-w-md text-[0.95rem] leading-relaxed text-encre/75">{abonnement.resume}</p>
          </div>
          <div className="lg:col-span-6 lg:col-start-7">
            <ul className="formule__contenu mt-0">
              {abonnement.contenu.map((ligne) => (
                <li key={ligne}>
                  <Check size={15} strokeWidth={2} aria-hidden="true" />
                  {ligne}
                </li>
              ))}
            </ul>
            <p className="meta mt-6 text-gris">{abonnement.conditions}</p>
          </div>
        </Apparition>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-x-10 gap-y-6">
          <p className="meta max-w-xl text-gris">{formules.conditions}</p>
          <Bouton href="#contact" icone={ArrowRight}>
            Choisir une formule avec nous
          </Bouton>
        </div>
      </div>
    </Chapitre>
  );
}
