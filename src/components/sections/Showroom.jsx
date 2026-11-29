// C. Showroom — quatre démos phares en grille bento (cartes inclinées en 3D),
// puis toute la collection, filtrable par formule et par secteur, avec recherche.
// Sans filtre, la collection ne répète pas les quatre phares affichés juste au-dessus.
// Pendant ce chapitre, le trou noir se retire au-delà du bord droit (pose « showroom »).
import { useEffect, useId, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Search, X } from 'lucide-react';
import { DEMOS, DEMOS_PHARES, FORMULES, SECTEURS, compter } from '../../data/demos.js';
import { useMedia } from '../../hooks/useMedia.js';
import { useDemandeFiltre } from '../../state/filtreShowroom.js';
import Chapitre from '../ui/Chapitre.jsx';
import Etiquette from '../ui/Etiquette.jsx';
import { Apparition, MotsReveles } from '../ui/Revelation.jsx';
import CarteDemo from '../ui/showroom/CarteDemo.jsx';
import CartePhare from '../ui/showroom/CartePhare.jsx';

// Recherche insensible aux accents et à la casse.
const normaliser = (texte) =>
  texte
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[’'&]/g, ' ');

const INDEX = new Map(
  DEMOS.map((demo) => [demo.id, normaliser([demo.nom, demo.metier, demo.secteur, demo.accroche, demo.aTester, FORMULES[demo.formule].nom].join(' '))]),
);

const CHOIX_FORMULE = [
  { cle: 'toutes', nom: 'Toutes', nombre: DEMOS.length },
  { cle: 'premium', nom: FORMULES.premium.nom, nombre: compter('premium') },
  { cle: 'eco', nom: FORMULES.eco.nom, nombre: compter('eco') },
];

// Disposition de la grille bento sur grand écran : deux rangées en quinconce.
const BENTO = ['lg:col-span-7', 'lg:col-span-5', 'lg:col-span-5', 'lg:col-span-7'];
const LIMITE_MOBILE = 8;

const pluriel = (nombre) => `${nombre} démo${nombre > 1 ? 's' : ''}`;

function Collection() {
  const [formule, setFormule] = useState('toutes');
  const [secteur, setSecteur] = useState('tous');
  const [recherche, setRecherche] = useState('');
  const [tout, setTout] = useState(false);
  const large = useMedia('(min-width: 40rem)');
  const champ = useId();
  const demande = useDemandeFiltre();

  // Demande venue d'une autre section (« Voir les démos Éco ») : on n'affiche que cette formule.
  useEffect(() => {
    if (!demande.jeton) return;
    setFormule(demande.formule && FORMULES[demande.formule] ? demande.formule : 'toutes');
    setSecteur('tous');
    setRecherche('');
  }, [demande]);

  const termes = useMemo(() => normaliser(recherche).split(/\s+/).filter(Boolean), [recherche]);

  // Démos qui passent la formule et la recherche (avant le filtre par secteur) :
  // sert à compter les démos de chaque secteur.
  const base = useMemo(
    () => DEMOS.filter((demo) => (formule === 'toutes' || demo.formule === formule) && termes.every((terme) => INDEX.get(demo.id).includes(terme))),
    [formule, termes],
  );
  const resultats = useMemo(() => (secteur === 'tous' ? base : base.filter((demo) => demo.secteur === secteur)), [base, secteur]);

  const filtre = formule !== 'toutes' || secteur !== 'tous' || termes.length > 0;
  // Sans filtre, les quatre phares sont déjà affichés au-dessus : on ne les répète pas.
  const liste = filtre ? resultats : resultats.filter((demo) => !demo.phare);
  const limite = large || tout || filtre ? Infinity : LIMITE_MOBILE;
  const visibles = liste.slice(0, limite);
  const restantes = liste.length - visibles.length;

  const effacer = () => {
    setFormule('toutes');
    setSecteur('tous');
    setRecherche('');
  };

  return (
    <div className="mt-[14vh]" id="collection">
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
        <h3 className="titre text-[clamp(1.9rem,4vw,3.75rem)]">
          Toute la <span className="chante texte-incandescent text-[1.1em]">collection</span>
        </h3>
        <p className="meta text-gris">
          {compter('premium')} Premium · {compter('eco')} Éco
        </p>
      </div>

      <div className="filtres mt-8">
        <div className="filtres__ligne">
          <div className="segments" role="group" aria-label="Filtrer par formule">
            {CHOIX_FORMULE.map((choix) => (
              <button key={choix.cle} type="button" className="segments__choix" aria-pressed={formule === choix.cle} onClick={() => setFormule(choix.cle)}>
                {choix.nom}
                <span className="segments__nombre">{choix.nombre}</span>
              </button>
            ))}
          </div>

          <div className="recherche">
            <Search size={17} strokeWidth={1.75} aria-hidden="true" />
            <label htmlFor={champ} className="sr-only">
              Chercher une démo
            </label>
            <input
              id={champ}
              type="search"
              value={recherche}
              onChange={(evenement) => setRecherche(evenement.target.value)}
              placeholder="Chercher un métier, un nom…"
              autoComplete="off"
              spellCheck="false"
              enterKeyHint="search"
            />
            {recherche ? (
              <button type="button" className="recherche__effacer" onClick={() => setRecherche('')} aria-label="Effacer la recherche">
                <X size={15} aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </div>

        <div className="secteurs" role="group" aria-label="Filtrer par secteur">
          <button type="button" className="puce" aria-pressed={secteur === 'tous'} onClick={() => setSecteur('tous')}>
            Tous les secteurs
          </button>
          {SECTEURS.map((nom) => {
            const nombre = base.filter((demo) => demo.secteur === nom).length;
            return (
              <button key={nom} type="button" className="puce" aria-pressed={secteur === nom} disabled={!nombre && secteur !== nom} onClick={() => setSecteur(secteur === nom ? 'tous' : nom)}>
                {nom}
                <span className="puce__nombre">{nombre}</span>
              </button>
            );
          })}
        </div>
      </div>

      <p className="meta mt-6 flex min-h-8 flex-wrap items-center gap-x-4 gap-y-2 text-gris" aria-live="polite">
        <span>
          {filtre ? (
            <>
              <b className="font-medium text-encre">{pluriel(resultats.length)}</b> sur {DEMOS.length}
            </>
          ) : (
            <>
              <b className="font-medium text-encre">{liste.length} autres démos</b> à tester, en plus des {DEMOS_PHARES.length} phares
            </>
          )}
        </span>
        {filtre ? (
          <button type="button" className="meta inline-flex items-center gap-1.5 text-ambre underline-offset-4 hover:underline" onClick={effacer}>
            <X size={12} aria-hidden="true" />
            Effacer les filtres
          </button>
        ) : null}
      </p>

      {liste.length ? (
        <ul className="collection mt-5">
          <AnimatePresence mode="popLayout" initial={false}>
            {visibles.map((demo) => (
              <CarteDemo key={demo.id} demo={demo} />
            ))}
          </AnimatePresence>
        </ul>
      ) : (
        <motion.div className="verre mt-5 rounded-2xl px-6 py-14 text-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <p className="titre text-2xl">Aucune démo ne correspond.</p>
          <p className="mx-auto mt-3 max-w-md text-encre/65">
            Votre métier n’est pas encore dans la collection ? C’est justement le principe du <span className="whitespace-nowrap">sur-mesure</span> : écrivez-nous, on en parle.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
            <button type="button" className="meta text-ambre underline-offset-4 hover:underline" onClick={effacer}>
              Effacer les filtres
            </button>
            <a href="#contact" className="meta text-encre underline-offset-4 hover:underline">
              Parler de votre projet
            </a>
          </div>
        </motion.div>
      )}

      {restantes > 0 ? (
        <div className="mt-6 flex justify-center">
          <button type="button" className="bouton-ligne" onClick={() => setTout(true)}>
            Afficher les {restantes} autres démos
          </button>
        </div>
      ) : null}
    </div>
  );
}

export default function Showroom() {
  return (
    <Chapitre id="showroom" className="page pb-[18vh] pt-[18vh]">
      <div className="mx-auto max-w-[110rem]">
        <Etiquette id="showroom" className="mb-6">
          Showroom
        </Etiquette>
        <h2 className="titre-geant max-w-[14ch] text-[clamp(2.6rem,7vw,7.5rem)]">
          <MotsReveles texte="Testez avant de nous croire." auDefilement chante={['croire.']} />
        </h2>
        <Apparition auDefilement as="p" className="mt-8 max-w-xl text-lg leading-relaxed text-encre/70 text-pretty">
          {DEMOS.length} démos complètes, à parcourir comme de vrais sites : réservation, commande, devis. Les commerces sont fictifs, le code est bien
          réel. Cliquez sur une carte : la démo s’ouvre ici même, sur ordinateur, tablette ou mobile.
        </Apparition>

        <div className="mt-16 flex items-baseline justify-between gap-6">
          <h3 className="meta text-encre">Les quatre démos phares</h3>
          <p className="meta hidden text-gris sm:block">Formule {FORMULES.premium.nom} : film au défilement, module 3D, assistant</p>
        </div>
        <ul className="bento mt-5">
          {DEMOS_PHARES.map((demo, indice) => (
            <CartePhare key={demo.id} demo={demo} rang={indice + 1} className={BENTO[indice % BENTO.length]} />
          ))}
        </ul>

        <Collection />
      </div>
    </Chapitre>
  );
}
