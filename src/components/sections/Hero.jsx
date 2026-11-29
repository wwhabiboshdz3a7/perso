// A. Héros : le titre, la valeur d'un site sur mesure en une phrase, et deux
// portes d'entrée (le showroom, ou directement une démo dans le bac à sable).
import { ArrowDown, ArrowUpRight } from 'lucide-react';
import { marque } from '../../config/brand.js';
import { DEMOS, DEMO_VEDETTE } from '../../data/demos.js';
import { useAllumee } from '../../hooks/useChapitre.js';
import { ouvrirDemo } from '../../state/bacASable.js';
import Bouton from '../ui/Bouton.jsx';
import Chapitre from '../ui/Chapitre.jsx';
import { Apparition, MotsReveles } from '../ui/Revelation.jsx';

// Le pied du héros ne montre plus de mesure technique (images par seconde,
// particules) : sur une machine modeste, le chiffre aurait desservi le site.
// Il reste ce qui intéresse le visiteur : le nombre de démos à essayer.
function Mesures() {
  return (
    <span>
      Démos à tester <b className="font-medium text-encre">{DEMOS.length}</b>
    </span>
  );
}

export default function Hero() {
  const allumee = useAllumee();
  return (
    <Chapitre id="hero" className="page flex min-h-[100svh] flex-col justify-end pb-6 pt-[calc(var(--entete)+2rem)] sm:pb-8">
      <Apparition visible={allumee} delai={0.5} as="p" className="hero__etiquette meta mb-5 flex items-center gap-3 text-gris sm:mb-6">
        <span className="inline-block h-2 w-2 rounded-full border border-anneau shadow-[0_0_10px_var(--anneau)]" aria-hidden="true" />
        {marque.hero.etiquette} · {marque.contact.villes.join(' — ')}
      </Apparition>

      {/* Trois lignes sur grand écran ; retour à la ligne naturel sur mobile. */}
      <h1 className="titre-geant hero__titre">
        {marque.hero.lignes.map((ligne, indice) => (
          <span key={ligne} className="lg:block">
            <MotsReveles texte={ligne} visible={allumee} delai={0.55 + indice * 0.12} chante={marque.hero.chante} />{' '}
          </span>
        ))}
      </h1>

      <div className="mt-7 grid items-end gap-x-10 gap-y-7 sm:mt-9 lg:grid-cols-12">
        <Apparition visible={allumee} delai={1.15} as="p" className="max-w-[34rem] text-[1.02rem] leading-relaxed text-encre/75 text-pretty lg:col-span-6">
          {marque.hero.texte}
        </Apparition>
        <Apparition visible={allumee} delai={1.3} className="flex flex-wrap items-center gap-x-4 gap-y-3 lg:col-span-6 lg:justify-end">
          <Bouton href="#showroom" icone={ArrowDown}>
            Explorer le Showroom
          </Bouton>
          <Bouton variante="verre" temoin icone={ArrowUpRight} onClick={() => ouvrirDemo(DEMO_VEDETTE.id)}>
            Tester une démo en live
          </Bouton>
        </Apparition>
      </div>

      <Apparition visible={allumee} delai={1.5} className="hero__pied meta mt-7 flex items-center justify-between gap-6 border-t border-white/10 pt-4 text-gris sm:mt-9">
        <span className="flex items-center gap-3">
          <span className="defiler" aria-hidden="true" />
          Défiler
        </span>
        <span className="flex items-center gap-x-8">
          <Mesures />
        </span>
      </Apparition>
    </Chapitre>
  );
}
