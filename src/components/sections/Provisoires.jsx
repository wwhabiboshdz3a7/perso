// -----------------------------------------------------------------------------
// SECTIONS PROVISOIRES (étape 1)
//
// Elles servent à piloter et à vérifier la chorégraphie 3D de chaque chapitre.
// Chacune sera remplacée par sa version finale dans src/components/sections/.
// Ce qui doit être conservé : le composant <Chapitre id="…">, qui relie la
// section à sa pose 3D, et les hauteurs approximatives (elles règlent le rythme).
// -----------------------------------------------------------------------------
import { useEffect, useRef } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { lienCourriel, marque } from '../../config/brand.js';
import { numeroChapitre } from '../../config/navigation.js';
import { DEMOS, DEMOS_PHARES, compter } from '../../data/demos.js';
import { surImage } from '../../lib/boucle.js';
import { ouvrirDemo } from '../../state/bacASable.js';
import { scene } from '../../state/scene.js';
import Bouton from '../ui/Bouton.jsx';
import Chapitre from '../ui/Chapitre.jsx';
import { Apparition, MotsReveles } from '../ui/Revelation.jsx';

function Etiquette({ id, children }) {
  return (
    <p className="meta mb-6 flex items-center gap-3 text-gris">
      <span className="text-ambre">{numeroChapitre(id)}</span>
      <span className="h-px w-8 bg-white/20" aria-hidden="true" />
      {children}
    </p>
  );
}

// B. Manifeste — la caméra plonge à travers la coquille de particules.
const PHRASES = [
  { texte: 'Un site sur mesure ne ressemble qu’à vous.', chante: ['vous.'] },
  { texte: 'Nous le dessinons, puis nous le codons, ligne après ligne.', chante: ['codons,'] },
  { texte: 'Rien ne sort d’un gabarit. Vous pouvez le vérifier : tout se teste.', chante: ['teste.'] },
];

export function Manifeste() {
  return (
    <Chapitre id="manifeste" className="page">
      <div className="mx-auto grid max-w-[110rem] lg:grid-cols-12">
        <div className="lg:col-span-9 lg:col-start-4">
          <div className="pt-[22vh]">
            <Etiquette id="manifeste">Manifeste</Etiquette>
          </div>
          {PHRASES.map((phrase) => (
            <p key={phrase.texte} className="titre flex min-h-[78vh] items-center text-[clamp(2.1rem,5.6vw,6rem)]">
              <MotsReveles texte={phrase.texte} auDefilement chante={phrase.chante} />
            </p>
          ))}
        </div>
      </div>
    </Chapitre>
  );
}

// C. Showroom — la supernova se retire sur le côté.
export function Showroom() {
  return (
    <Chapitre id="showroom" className="page pb-[22vh] pt-[18vh]">
      <div className="mx-auto max-w-[110rem]">
        <Etiquette id="showroom">Showroom</Etiquette>
        <h2 className="titre-geant max-w-[14ch] text-[clamp(2.6rem,7vw,7.5rem)]">
          <MotsReveles texte="Testez avant de nous croire." auDefilement chante={['croire.']} />
        </h2>
        <Apparition auDefilement as="p" className="mt-8 max-w-xl text-lg leading-relaxed text-encre/70">
          {DEMOS.length} démos complètes, à ouvrir comme de vrais sites : {compter('premium')} en formule Premium, {compter('eco')} en formule Éco.
        </Apparition>

        <div className="mt-16 grid gap-5 md:grid-cols-2">
          {DEMOS_PHARES.map((demo, indice) => (
            <Apparition key={demo.id} auDefilement delai={(indice % 2) * 0.08}>
              <button
                type="button"
                onClick={() => ouvrirDemo(demo.id)}
                data-curseur="Tester"
                className="verre group relative block w-full overflow-hidden rounded-2xl text-left"
              >
                <img
                  src={demo.apercu.replace('.webp', '-grand.webp')}
                  alt={`Aperçu de la démo ${demo.nom}`}
                  loading="lazy"
                  decoding="async"
                  width="1280"
                  height="800"
                  className="aspect-[16/10] w-full object-cover opacity-80 transition duration-700 ease-sortie group-hover:scale-[1.03] group-hover:opacity-100"
                />
                <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 bg-gradient-to-t from-fond via-fond/70 to-transparent p-6 pt-20">
                  <span>
                    <span className="meta block text-ambre">{demo.metier}</span>
                    <span className="titre mt-2 block text-2xl sm:text-3xl">{demo.nom}</span>
                  </span>
                  <ArrowUpRight className="h-6 w-6 shrink-0 text-encre/70 transition duration-500 ease-sortie group-hover:-translate-y-1 group-hover:translate-x-1 group-hover:text-ambre" aria-hidden="true" />
                </span>
              </button>
            </Apparition>
          ))}
        </div>
      </div>
    </Chapitre>
  );
}

