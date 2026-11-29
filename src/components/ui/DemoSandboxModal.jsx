// -----------------------------------------------------------------------------
// BAC À SABLE — le simulateur plein écran où l'on teste une démo.
//
//   - trois gabarits (ordinateur 1440 px, tablette 768 px, mobile 393 px) :
//     la démo est rendue à sa vraie largeur, puis l'appareil est mis à l'échelle ;
//   - mesures honnêtes : temps de chargement mesuré à l'instant, pile technique,
//     scores Lighthouse seulement s'ils sont renseignés (sinon un « objectif ») ;
//   - recharger, nouvel onglet, QR code, lien direct `#demo=<identifiant>` ;
//   - « Commander une architecture similaire » préremplit le formulaire de contact ;
//   - squelette de chargement, message de repli si la démo ne répond pas ;
//   - clavier : Échap ferme, 1 / 2 / 3 changent de gabarit, R recharge, P pivote.
//
// L'état « quelle démo est ouverte » vit dans l'adresse (src/state/bacASable.js).
// -----------------------------------------------------------------------------
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useIsPresent } from 'framer-motion';
import { ArrowRight, ArrowUpRight, Check, Gauge, Link as Chaine, Monitor, QrCode, RefreshCw, RotateCw, Smartphone, Tablet, Unplug, X } from 'lucide-react';
import { GABARITS, calculerCadre, gabaritParCle } from '../../config/gabarits.js';
import { FORMULES, urlDemo } from '../../data/demos.js';
import { useMedia } from '../../hooks/useMedia.js';
import { usePiegeFocus } from '../../hooks/usePiegeFocus.js';
import { memeOrigine, sonder } from '../../lib/sonde.js';
import { fermerDemo, lienDirect, souhaiterDemo, useDemoOuverte } from '../../state/bacASable.js';
import { allerVers, definirPause } from '../../state/scene.js';
import Bouton from './Bouton.jsx';
import CodeQR from './bac/CodeQR.jsx';
import Mesures, { formaterDuree } from './bac/Mesures.jsx';

const ICONES = { ordinateur: Monitor, tablette: Tablet, mobile: Smartphone };
const DELAI_LENTEUR = 12000; // ms sans réponse avant de proposer le repli
const DOUX = [0.16, 1, 0.3, 1];
const heure = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });

/** Temps écoulé depuis `debut`, rafraîchi dix fois par seconde. */
function Chrono({ debut }) {
  const [ecoule, setEcoule] = useState(0);
  useEffect(() => {
    const minuterie = window.setInterval(() => setEcoule(performance.now() - debut.current), 100);
    return () => window.clearInterval(minuterie);
  }, [debut]);
  return <>{(ecoule / 1000).toFixed(1).replace('.', ',')}</>;
}

/** Adresse lisible : hôte et chemin, sans le protocole. */
function adresseLisible(url) {
  try {
    const { host, pathname } = new URL(url);
    return `${host}${pathname}`;
  } catch {
    return url;
  }
}

async function copierTexte(texte) {
  try {
    await navigator.clipboard.writeText(texte);
    return true;
  } catch {
    // Repli pour les contextes sans accès au presse-papiers.
    const zone = document.createElement('textarea');
    zone.value = texte;
    zone.setAttribute('readonly', '');
    zone.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
    document.body.append(zone);
    zone.select();
    let reussi = false;
    try {
      reussi = document.execCommand('copy');
    } catch {
      reussi = false;
    }
    zone.remove();
    return reussi;
  }
}

/** Écran large et bas : un téléphone tenu à l'horizontale (mêmes seuils que les styles). */
const telephoneCouche = () => window.innerWidth < 1024 && window.innerHeight < 560 && window.innerWidth / window.innerHeight >= 1.25;

