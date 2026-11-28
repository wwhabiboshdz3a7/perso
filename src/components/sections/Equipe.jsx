// G. Équipe — l'étoile double. Deux étoiles (une par associé) tournent l'une
// autour de l'autre, reliées par un trait de constellation, puis fusionnent :
// la supernova renaît de leur rencontre (pose « equipe »). Le bloc est épinglé,
// le texte suit les trois temps de la scène.
import { useEffect, useRef } from 'react';
import { motion, useTransform } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { marque } from '../../config/brand.js';
import { TEMPS_EQUIPE } from '../../config/choregraphie.js';
import { useEpingleChapitre } from '../../hooks/useChapitre.js';
import { surImage } from '../../lib/boucle.js';
import { MOUVEMENT_REDUIT } from '../../lib/env.js';
import { scene } from '../../state/scene.js';
import Chapitre from '../ui/Chapitre.jsx';
import Etiquette from '../ui/Etiquette.jsx';
import { MotsReveles } from '../ui/Revelation.jsx';

/** Médaillon d'un associé : sa photo si elle est renseignée dans brand.js, sinon son initiale. */
function Medaillon({ personne, className = '' }) {
  return (
    <span className={`medaillon ${className}`} aria-hidden="true">
      {personne.photo ? <img src={personne.photo} alt="" loading="lazy" decoding="async" /> : <span>{personne.initiales}</span>}
    </span>
  );
}

/** Les prénoms suivent les deux étoiles à l'écran (positions publiées par la scène 3D). */
function Etiquettes() {
  const elements = useRef([]);
  const textes = useRef([]);
  useEffect(
    () =>
      surImage(() => {
        scene.ecran.etoiles.forEach((etoile, indice) => {
          const element = elements.current[indice];
          const texte = textes.current[indice];
          if (!element || !texte) return;
          element.style.opacity = etoile.visible ? '1' : '0';
          element.style.transform = `translate3d(${etoile.x.toFixed(1)}px, ${etoile.y.toFixed(1)}px, 0)`;
          // Si l'étiquette dépasse du bord droit, elle passe à gauche de l'étoile.
          const depasse = etoile.x + 44 + texte.offsetWidth > scene.largeur - 12;
          element.dataset.cote = depasse && etoile.x > scene.largeur * 0.5 ? 'gauche' : 'droite';
        });
      }, 45),
    [],
  );
  return (
    <div className="pointer-events-none fixed inset-0 z-10" aria-hidden="true">
      {marque.equipe.slice(0, 2).map((personne, indice) => (
        <div key={personne.prenom} ref={(element) => (elements.current[indice] = element)} className="etiquette-etoile absolute left-0 top-0 opacity-0 transition-opacity duration-500">
          <div ref={(element) => (textes.current[indice] = element)} className="etiquette-etoile__texte">
            <Medaillon personne={personne} className="hidden sm:flex" />
            <div>
              <p className="titre text-xl sm:text-2xl">{personne.prenom}</p>
              <p className="meta mt-1 text-ambre">{personne.ville}</p>
              <p className="etiquette-etoile__role meta mt-1 hidden text-gris sm:block">{personne.role}</p>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Fiche d'un associé. Quand la scène 3D tourne, les étiquettes des étoiles
 * suffisent : les fiches ne sont alors lues que par les lecteurs d'écran.
 * Elles s'affichent en mouvement réduit et sans WebGL.
 */
function Fiche({ personne }) {
  return (
    <li className="flex items-center gap-4">
      <Medaillon personne={personne} className="medaillon--grand" />
      <div>
        <p className="titre text-2xl">{personne.prenom}</p>
        <p className="meta mt-1.5 text-gris">
          <span className="text-ambre">{personne.ville}</span> · {personne.role}
        </p>
      </div>
    </li>
  );
}

export default function Equipe() {
  const [premier, second] = marque.equipe;
  const e = useEpingleChapitre('equipe');
  const [debutFusion, finFusion] = TEMPS_EQUIPE.fusion;
  const [debutRenaissance, finRenaissance] = TEMPS_EQUIPE.renaissance;

  // Trois temps : la rencontre, la fusion, la renaissance.
  const orbite = useTransform(e, [0, debutFusion - 0.06, debutFusion + 0.04], [1, 1, 0]);
  const fusion = useTransform(e, [debutFusion, debutFusion + 0.08, finFusion - 0.06, finFusion + 0.02], [0, 1, 1, 0]);
  const tete = useTransform(e, [0, debutRenaissance, finRenaissance - 0.04], [1, 1, 0]);
  const final = useTransform(e, [debutRenaissance + 0.04, finRenaissance + 0.04], [0, 1]);
  const montee = useTransform(e, [debutRenaissance + 0.04, finRenaissance + 0.04], [36, 0]);
  const cliquable = useTransform(final, (valeur) => (valeur > 0.5 ? 'auto' : 'none'));
  const fige = MOUVEMENT_REDUIT;

  return (
    <Chapitre id="equipe" className={fige ? 'page py-[18vh]' : 'page h-[420svh]'}>
      {fige ? null : <Etiquettes />}
      <div className={fige ? 'mx-auto max-w-[110rem]' : 'sticky top-0 mx-auto flex h-[100svh] max-w-[110rem] flex-col justify-between pb-[7vh] pt-[calc(var(--entete)+5vh)]'}>
        <motion.div style={fige ? undefined : { opacity: tete }}>
          <Etiquette id="equipe" className="mb-6">
            Équipe
          </Etiquette>
          <h2 className="titre max-w-[17ch] text-[clamp(1.9rem,4.4vw,4.5rem)]">
            <MotsReveles texte="Deux ingénieurs, amis depuis l’enfance." auDefilement chante={['l’enfance.']} />
          </h2>
        </motion.div>

        <div className={fige ? 'mt-12' : 'relative min-h-[11rem]'}>
          <motion.div className={fige ? '' : 'absolute inset-x-0 bottom-0'} style={fige ? undefined : { opacity: orbite }}>
            <ul className="equipe__fiches">
              {marque.equipe.map((personne) => (
                <Fiche key={personne.prenom} personne={personne} />
              ))}
            </ul>
            <p className="mt-7 max-w-md text-lg leading-relaxed text-encre/75 text-pretty">
              {premier.prenom} est à {premier.ville}, {second.prenom} à {second.ville}. Ils se connaissent depuis l’enfance.
            </p>
          </motion.div>

          <motion.p
            className={fige ? 'mt-6 max-w-xl text-lg leading-relaxed text-encre/75' : 'titre absolute inset-x-0 bottom-0 max-w-[22ch] text-[clamp(1.5rem,2.8vw,2.75rem)] text-pretty'}
            style={fige ? undefined : { opacity: fusion }}
          >
            Petits déjà, ils rêvaient grand. Aujourd’hui, ils conçoivent et codent vos sites à deux.
          </motion.p>

          <motion.div className={fige ? 'mt-12' : 'absolute inset-x-0 bottom-0 flex flex-col items-center text-center'} style={fige ? undefined : { opacity: final, y: montee, pointerEvents: cliquable }}>
            <p className="chante texte-incandescent text-[clamp(3rem,7.6vw,7.75rem)] leading-[0.95]">Ils rêvaient grand.</p>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-encre/75 text-pretty">De leur rencontre est née l’agence {marque.nomCourant}.</p>
            <a href="#contact" className="bouton-ligne mt-6">
              Leur écrire
              <ArrowRight size={16} aria-hidden="true" />
            </a>
          </motion.div>
        </div>
      </div>
    </Chapitre>
  );
}
