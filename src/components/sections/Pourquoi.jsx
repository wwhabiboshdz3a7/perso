// E. « Pourquoi 10 000 € ? » — ce qui sépare un site sur gabarit d'une
// architecture sur mesure. Comparaison qualitative : aucun chiffre inventé, la
// seule mesure affichée (images par seconde) est lue en direct sur l'écran du
// visiteur. Pendant ce chapitre, les particules quittent leur nuage et
// s'alignent en treillis, à droite (pose « pourquoi ») : le texte tient à gauche.
import { useEffect, useRef } from 'react';
import { ArrowRight, ArrowUpRight, Minus, Plus } from 'lucide-react';
import { marque } from '../../config/brand.js';
import { demoParId } from '../../data/demos.js';
import { surImage } from '../../lib/boucle.js';
import { webglDisponible } from '../../lib/env.js';
import { ouvrirDemo } from '../../state/bacASable.js';
import { scene } from '../../state/scene.js';
import Bouton from '../ui/Bouton.jsx';
import Chapitre from '../ui/Chapitre.jsx';
import Comparateur from '../ui/Comparateur.jsx';
import Etiquette from '../ui/Etiquette.jsx';
import { Apparition, MotsReveles } from '../ui/Revelation.jsx';

// La démo qui sert d'exemple « sur mesure » dans le comparateur, et les textes
// de sa maquette (repris de la démo elle-même).
const EXEMPLE = demoParId('aurele');
const MAQUETTE = {
  menu: ['Collection', 'Atelier'],
  action: 'Configurer la vôtre',
  titre: 'Cinquante',
  chante: 'à la fois.',
  detail: 'Vue éclatée en 3D · calibre en marche · film au défilement',
};

const CRITERES = [
  {
    cle: 'design',
    titre: 'Design directionnel',
    gabarit: 'Une mise en page prévue pour tout le monde. On y range votre logo et vos photos.',
    mesure: 'Chaque écran est dessiné pour ce que vous vendez : ce que l’on voit d’abord, ce que l’on retient, où l’on clique.',
  },
  {
    cle: '3d',
    titre: '3D temps réel, réglée pour 60 images par seconde',
    gabarit: 'Des effets tout faits, les mêmes que sur le site d’à côté.',
    mesure: 'Une scène écrite pour vous, puis allégée jusqu’à rester fluide. Celle qui tourne derrière ce texte en est une.',
    cadence: true,
  },
  {
    cle: 'seo',
    titre: 'Référencement technique',
    gabarit: 'Un code générique, alourdi par des fonctions dont vous ne vous servez pas.',
    mesure: 'Un code écrit pour vos pages : léger, structuré, lisible par Google comme par les assistants. Quand quelqu’un cherche votre métier dans votre ville, il doit tomber sur vous.',
  },
  {
    cle: 'conversion',
    titre: 'Taux de conversion',
    gabarit: 'Un formulaire de contact, tout en bas de la page.',
    mesure: 'Un parcours pensé pour votre client : réserver, demander un devis, appeler. En trois gestes, pas en dix.',
  },
];

/** Cadence réelle de la scène 3D, lue sur l'écran du visiteur. */
function Cadence() {
  const valeur = useRef(null);
  const ligne = useRef(null);
  useEffect(
    () =>
      surImage(() => {
        if (!ligne.current) return;
        ligne.current.hidden = !scene.ips;
        if (scene.ips && valeur.current) valeur.current.textContent = String(scene.ips);
      }, 50),
    [],
  );
  if (!webglDisponible()) return null;
  return (
    <p ref={ligne} hidden className="meta mt-4 text-gris">
      <span className="mr-2 inline-block h-1.5 w-1.5 rounded-full bg-ambre align-middle shadow-[0_0_8px_var(--ambre)]" aria-hidden="true" />
      Mesuré à l’instant sur votre écran
      <b className="mt-1 block font-medium text-encre">
        <span ref={valeur}>--</span> images / s
      </b>
    </p>
  );
}

