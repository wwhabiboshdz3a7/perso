// A. Héros : le titre, la valeur d'un site sur mesure en une phrase, et deux
// portes d'entrée (le showroom, ou directement une démo dans le bac à sable).
import { useEffect, useRef } from 'react';
import { ArrowDown, ArrowUpRight } from 'lucide-react';
import { marque } from '../../config/brand.js';
import { DEMOS, DEMO_VEDETTE } from '../../data/demos.js';
import { useAllumee } from '../../hooks/useChapitre.js';
import { usePalier } from '../../hooks/usePalier.js';
import { surImage } from '../../lib/boucle.js';
import { webglDisponible } from '../../lib/env.js';
import { ouvrirDemo } from '../../state/bacASable.js';
import { scene } from '../../state/scene.js';
import Bouton from '../ui/Bouton.jsx';
import Chapitre from '../ui/Chapitre.jsx';
import { Apparition, MotsReveles } from '../ui/Revelation.jsx';

const TITRE = 'L’ingénierie digitale au service des marques d’exception';
const nombre = new Intl.NumberFormat('fr-FR');

/** Mesures réelles, lues en direct : particules affichées et images par seconde. */
function Mesures() {
  const reglages = usePalier();
  const ips = useRef(null);
  useEffect(
    () =>
      surImage(() => {
        if (ips.current && scene.ips) ips.current.textContent = String(scene.ips).padStart(2, '0');
      }, 50),
    [],
  );
  if (!webglDisponible()) return <span>{DEMOS.length} démos à tester</span>;
  return (
    <>
      <span className="hidden sm:inline">
        Particules <b className="font-medium text-encre">{nombre.format(reglages.particules)}</b>
      </span>
      <span className="hidden sm:inline">
        Images / s <b ref={ips} className="font-medium text-encre">--</b>
      </span>
      <span>
        Démos à tester <b className="font-medium text-encre">{DEMOS.length}</b>
      </span>
    </>
  );
}

export default function Hero() {
  const allumee = useAllumee();
  return (
    <Chapitre id="hero" className="page flex min-h-[100svh] flex-col justify-end pb-6 pt-[calc(var(--entete)+2rem)] sm:pb-8">
      <div className="grid items-end gap-x-10 gap-y-8 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <Apparition visible={allumee} delai={0.5} as="p" className="meta mb-5 flex items-center gap-3 text-gris sm:mb-7">
            <span className="inline-block h-2 w-2 rounded-full border border-anneau shadow-[0_0_10px_var(--anneau)]" aria-hidden="true" />
            Agence web · {marque.contact.villes.join(' — ')}
          </Apparition>
          <h1 className="titre-geant text-[clamp(2.5rem,7.5vw,8.5rem)]">
            <MotsReveles texte={TITRE} visible={allumee} delai={0.55} chante={['d’exception']} />
          </h1>
        </div>

        <div className="lg:col-span-4 lg:pb-2">
          <Apparition visible={allumee} delai={1.15} as="p" className="max-w-[31rem] text-[1.02rem] leading-relaxed text-encre/75 text-pretty">
            Un site sur mesure, c’est la première impression que vous laissez, bien avant le premier rendez-vous. Nous
            concevons et codons le vôtre pièce par pièce : design, 3D temps réel, vitesse, référencement. Ne nous croyez pas
            sur parole, testez.
          </Apparition>
          <Apparition visible={allumee} delai={1.3} className="mt-7 flex flex-wrap items-center gap-x-4 gap-y-3">
            <Bouton href="#showroom" icone={ArrowDown}>
              Explorer le Showroom
            </Bouton>
            <Bouton variante="verre" temoin icone={ArrowUpRight} onClick={() => ouvrirDemo(DEMO_VEDETTE.id)}>
              Tester une démo en live
            </Bouton>
          </Apparition>
        </div>
      </div>

      <Apparition visible={allumee} delai={1.5} className="meta mt-8 flex items-center justify-between gap-6 border-t border-white/10 pt-4 text-gris sm:mt-12">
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