// E. Pourquoi 10 000 € — le chaos s'ordonne en treillis.
export function Pourquoi() {
  return (
    <Chapitre id="pourquoi" className="page flex min-h-[230vh] flex-col justify-center">
      <div className="mx-auto grid w-full max-w-[110rem] lg:grid-cols-12">
        <div className="lg:col-span-6">
          <Etiquette id="pourquoi">La différence</Etiquette>
          <h2 className="titre-geant text-[clamp(2.6rem,7vw,7.5rem)]">
            <MotsReveles texte="Pourquoi 10 000 € ?" auDefilement chante={['10', '000', '€']} />
          </h2>
          <Apparition auDefilement as="p" className="mt-8 max-w-lg text-lg leading-relaxed text-encre/70">
            Un gabarit se remplit. Une architecture sur mesure se conçoit : chaque écran, chaque animation, chaque ligne de
            code est placée pour votre marque, et pour elle seule.
          </Apparition>
        </div>
      </div>
    </Chapitre>
  );
}

// Préréglage « halo » : les formules remplacent la section précédente.
export function Formules() {
  const formules = marque.formules;
  if (!formules) return null;
  return (
    <Chapitre id="formules" pose="pourquoi" className="page flex min-h-[200vh] flex-col justify-center">
      <div className="mx-auto grid w-full max-w-[110rem] lg:grid-cols-12">
        <div className="lg:col-span-6">
          <Etiquette id="formules">Formules</Etiquette>
          <h2 className="titre-geant text-[clamp(2.4rem,6vw,6.5rem)]">
            <MotsReveles texte={formules.titre} auDefilement chante={['brillent']} />
          </h2>
          <ul className="mt-12 grid gap-px overflow-hidden rounded-2xl border border-white/10 bg-white/10">
            {[...formules.offres, formules.abonnement].map((offre) => (
              <li key={offre.cle} className="flex items-baseline justify-between gap-6 bg-fond/80 p-6 backdrop-blur-xl">
                <span>
                  <span className="titre block text-2xl">{offre.nom}</span>
                  <span className="mt-1 block text-sm text-encre/60">{offre.resume}</span>
                </span>
                <span className="titre shrink-0 text-2xl text-ambre">
                  {offre.prix}
                  {offre.periode ? <span className="meta ml-1 text-gris">{offre.periode}</span> : null}
                </span>
              </li>
            ))}
          </ul>
          <p className="meta mt-5 text-gris">{formules.conditions}</p>
        </div>
      </div>
    </Chapitre>
  );
}

// F. Méthode — l'anneau halo se resserre et sert de repère aux étapes.
const ETAPES = [
  { titre: 'Écoute et stratégie', texte: 'On commence par vous écouter : votre métier, vos clients, ce qui vous distingue.' },
  { titre: 'Conception et création', texte: 'Le design, puis le code. Vous voyez le site avancer, écran après écran.' },
  { titre: 'Lancement et optimisation', texte: 'Mise en ligne, vitesse, référencement : tout est vérifié avant l’ouverture.' },
  { titre: 'Suivi et évolution', texte: 'Le site vit avec vous. On le fait évoluer quand votre activité change.' },
];