export default function Pourquoi() {
  const section = marque.pourquoi;
  return (
    <Chapitre id="pourquoi" className="page pb-[16vh]">
      <div className="mx-auto max-w-[110rem]">
        <div className="grid min-h-[100svh] content-end pb-[9vh] pt-[14vh] lg:grid-cols-12 lg:content-center lg:pb-[14vh]">
          <div className="lg:col-span-6">
            <Etiquette id="pourquoi" className="mb-6">
              La différence
            </Etiquette>
            <h2 className="titre-geant text-[clamp(2.6rem,7vw,7.5rem)]">
              <MotsReveles texte={section.titre} auDefilement chante={section.chante} />
            </h2>
            <Apparition auDefilement as="p" className="mt-8 max-w-lg text-lg leading-relaxed text-encre/75 text-pretty">
              {section.texte}
            </Apparition>
            <Apparition auDefilement delai={0.1} as="p" className="chante mt-8 max-w-md text-[clamp(1.5rem,2.4vw,2.25rem)] leading-tight text-encre">
              Un gabarit se remplit. Une architecture se <span className="texte-incandescent">conçoit.</span>
            </Apparition>
          </div>
        </div>

        <div className="grid lg:grid-cols-12">
          <Apparition auDefilement className="lg:col-span-8">
            <p className="meta mb-4 flex items-center justify-between gap-4 text-gris">
              <span className="text-encre">Même enseigne, deux sites</span>
              <span className="hidden sm:inline">Faites glisser la séparation</span>
            </p>
            <Comparateur demo={EXEMPLE} exemple={MAQUETTE} />
            <button type="button" className="bouton-ligne mt-6" onClick={() => ouvrirDemo(EXEMPLE.id)}>
              Tester {EXEMPLE.nom} pour de vrai
              <ArrowUpRight size={16} aria-hidden="true" />
            </button>
          </Apparition>
        </div>

        <div className="mt-[18vh] grid lg:grid-cols-12">
          <div className="lg:col-span-6">
            <h3 className="titre max-w-[16ch] text-[clamp(1.9rem,4vw,3.75rem)]">
              Quatre écarts, <span className="chante texte-incandescent text-[1.1em]">sans détour.</span>
            </h3>
            <ol className="mt-10">
              {CRITERES.map((critere, indice) => (
                <li key={critere.cle} className="critere">
                  <Apparition auDefilement>
                    <p className="meta text-ambre">{String(indice + 1).padStart(2, '0')}</p>
                    <h4 className="titre mt-3 text-[clamp(1.35rem,2.2vw,2rem)]">{critere.titre}</h4>
                    <dl className="critere__paire">
                      <div className="critere__cote critere__cote--gabarit">
                        <dt className="meta">
                          <Minus size={12} aria-hidden="true" />
                          Sur gabarit
                        </dt>
                        <dd>{critere.gabarit}</dd>
                      </div>
                      <div className="critere__cote critere__cote--mesure">
                        <dt className="meta">
                          <Plus size={12} aria-hidden="true" />
                          Sur mesure
                        </dt>
                        <dd>
                          {critere.mesure}
                          {critere.cadence ? <Cadence /> : null}
                        </dd>
                      </div>
                    </dl>
                  </Apparition>
                </li>
              ))}
            </ol>
          </div>
        </div>

        <Apparition auDefilement className="mt-[14vh] grid lg:grid-cols-12">
          {/* Six colonnes : le texte reste à gauche du treillis de particules. */}
          <div className="lg:col-span-6">
            <p className="titre max-w-[17ch] text-[clamp(1.7rem,3.4vw,3.25rem)] text-pretty">
              Le gabarit vous range dans une case. Le <span className="whitespace-nowrap">sur-mesure</span>{' '}
              <span className="chante texte-incandescent text-[1.1em]">part de vous.</span>
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-x-4 gap-y-3">
              <Bouton href="#contact" icone={ArrowRight}>
                Parler de votre projet
              </Bouton>
              <Bouton href="#showroom" variante="verre">
                Revoir les démos
              </Bouton>
            </div>
          </div>
        </Apparition>
      </div>
    </Chapitre>
  );
}