function Bac({ demo }) {
  const present = useIsPresent();
  const etroit = useMedia('(max-width: 39.99rem)');
  const idTitre = useId();
  const idVolet = useId();

  // Gabarit de départ : celui qui ressemble à l'écran du visiteur. Sur un
  // téléphone, le gabarit mobile ; tenu à l'horizontale, le mobile en paysage.
  const [cle, setCle] = useState(() => (window.innerWidth < 640 || telephoneCouche() ? 'mobile' : 'ordinateur'));
  const [paysage, setPaysage] = useState(telephoneCouche);
  const [essai, setEssai] = useState(0);
  const [chargee, setChargee] = useState(false);
  const [mesure, setMesure] = useState(null);
  const [sonde, setSonde] = useState('attente');
  const [lente, setLente] = useState(false);
  const [volet, setVolet] = useState(null); // 'mesures' | 'qr' | null
  const [copie, setCopie] = useState(false);
  const [mue, setMue] = useState(false); // l'appareil change de forme
  const [zone, setZone] = useState({ largeur: 0, hauteur: 0 });

  const racine = useRef(null);
  const place = useRef(null);
  const fermeture = useRef(null);
  const debut = useRef(0);
  const pivotManuel = useRef(false); // le visiteur a choisi l'orientation lui-même

  const url = urlDemo(demo);
  // Sur une autre origine, on sait quand la page s'affiche, pas si elle a répondu sans erreur.
  const verifiable = useMemo(() => memeOrigine(url), [url]);
  const gabarit = gabaritParCle(cle);
  const tourne = paysage && gabarit.pivote;
  const cadre = useMemo(() => calculerCadre(gabarit, { zone, paysage: tourne, etroit }), [gabarit, zone, tourne, etroit]);

  // 'chargement' → 'pret', ou 'lente' / 'injoignable' / 'introuvable'.
  const etat = sonde === 'injoignable' || sonde === 'introuvable' ? sonde : chargee ? 'pret' : lente ? 'lente' : 'chargement';
  const enDefaut = etat === 'injoignable' || etat === 'introuvable' || etat === 'lente';

  // Scène 3D et défilement en pause tant que le bac est ouvert ; piège à focus.
  useEffect(() => {
    if (!present) return undefined;
    definirPause(true);
    return () => definirPause(false);
  }, [present]);
  usePiegeFocus(racine, present, { initial: fermeture });

  // Place disponible pour l'appareil.
  useLayoutEffect(() => {
    const element = place.current;
    const mesurer = () => setZone({ largeur: element.clientWidth, hauteur: element.clientHeight });
    mesurer();
    const observateur = new ResizeObserver(mesurer);
    observateur.observe(element);
    return () => observateur.disconnect();
  }, []);

  // À chaque démo (ou rechargement) : on repart de zéro, on lance le chronomètre
  // et la sonde de disponibilité.
  useLayoutEffect(() => {
    debut.current = performance.now();
    setChargee(false);
    setMesure(null);
    setSonde('attente');
    setLente(false);
    const controle = new AbortController();
    sonder(url, controle.signal)
      .then(setSonde)
      .catch(() => {});
    const minuterie = window.setTimeout(() => setLente(true), DELAI_LENTEUR);
    return () => {
      controle.abort();
      window.clearTimeout(minuterie);
    };
  }, [url, essai]);

  // Temps de chargement réel : de la demande de la page à son événement `load`.
  // Le départ est celui que le navigateur a enregistré pour la requête, quand il
  // est disponible (plus précis que notre propre repère).
  const surChargement = useCallback(() => {
    const fin = performance.now();
    let depart = debut.current;
    try {
      const entrees = performance.getEntriesByType('resource').filter((entree) => entree.name === url && entree.initiatorType !== 'fetch' && entree.startTime >= debut.current - 250);
      if (entrees.length) depart = Math.min(depart, entrees[entrees.length - 1].startTime);
    } catch {
      depart = debut.current;
    }
    setMesure({ total: fin - depart });
    setChargee(true);
  }, [url]);

  const recharger = useCallback(() => setEssai((valeur) => valeur + 1), []);

  const changerGabarit = useCallback(
    (nouvelle) => {
      if (nouvelle === cle) return;
      setMue(true);
      setCle(nouvelle);
    },
    [cle],
  );

  const pivoter = useCallback(() => {
    if (!gabarit.pivote) return;
    pivotManuel.current = true;
    setMue(true);
    setPaysage((valeur) => !valeur);
  }, [gabarit]);

  // Pendant la transformation de l'appareil, la démo est voilée : elle ne se
  // recompose qu'une fois, à sa nouvelle taille.
  useEffect(() => {
    if (!mue) return undefined;
    const minuterie = window.setTimeout(() => setMue(false), 560);
    return () => window.clearTimeout(minuterie);
  }, [mue, cle, tourne]);

  // Clavier.
  const surTouche = useRef(null);
  surTouche.current = (evenement) => {
    if (!present) return;
    if (evenement.key === 'Escape') {
      // Une démo qui gère elle-même Échap (fenêtre, menu) garde la main.
      if (evenement.defaultPrevented) return;
      evenement.preventDefault();
      if (volet) setVolet(null);
      else fermerDemo();
      return;
    }
    if (evenement.metaKey || evenement.ctrlKey || evenement.altKey) return;
    // Pas de raccourci pendant une saisie (champ de la démo, par exemple).
    const cible = evenement.target;
    if (cible?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(cible?.tagName || '')) return;
    const choix = GABARITS.find((entree) => entree.touche === evenement.key);
    const lettre = evenement.key.toLowerCase();
    if (choix) changerGabarit(choix.cle);
    else if (lettre === 'r') recharger();
    else if (lettre === 'p') pivoter();
  };
  useEffect(() => {
    if (!present) return undefined;
    const ecouter = (evenement) => surTouche.current?.(evenement);
    window.addEventListener('keydown', ecouter);
    return () => window.removeEventListener('keydown', ecouter);
  }, [present]);

  // Après un clic dans la démo, le clavier appartient à son cadre. Si elle est
  // servie depuis la même origine (publication GitHub Pages), on y écoute aussi
  // Échap et les raccourcis ; sur une autre origine, c'est impossible.
  const cadreEcoute = useRef(null);
  const ecouterCadre = useCallback((iframe) => {
    const ecouteur = (evenement) => surTouche.current?.(evenement);
    cadreEcoute.current?.();
    cadreEcoute.current = null;
    try {
      const fenetre = iframe?.contentWindow;
      if (!fenetre?.document) return;
      fenetre.addEventListener('keydown', ecouteur);
      cadreEcoute.current = () => {
        try {
          fenetre.removeEventListener('keydown', ecouteur);
        } catch {
          // Cadre déjà détruit.
        }
      };
    } catch {
      // Autre origine : le cadre garde son clavier.
    }
  }, []);
  useEffect(() => () => cadreEcoute.current?.(), []);

  // Téléphone tourné pendant que le bac est ouvert : le gabarit suit, tant que
  // le visiteur n'a pas choisi lui-même l'orientation.
  const paysageActuel = useRef(paysage);
  paysageActuel.current = paysage;
  useEffect(() => {
    const surRedimension = () => {
      const voulu = telephoneCouche();
      if (pivotManuel.current || voulu === paysageActuel.current) return;
      setMue(true);
      setPaysage(voulu);
    };
    window.addEventListener('resize', surRedimension);
    return () => window.removeEventListener('resize', surRedimension);
  }, []);

  const copier = async () => {
    if (await copierTexte(lienDirect(demo.id))) {
      setCopie(true);
      window.setTimeout(() => setCopie(false), 2400);
    }
  };

  // « Commander une architecture similaire » : la démo est mémorisée pour le
  // formulaire, le bac se referme et la page descend jusqu'au contact.
  const commander = async () => {
    souhaiterDemo(demo.id);
    await fermerDemo();
    window.setTimeout(() => {
      const formulaire = document.getElementById('formulaire');
      if (!formulaire) return;
      // Le formulaire est centré dans l'écran s'il y tient, sinon calé sous l'en-tête.
      const cadre = formulaire.getBoundingClientRect();
      const marge = Math.max(88, (window.innerHeight - cadre.height) / 2);
      allerVers(cadre.top + window.scrollY - marge, { lenis: { force: true } });
      document.getElementById('contact-nom')?.focus({ preventScroll: true });
    }, 120);
  };

  const pourcent = Math.round(cadre.echelle * 100);
  const dimensions = `${cadre.ecran.l} × ${cadre.ecran.h} px`;
  const chrono = <Chrono debut={debut} key={`${demo.id}-${essai}`} />;

  return (
    <motion.div
      ref={racine}
      className="bac"
      role="dialog"
      aria-modal="true"
      aria-labelledby={idTitre}
      tabIndex={-1}
      data-lenis-prevent
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.4, ease: 'easeOut' }}
      onPointerDown={(evenement) => {
        if (volet && !evenement.target.closest?.('.bac__pied')) setVolet(null);
      }}
    >
      <header className="bac__entete">
        <div className="min-w-0">
          <p className="meta truncate text-ambre">
            {FORMULES[demo.formule].nom} · {demo.metier}
          </p>
          <h2 id={idTitre} className="titre mt-1 truncate text-lg sm:text-xl">
            {demo.nom}
          </h2>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button type="button" className="bac__bouton" onClick={copier} title="Copier un lien qui ouvre directement cette démo">
            {copie ? <Check size={17} aria-hidden="true" className="text-ambre" /> : <Chaine size={17} aria-hidden="true" />}
            <span className="hidden md:inline">{copie ? 'Lien copié' : 'Copier le lien direct'}</span>
            <span className="sr-only md:hidden" aria-live="polite">
              {copie ? 'Lien copié' : 'Copier le lien direct'}
            </span>
          </button>
          <button ref={fermeture} type="button" className="bac__bouton" onClick={fermerDemo}>
            <span className="hidden sm:inline">Fermer</span>
            <kbd className="bac__touche hidden lg:inline-block">Échap</kbd>
            <X size={18} aria-hidden="true" />
            <span className="sr-only sm:hidden">Fermer la démo</span>
          </button>
        </div>
      </header>

      <div className="bac__milieu">
        <div className="bac__scene">
          <p className="bac__legende meta">
            <span className="truncate">
              <span className="text-encre">{gabarit.nom}</span>
              <span className="hidden sm:inline"> · {gabarit.modele}</span> · {dimensions}
              {pourcent < 100 ? ` · affiché à ${pourcent} %` : ''}
            </span>
            <span className="bac__etat" data-etat={etat} role="status">
              <span className="bac__temoin" aria-hidden="true" />
              {etat === 'pret' && mesure ? (
                `${verifiable ? 'Chargée' : 'Page affichée'} en ${formaterDuree(mesure.total)}`
              ) : etat === 'chargement' || etat === 'lente' ? (
                <>Chargement… {chrono} s</>
              ) : (
                'Sans réponse'
              )}
            </span>
          </p>

          <div className="bac__zone" ref={place}>
            <motion.div
              className="absolute inset-0"
              initial={{ opacity: 0, scale: 0.965, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.7, ease: DOUX, delay: 0.08 }}
            >
              <div
                className="appareil"
                data-gabarit={cle}
                data-paysage={tourne}
                data-fluide={cadre.fluide}
                data-defaut={enDefaut}
                style={{ width: cadre.cadre.l, height: cadre.cadre.h, transform: `translate(-50%, -50%) scale(${cadre.echelle.toFixed(4)})` }}
              >
                {cle === 'ordinateur' ? (
                  <div className="appareil__barre" aria-hidden="true">
                    <span className="appareil__pastilles">
                      <i />
                      <i />
                      <i />
                    </span>
                    <span className="appareil__adresse">{adresseLisible(url)}</span>
                    <span className="appareil__pastilles opacity-0">
                      <i />
                      <i />
                      <i />
                    </span>
                  </div>
                ) : null}
                {cle === 'mobile' && !cadre.fluide ? (
                  <div className="appareil__statut" aria-hidden="true">
                    <span className="appareil__heure">{heure.format(new Date())}</span>
                    <span className="appareil__encoche" />
                    <span className="appareil__pile" />
                  </div>
                ) : null}
                {cle === 'tablette' ? <span className="appareil__camera" aria-hidden="true" /> : null}

                <div className="appareil__ecran" data-mue={mue} style={{ top: cadre.marges.haut, left: cadre.marges.gauche, width: cadre.ecran.l, height: cadre.ecran.h }}>
                  <iframe
                    key={`${demo.id}-${essai}`}
                    src={url}
                    title={`Démo ${demo.nom}`}
                    onLoad={(evenement) => {
                      surChargement();
                      ecouterCadre(evenement.currentTarget);
                    }}
                    style={{ width: cadre.ecran.l, height: cadre.ecran.h }}
                    allow="fullscreen"
                    referrerPolicy="no-referrer"
                  />
                  <AnimatePresence>
                    {etat !== 'pret' ? (
                      <motion.div key="squelette" className="squelette" initial={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.5 }} aria-hidden="true">
                        <img src={demo.apercu} alt="" />
                        <span className="squelette__voile" />
                        <span className="squelette__lignes">
                          <i />
                          <i />
                          <i />
                        </span>
                        {enDefaut ? null : <span className="squelette__anneau" />}
                      </motion.div>
                    ) : null}
                  </AnimatePresence>
                  {cle === 'mobile' && !cadre.fluide ? <span className="appareil__repere" aria-hidden="true" /> : null}
                </div>
              </div>
            </motion.div>

            <AnimatePresence>
              {enDefaut ? (
                <motion.div
                  key="repli"
                  className="bac__repli"
                  role="alert"
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 8 }}
                  transition={{ duration: 0.5, ease: DOUX }}
                >
                  <Unplug size={22} strokeWidth={1.5} aria-hidden="true" className="text-ambre" />
                  <p className="titre mt-4 text-[1.4rem] sm:text-2xl">
                    {etat === 'lente' ? 'La démo met du temps à répondre.' : etat === 'introuvable' ? 'Cette démo est introuvable à cette adresse.' : 'La démo ne répond pas.'}
                  </p>
                  <p className="mt-3 text-sm leading-relaxed text-encre/70">
                    {etat === 'lente'
                      ? 'Vous pouvez patienter encore un peu, la recharger, ou l’ouvrir directement dans un nouvel onglet.'
                      : 'Les démos sont hébergées à part. Vérifiez votre connexion puis réessayez, ou ouvrez-la directement dans un nouvel onglet.'}
                  </p>
                  <div className="mt-5 flex flex-wrap items-center gap-2">
                    <button type="button" className="bac__bouton" onClick={recharger}>
                      <RefreshCw size={16} aria-hidden="true" />
                      Réessayer
                    </button>
                    <a className="bac__bouton" href={url} target="_blank" rel="noreferrer">
                      Ouvrir dans un nouvel onglet
                      <ArrowUpRight size={16} aria-hidden="true" />
                    </a>
                  </div>
                  <p className="mt-5 break-all font-mono text-[0.7rem] leading-snug text-gris">{adresseLisible(url)}</p>
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>
        </div>

        <motion.aside
          className="bac__panneau"
          aria-label="Mesures de la démo"
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.6, ease: DOUX, delay: 0.15 }}
          data-lenis-prevent
        >
          <Mesures demo={demo} etat={etat} mesure={mesure} chrono={chrono} verifiable={verifiable} />
          <p className="bac__raccourcis meta">
            <span>
              <kbd className="bac__touche">1</kbd>
              <kbd className="bac__touche">2</kbd>
              <kbd className="bac__touche">3</kbd> gabarits
            </span>
            <span>
              <kbd className="bac__touche">R</kbd> recharger
            </span>
            <span>
              <kbd className="bac__touche">P</kbd> pivoter
            </span>
          </p>
        </motion.aside>
      </div>

      <div className="bac__pied">
        <AnimatePresence>
          {volet ? (
            <motion.div
              key={volet}
              id={idVolet}
              className="bac__volet"
              data-volet={volet}
              initial={{ opacity: 0, y: 14, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.98 }}
              transition={{ duration: 0.4, ease: DOUX }}
              data-lenis-prevent
            >
              {volet === 'qr' ? (
                <div className="flex items-center gap-5">
                  <CodeQR texte={url} className="h-36 w-36 shrink-0 rounded-xl" titre={`QR code de la démo ${demo.nom}`} />
                  <div className="min-w-0">
                    <p className="titre text-xl">Sur votre téléphone</p>
                    <p className="mt-2 text-sm leading-relaxed text-encre/70">Visez ce code avec l’appareil photo : la démo s’ouvre directement, en vraie grandeur.</p>
                    <p className="mt-3 break-all font-mono text-[0.7rem] leading-snug text-gris">{adresseLisible(url)}</p>
                  </div>
                </div>
              ) : (
                <Mesures demo={demo} etat={etat} mesure={mesure} chrono={chrono} verifiable={verifiable} />
              )}
            </motion.div>
          ) : null}
        </AnimatePresence>

        <motion.div
          className="regie"
          role="toolbar"
          aria-label="Commandes du simulateur"
          initial={{ opacity: 0, y: 28 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 20 }}
          transition={{ duration: 0.7, ease: DOUX, delay: 0.18 }}
        >
          <div className="regie__gabarits" role="group" aria-label="Gabarit d’écran">
            {GABARITS.map((entree) => {
              const Icone = ICONES[entree.cle];
              return (
                <button
                  key={entree.cle}
                  type="button"
                  className="regie__gabarit"
                  aria-pressed={cle === entree.cle}
                  onClick={() => changerGabarit(entree.cle)}
                  title={`${entree.nom} · ${entree.largeur} px (touche ${entree.touche})`}
                >
                  <Icone size={18} strokeWidth={1.6} aria-hidden="true" />
                  {/* Le nom et la largeur ne sont affichés que sur grand écran : le nom
                      accessible est porté par le texte masqué, toujours présent. */}
                  <span className="regie__nom" aria-hidden="true">
                    {entree.nom}
                  </span>
                  <span className="regie__largeur" aria-hidden="true">
                    {entree.largeur}
                  </span>
                  <span className="sr-only">
                    {entree.nom}, {entree.largeur} pixels de large
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            className="regie__outil"
            onClick={pivoter}
            disabled={!gabarit.pivote}
            aria-pressed={tourne}
            aria-label="Pivoter l’écran en paysage"
            title="Pivoter l’écran : portrait ou paysage (touche P)"
          >
            <RotateCw size={18} strokeWidth={1.6} aria-hidden="true" />
          </button>
          <button type="button" className="regie__outil" onClick={recharger} aria-label="Recharger la démo" title="Recharger la démo (touche R)">
            <RefreshCw size={18} strokeWidth={1.6} aria-hidden="true" />
          </button>

          <span className="regie__trait" aria-hidden="true" />

          <button
            type="button"
            className="regie__outil regie__mesures"
            onClick={() => setVolet((valeur) => (valeur === 'mesures' ? null : 'mesures'))}
            aria-expanded={volet === 'mesures'}
            aria-controls={idVolet}
            aria-label="Mesures de la démo"
          >
            <Gauge size={18} strokeWidth={1.6} aria-hidden="true" />
            <span className="regie__nom">Mesures</span>
          </button>
          <button
            type="button"
            className="regie__outil regie__qr"
            onClick={() => setVolet((valeur) => (valeur === 'qr' ? null : 'qr'))}
            aria-expanded={volet === 'qr'}
            aria-controls={idVolet}
            aria-label="QR code de la démo"
            title="QR code : ouvrir la démo sur votre téléphone"
          >
            <QrCode size={18} strokeWidth={1.6} aria-hidden="true" />
            <span className="regie__nom">QR code</span>
          </button>
          <a className="regie__outil" href={url} target="_blank" rel="noreferrer" aria-label="Ouvrir la démo dans un nouvel onglet" title="Ouvrir la démo dans un nouvel onglet">
            <ArrowUpRight size={18} strokeWidth={1.6} aria-hidden="true" />
          </a>

          <span className="regie__trait" aria-hidden="true" />

          <Bouton taille="petit" icone={ArrowRight} onClick={commander} className="regie__commande">
            Commander <span className="regie__suite">une architecture similaire</span>
          </Bouton>
        </motion.div>
      </div>
    </motion.div>
  );
}

export default function DemoSandboxModal() {
  const demo = useDemoOuverte();
  return <AnimatePresence>{demo ? <Bac key="bac" demo={demo} /> : null}</AnimatePresence>;
}