export function Methode() {
  return (
    <Chapitre id="methode" className="page py-[20vh]">
      <div className="mx-auto grid w-full max-w-[110rem] lg:grid-cols-12">
        <div className="lg:col-span-6 lg:col-start-7">
          <Etiquette id="methode">Méthode</Etiquette>
          <h2 className="titre-geant text-[clamp(2.6rem,6.4vw,7rem)]">
            <MotsReveles texte="Quatre étapes, aucune surprise." auDefilement chante={['surprise.']} />
          </h2>
          <ol className="mt-[8vh]">
            {ETAPES.map((etape, indice) => (
              <li key={etape.titre} className="flex min-h-[46vh] flex-col justify-center border-t border-white/10">
                <Apparition auDefilement>
                  <span className="meta text-ambre">Étape {String(indice + 1).padStart(2, '0')}</span>
                  <h3 className="titre mt-4 text-[clamp(1.8rem,3.6vw,3.5rem)]">{etape.titre}</h3>
                  <p className="mt-4 max-w-md text-lg leading-relaxed text-encre/70">{etape.texte}</p>
                </Apparition>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </Chapitre>
  );
}

// G. Équipe — l'étoile double. Les prénoms suivent les deux étoiles à l'écran.
function Etiquettes() {
  const elements = useRef([]);
  useEffect(
    () =>
      surImage(() => {
        scene.ecran.etoiles.forEach((etoile, indice) => {
          const element = elements.current[indice];
          if (!element) return;
          element.style.opacity = etoile.visible ? '1' : '0';
          element.style.transform = `translate3d(${etoile.x.toFixed(1)}px, ${etoile.y.toFixed(1)}px, 0)`;
          // Près du bord droit, l'étiquette passe à gauche de l'étoile.
          element.dataset.cote = etoile.x > scene.largeur * 0.62 ? 'gauche' : 'droite';
        });
      }, 45),
    [],
  );
  return (
    <div className="pointer-events-none fixed inset-0 z-10" aria-hidden="true">
      {marque.equipe.slice(0, 2).map((personne, indice) => (
        <div key={personne.prenom} ref={(element) => (elements.current[indice] = element)} className="etiquette-etoile absolute left-0 top-0 opacity-0 transition-opacity duration-500">
          <div className="etiquette-etoile__texte">
            <p className="titre text-xl sm:text-2xl">{personne.prenom}</p>
            <p className="meta mt-1 text-ambre">{personne.ville}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

export function Equipe() {
  const [premier, second] = marque.equipe;
  return (
    <Chapitre id="equipe" className="page min-h-[340vh]">
      <Etiquettes />
      <div className="sticky top-0 flex h-[100svh] flex-col justify-between py-[14vh]">
        <div>
          <Etiquette id="equipe">Équipe</Etiquette>
          <h2 className="titre max-w-[18ch] text-[clamp(1.9rem,4.4vw,4.5rem)]">
            <MotsReveles texte="Deux ingénieurs, amis depuis l’enfance." auDefilement chante={['l’enfance.']} />
          </h2>
        </div>
        <div className="flex flex-wrap items-end justify-between gap-8">
          <p className="max-w-md text-lg leading-relaxed text-encre/70">
            {premier.prenom} à {premier.ville}, {second.prenom} à {second.ville}. Petits déjà, ils rêvaient grand.
          </p>
          <p className="chante text-[clamp(2rem,4.6vw,4.5rem)] leading-none text-ambre">Ils rêvaient grand.</p>
        </div>
      </div>
    </Chapitre>
  );
}

// H. Contact — tout se calme, l'anneau halo encadre l'appel à l'action.
export function Contact() {
  return (
    <Chapitre id="contact" className="page flex min-h-[125svh] flex-col items-center justify-center text-center">
      <Etiquette id="contact">Contact</Etiquette>
      <h2 className="titre-geant max-w-[12ch] text-[clamp(2.4rem,6vw,6.25rem)]">
        <MotsReveles texte="Parlons de votre projet." auDefilement chante={['projet.']} />
      </h2>
      <Apparition auDefilement className="mt-10 flex flex-col items-center gap-5">
        <Bouton href={lienCourriel({ objet: `Projet de site — ${marque.nom}` })} icone={ArrowUpRight}>
          Écrire à l’agence
        </Bouton>
        <a href={lienCourriel()} className="meta text-gris transition-colors hover:text-encre">
          {marque.contact.email}
        </a>
      </Apparition>
    </Chapitre>
  );
}
