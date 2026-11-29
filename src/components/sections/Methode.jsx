// F. Méthode — quatre étapes. Le bloc est épinglé : le trou noir reste à
// gauche (pose « methode »), l'anneau halo posé sur son anneau de photons
// avance d'une graduation par étape, et le texte de l'étape en cours se
// remplace à droite.
import { useEffect, useRef, useState } from 'react';
import { INTRO_METHODE, avanceeMethode } from '../../config/choregraphie.js';
import { useMedia } from '../../hooks/useMedia.js';
import { surImage } from '../../lib/boucle.js';
import { MOUVEMENT_REDUIT } from '../../lib/env.js';
import { allerVers, scene } from '../../state/scene.js';
import Chapitre from '../ui/Chapitre.jsx';
import Etiquette from '../ui/Etiquette.jsx';

const ETAPES = [
  {
    titre: 'Écoute et stratégie',
    texte: 'On commence par vous écouter : votre métier, vos clients, ce qui vous distingue du voisin. On en tire un plan clair : à qui parle le site, et ce qu’il doit déclencher.',
    livrable: 'Un plan du site et une proposition chiffrée',
  },
  {
    titre: 'Conception et création',
    texte: 'Le design d’abord, puis le code, écrit à la main. Vous suivez l’avancée sur une adresse de test, écran après écran, depuis votre téléphone.',
    livrable: 'Une maquette, puis une version de test à ouvrir chez vous',
  },
  {
    titre: 'Lancement et optimisation',
    texte: 'Mise en ligne, vitesse, référencement : tout est vérifié avant l’ouverture, puis mesuré une fois le site en ligne.',
    livrable: 'Le site en ligne, et ses mesures',
  },
  {
    titre: 'Suivi et évolution',
    texte: 'Le site vit avec vous. Nouveaux horaires, nouvelle offre, nouvelle page : vous nous écrivez, on s’en occupe.',
    livrable: 'Un interlocuteur direct : l’un de nous deux',
  },
];

const numero = (indice) => String(indice + 1).padStart(2, '0');

function Etape({ etape, indice, active = true }) {
  return (
    <li className="etape" data-active={active}>
      <p className="etape__numero" aria-hidden="true">
        {numero(indice)}
      </p>
      <p className="meta text-ambre">
        Étape {numero(indice)} <span className="text-gris">/ {numero(ETAPES.length - 1)}</span>
      </p>
      <h3 className="titre mt-4 text-[clamp(1.9rem,3.8vw,3.75rem)]">{etape.titre}</h3>
      <p className="mt-5 max-w-lg text-[1.05rem] leading-relaxed text-encre/75 text-pretty">{etape.texte}</p>
      <p className="etape__livrable">
        <span className="meta text-gris">Vous recevez</span>
        {etape.livrable}
      </p>
    </li>
  );
}

function Titre({ className = '' }) {
  // Interligne plus ouvert : la queue du « Q » ne touche pas l'accent du « é » de la ligne suivante.
  return (
    <h2 className={`titre-geant text-[clamp(2.2rem,4.6vw,4.75rem)] ${className}`} style={{ lineHeight: 1.06 }}>
      Quatre étapes, aucune <span className="chante texte-incandescent text-[1.1em] font-normal">surprise.</span>
    </h2>
  );
}

/** Mouvement réduit : les quatre étapes, simplement l'une sous l'autre. */
function MethodeStatique() {
  return (
    <Chapitre id="methode" className="page py-[18vh]">
      <div className="mx-auto grid w-full max-w-[110rem] lg:grid-cols-12">
        <div className="lg:col-span-6 lg:col-start-7">
          <Etiquette id="methode" className="mb-6">
            Méthode
          </Etiquette>
          <Titre />
          <ol className="mt-12 grid gap-14">
            {ETAPES.map((etape, indice) => (
              <Etape key={etape.titre} etape={etape} indice={indice} />
            ))}
          </ol>
        </div>
      </div>
    </Chapitre>
  );
}

function MethodeEpinglee() {
  const large = useMedia('(min-width: 64rem)');
  const [phase, setPhase] = useState(-1); // -1 : introduction, puis 0 à 3
  const jauges = useRef([]);

  useEffect(
    () =>
      surImage(() => {
        const e = scene.epingle.methode ?? 0;
        const avancee = avanceeMethode(e) * ETAPES.length;
        const courante = e < INTRO_METHODE ? -1 : Math.min(ETAPES.length - 1, Math.floor(avancee));
        setPhase((precedente) => (precedente === courante ? precedente : courante));
        // Le trait de chaque étape se remplit pendant qu'on la parcourt.
        jauges.current.forEach((jauge, indice) => {
          if (jauge) jauge.style.transform = `scaleX(${Math.min(1, Math.max(0, avancee - indice)).toFixed(3)})`;
        });
      }, 45),
    [],
  );

  // Sur grand écran, le titre reste affiché : la première étape est visible dès l'introduction.
  const active = phase < 0 && large ? 0 : phase;

  const allerA = (indice) => {
    const element = document.getElementById('methode');
    if (!element) return;
    const course = element.offsetHeight - window.innerHeight;
    const cible = INTRO_METHODE + ((indice + 0.5) / ETAPES.length) * (1 - INTRO_METHODE);
    allerVers(element.getBoundingClientRect().top + window.scrollY + course * cible);
  };

  return (
    <Chapitre id="methode" className="page h-[480svh]">
      <div className="sticky top-0 mx-auto grid h-[100svh] w-full max-w-[110rem] lg:grid-cols-12">
        <div className="methode lg:col-span-6 lg:col-start-7">
          <div className="methode__tete">
            <Etiquette id="methode">Méthode</Etiquette>
            {/* Sur grand écran, le titre reste affiché au-dessus des étapes. */}
            <Titre className="mt-5 hidden lg:block" />
          </div>

          <div className="methode__etapes">
            {/* En une colonne, le titre ouvre la séquence, puis laisse la place aux étapes. */}
            <div className="etape lg:hidden" data-active={phase < 0}>
              <Titre />
              <p className="mt-5 max-w-md leading-relaxed text-encre/70">Faites défiler : la perle parcourt l’anneau, une étape par quart de tour.</p>
            </div>
            <ol>
              {ETAPES.map((etape, indice) => (
                <Etape key={etape.titre} etape={etape} indice={indice} active={active === indice} />
              ))}
            </ol>
          </div>

          <nav className="methode__index" aria-label="Étapes de la méthode">
            {ETAPES.map((etape, indice) => (
              <button key={etape.titre} type="button" className="methode__repere" aria-current={active === indice ? 'step' : undefined} onClick={() => allerA(indice)}>
                <span className="methode__jauge" aria-hidden="true">
                  <span ref={(element) => (jauges.current[indice] = element)} />
                </span>
                <span className="meta">
                  {numero(indice)}
                  <span className="methode__nom"> {etape.titre}</span>
                </span>
              </button>
            ))}
          </nav>
        </div>
      </div>
    </Chapitre>
  );
}

export default function Methode() {
  return MOUVEMENT_REDUIT ? <MethodeStatique /> : <MethodeEpinglee />;
}
