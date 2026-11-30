// -----------------------------------------------------------------------------
// ÉTAT PARTAGÉ DE LA SCÈNE
//
// Un objet simple, modifié à chaque image et lu directement par la 3D et par
// l'interface (aucun rendu React déclenché). Il contient :
//   - le défilement et sa vitesse ;
//   - le pointeur (position, traînes retardées, élan) ;
//   - les chapitres déclarés par les sections, leur poids et leur progression ;
//   - la pose courante de la scène (fondu continu des poses des chapitres) ;
//   - l'allumage du trou noir, le temps de la scène, l'onde d'événement.
//
// Les changements discrets (chapitre actif, allumage, pause) sont diffusés par
// `abonner()` pour les composants React qui en ont besoin.
// -----------------------------------------------------------------------------

import { CLES_POSE, POSE_NEUTRE, REGLAGES, calculerPose } from '../config/choregraphie.js';
import { definirVeille, reveiller, surImage } from '../lib/boucle.js';
import { MOUVEMENT_REDUIT, PARAMS } from '../lib/env.js';
import { amortir, borner, seuilDoux, sortieCubique } from '../lib/maths.js';

export const scene = {
  // Fenêtre et défilement
  largeur: 1,
  hauteur: 1,
  portrait: false,
  defilement: 0, // pixels
  hauteurPage: 1, // hauteur totale du document
  progression: 0, // 0 → 1 sur toute la page
  vitesse: 0, // écrans par seconde, lissée (signée : positive vers le bas)

  // Pointeur, en coordonnées normalisées (-1 → 1, y vers le haut)
  pointeur: { x: 0, y: 0, px: -100, py: -100, present: false },
  pointeurLent: { x: 0, y: 0 }, // suit avec retard
  pointeurTresLent: { x: 0, y: 0 }, // suit avec beaucoup de retard
  elan: { x: 0, y: 0 }, // vitesse lissée du pointeur

  // Chapitres
  chapitres: [], // { id, pose, element, haut, hauteur }
  position: 0, // coordonnée continue : indice du chapitre + fondu vers le suivant
  chapitre: 'hero', // identifiant du chapitre dominant
  poids: {}, // id de chapitre → 0..1
  local: {}, // id de chapitre → progression locale 0..1
  epingle: {}, // id de chapitre → progression de son bloc épinglé (sticky) 0..1

  // Pose : `cible` est le fondu exact, `pose` la version amortie lue par la 3D.
  cible: { ...POSE_NEUTRE },
  pose: { ...POSE_NEUTRE },

  // Vie de la scène
  temps: 0, // secondes (figé en mode capture)
  rotation: 0, // angle accumulé, accéléré par le défilement
  allumage: 0, // 0 = éteinte, 1 = allumée
  allumee: false,
  onde: { depart: -1000, force: 0 }, // onde déclenchée par un événement (allumage, fusion)
  pause: false,
  secours: false, // fond CSS à la place de la 3D (sans WebGL, ou contexte perdu)
  capture: PARAMS.capture,
  mouvementReduit: MOUVEMENT_REDUIT,

  // Écrit par la 3D pour l'interface : positions à l'écran, en pixels.
  ecran: {
    trou: { x: 0, y: 0, rayon: 0, unite: 100, visible: false }, // centre et rayon de l'ombre
    // Les deux trous noirs du chapitre « Équipe » : centre, rayon de l'ombre et du mini-disque.
    trous: [
      { x: 0, y: 0, ombre: 0, disque: 0, visible: false },
      { x: 0, y: 0, ombre: 0, disque: 0, visible: false },
    ],
  },

  // Mesures et témoins pour les tests
  ips: 0,
  images: 0, // images 3D rendues
  pret: false, // la scène a rendu une image stable
  enChauffe: false, // le fluide se prépare pour une image déterministe
  // Réglages réellement appliqués par la scène 3D. Dans la console du
  // navigateur : `__vitrine.diagnostic`.
  diagnostic: { palier: '', force: false, particules: 0, dpr: 1, grilleFluide: 0, programmes: 0 },
};

if (typeof window !== 'undefined') window.__vitrine = scene;

// --- Diffusion des changements discrets ---------------------------------------

const canaux = new Map();

/** S'abonne à un canal : 'chapitre', 'allumage', 'pause' ou 'secours'. Retourne la désinscription. */
export function abonner(canal, ecouteur) {
  if (!canaux.has(canal)) canaux.set(canal, new Set());
  canaux.get(canal).add(ecouteur);
  return () => canaux.get(canal)?.delete(ecouteur);
}

function emettre(canal) {
  const ecouteurs = canaux.get(canal);
  if (ecouteurs) for (const ecouteur of ecouteurs) ecouteur();
}

// --- Chapitres ---------------------------------------------------------------------

let mesureDemandee = false;
const observateur = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => demanderMesure()) : null;

function demanderMesure() {
  mesureDemandee = true;
}

// Endroit lu avant un changement de largeur (voir initialiserScene).
let ancrage = null;

/** Mesure la position des chapitres dans la page. */
export function mesurerChapitres() {
  mesureDemandee = false;
  const origine = window.scrollY;
  for (const chapitre of scene.chapitres) {
    const cadre = chapitre.element.getBoundingClientRect();
    chapitre.haut = cadre.top + origine;
    chapitre.hauteur = Math.max(1, cadre.height);
  }
  scene.chapitres.sort((a, b) => a.haut - b.haut);
  scene.hauteurPage = document.documentElement.scrollHeight;
  if (ancrage) {
    const { chapitre, part } = ancrage;
    ancrage = null;
    if (scene.chapitres.includes(chapitre) && !scene.pause) allerVers(chapitre.haut + part * chapitre.hauteur, { immediat: true });
  }
}

/**
 * Déclare un chapitre. Utilisé par le composant <Chapitre> : en général, inutile
 * de l'appeler directement.
 *   id   : identifiant unique (sert d'ancre et de clé de progression)
 *   pose : nom d'une pose de src/config/choregraphie.js (par défaut : l'id)
 */
export function enregistrerChapitre(element, { id, pose }) {
  const chapitre = { id, pose: pose || id, element, haut: 0, hauteur: 1, calcul: { ...POSE_NEUTRE } };
  scene.chapitres.push(chapitre);
  scene.poids[id] = 0;
  scene.local[id] = 0;
  scene.epingle[id] = 0;
  observateur?.observe(element);
  demanderMesure();
  return () => {
    observateur?.unobserve(element);
    const indice = scene.chapitres.indexOf(chapitre);
    if (indice >= 0) scene.chapitres.splice(indice, 1);
    delete scene.poids[id];
    delete scene.local[id];
    delete scene.epingle[id];
    demanderMesure();
  };
}

// --- Défilement ------------------------------------------------------------------------

let lenis = null;

/** Branche le défilement fluide (ou `null` pour le défilement natif). */
export function brancherDefilement(instance) {
  lenis = instance;
  if (lenis && verrous.size) lenis.stop();
}

/**
 * Fait défiler jusqu'à une ancre (`'#showroom'`), un élément ou une position en pixels.
 * `immediat: true` saute directement à destination, sans animation.
 */
export function allerVers(cible, options = {}) {
  const decalage = options.decalage ?? 0;
  // Saut immédiat : la scène prend aussitôt la pose d'arrivée, sans traverser
  // en accéléré tous les chapitres intermédiaires.
  if (options.immediat) premierePose = true;
  if (lenis) {
    const saut = options.immediat ? { immediate: true, force: true } : null;
    lenis.scrollTo(cible, { offset: decalage, duration: options.duree ?? 1.6, easing: (t) => 1 - Math.pow(1 - t, 4), ...saut, ...options.lenis });
    return;
  }
  const element = typeof cible === 'string' ? document.querySelector(cible) : cible;
  const haut = typeof cible === 'number' ? cible : element ? element.getBoundingClientRect().top + window.scrollY : 0;
  window.scrollTo({ top: haut + decalage, behavior: MOUVEMENT_REDUIT || options.immediat ? 'auto' : 'smooth' });
}

/**
 * Arrivée sur le site par un lien vers une section (`…/#contact`, ou F5 après
 * un clic dans le menu) : une fois la page libérée, on s'y place et le focus
 * suit. Les liens directs vers une démo (`#demo=`) sont traités par le bac à sable.
 */
export function rejoindreAncre() {
  const ancre = window.location.hash;
  if (ancre.length < 2 || ancre.startsWith('#demo=')) return;
  let cible = null;
  try {
    cible = document.getElementById(decodeURIComponent(ancre.slice(1)));
  } catch {
    return;
  }
  if (!cible || !cible.closest('#page')) return;
  mesurerChapitres();
  allerVers(cible, { immediat: true });
  if (!cible.hasAttribute('tabindex')) cible.setAttribute('tabindex', '-1');
  cible.focus({ preventScroll: true });
}

const verrous = new Set();

/**
 * Fige ou libère le défilement de la page, sans toucher au rendu 3D (menu
 * ouvert, préchargement…). `motif` identifie le demandeur : la page ne se
 * libère que lorsque tous les demandeurs l'ont relâchée.
 */
export function figerDefilement(motif, valeur) {
  if (valeur) verrous.add(motif);
  else verrous.delete(motif);
  const fige = verrous.size > 0;
  document.documentElement.classList.toggle('defilement-fige', fige);
  if (lenis) fige ? lenis.stop() : lenis.start();
}

/** Suspend ou reprend le défilement et le rendu 3D (bac à sable ouvert, par exemple). */
export function definirPause(valeur) {
  if (scene.pause === valeur) return;
  scene.pause = valeur;
  figerDefilement('pause', valeur);
  reveiller();
  emettre('pause');
}

/** Passe sur le fond de secours (sans WebGL) : plus aucune mesure 3D à afficher. */
export function passerEnSecours() {
  if (scene.secours) return;
  scene.secours = true;
  scene.ips = 0;
  scene.pret = true; // le fond CSS est affiché d'emblée
  emettre('secours');
}

// --- Allumage et ondes --------------------------------------------------------------------

/** Lance une onde d'événement (gravitationnelle) depuis le trou noir. */
export function declencherOnde(force = 1) {
  scene.onde.depart = scene.temps;
  scene.onde.force = force;
}

let allumageDemande = false;

/** Allume le trou noir (appelé à la fin du préchargement). */
export function allumer() {
  if (allumageDemande) return;
  allumageDemande = true;
  scene.allumee = true;
  reveiller();
  if (scene.capture || MOUVEMENT_REDUIT) scene.allumage = 1;
  else declencherOnde(1.6);
  emettre('allumage');
}

// --- Boucle : mise à jour à chaque image ---------------------------------------------------

const contexte = { portrait: false, bas: false, aspect: 1, e: 0 };
let defilementPrecedent = 0;
let premierePose = true;
let separationRetenue = POSE_NEUTRE.separation;
let separationPrecedente = POSE_NEUTRE.separation;
const pointeurPrecedent = { x: 0, y: 0 };

function actualiserFenetre() {
  scene.largeur = window.innerWidth;
  scene.hauteur = window.innerHeight;
  // « Portrait » au sens de la mise en page : écran plus haut que large, ou trop
  // étroit pour les colonnes (en dessous de 1024 px, le texte occupe toute la largeur).
  scene.portrait = scene.largeur / scene.hauteur < 0.82 || scene.largeur < 1024;
  contexte.portrait = scene.portrait;
  contexte.aspect = scene.largeur / scene.hauteur;
  // « Bas » : une colonne sur un écran large et bas (téléphone tenu à l'horizontale).
  // Mêmes seuils que la requête CSS « paysage bas » de src/styles/sections.css.
  contexte.bas = scene.portrait && scene.hauteur < 560 && contexte.aspect >= 1.25;
}

function actualiserChapitres() {
  const chapitres = scene.chapitres;
  const nombre = chapitres.length;
  for (const cle of CLES_POSE) scene.cible[cle] = 0;

  if (!nombre) {
    calculerPose('hero', 0, contexte, scene.cible);
    return;
  }

  // Le repère est le centre de la fenêtre. Autour de chaque frontière entre
  // deux sections, une bande de fondu fait passer d'une pose à la suivante.
  const centre = scene.defilement + scene.hauteur * 0.5;
  let position = 0;
  for (let i = 0; i < nombre - 1; i += 1) {
    const frontiere = chapitres[i + 1].haut;
    const bande = Math.min(scene.hauteur * 0.9, chapitres[i].hauteur * 0.7, chapitres[i + 1].hauteur * 0.7);
    position += seuilDoux(frontiere - bande * 0.5, frontiere + bande * 0.5, centre);
  }
  scene.position = position;

  let dominant = chapitres[0];
  let poidsMax = -1;
  let binaire = 0;
  let separation = 0;
  for (let i = 0; i < nombre; i += 1) {
    const chapitre = chapitres[i];
    const poids = Math.max(0, 1 - Math.abs(position - i));
    const local = borner((centre - chapitre.haut) / chapitre.hauteur);
    // Progression « épinglée » : 0 quand le haut de la section touche le haut de
    // l'écran, 1 quand son bas touche le bas de l'écran (durée d'un bloc sticky).
    const course = chapitre.hauteur - scene.hauteur;
    const epingle = course > 1 ? borner((scene.defilement - chapitre.haut) / course) : 0;
    scene.poids[chapitre.id] = poids;
    scene.local[chapitre.id] = local;
    scene.epingle[chapitre.id] = epingle;
    if (poids > poidsMax) {
      poidsMax = poids;
      dominant = chapitre;
    }
    if (poids <= 0) continue;
    contexte.e = epingle;
    calculerPose(chapitre.pose, local, contexte, chapitre.calcul);
    for (const cle of CLES_POSE) scene.cible[cle] += chapitre.calcul[cle] * poids;
    binaire += chapitre.calcul.binaire * poids;
    separation += chapitre.calcul.separation * chapitre.calcul.binaire * poids;
  }
  // La distance entre les deux trous noirs n'a de sens que là où ils existent :
  // on ne la fond pas avec les chapitres où le couple de trous noirs est absent.
  // Hors du chapitre « Équipe », on garde la dernière distance connue : en le
  // quittant par le bas, les deux trous noirs restent fondus en un seul.
  if (binaire > 1e-3) separationRetenue = separation / binaire;
  scene.cible.separation = separationRetenue;

  if (dominant.id !== scene.chapitre) {
    scene.chapitre = dominant.id;
    emettre('chapitre');
  }
}

function actualiser(dt) {
  if (mesureDemandee) mesurerChapitres();

  // Défilement et vitesse
  const maximum = Math.max(1, scene.hauteurPage - scene.hauteur);
  scene.defilement = lenis ? lenis.animatedScroll : window.scrollY;
  scene.progression = borner(scene.defilement / maximum);
  const brute = (scene.defilement - defilementPrecedent) / Math.max(dt, 1e-3) / scene.hauteur;
  defilementPrecedent = scene.defilement;
  scene.vitesse = amortir(scene.vitesse, borner(brute, -6, 6), 7, dt);

  // Pointeur : deux traînes de plus en plus lentes, et l'élan du geste
  const p = scene.pointeur;
  scene.pointeurLent.x = amortir(scene.pointeurLent.x, p.x, 3.2, dt);
  scene.pointeurLent.y = amortir(scene.pointeurLent.y, p.y, 3.2, dt);
  scene.pointeurTresLent.x = amortir(scene.pointeurTresLent.x, p.x, 0.95, dt);
  scene.pointeurTresLent.y = amortir(scene.pointeurTresLent.y, p.y, 0.95, dt);
  const vx = (p.x - pointeurPrecedent.x) / Math.max(dt, 1e-3);
  const vy = (p.y - pointeurPrecedent.y) / Math.max(dt, 1e-3);
  pointeurPrecedent.x = p.x;
  pointeurPrecedent.y = p.y;
  scene.elan.x = amortir(scene.elan.x, borner(vx, -8, 8), 2.2, dt);
  scene.elan.y = amortir(scene.elan.y, borner(vy, -8, 8), 2.2, dt);

  // Chapitres et pose
  actualiserChapitres();
  const instantane = premierePose || scene.capture || MOUVEMENT_REDUIT;
  for (const cle of CLES_POSE) {
    scene.pose[cle] = instantane ? scene.cible[cle] : amortir(scene.pose[cle], scene.cible[cle], 4.2, dt);
  }
  premierePose = false;

  // Temps de la scène, rotation accélérée par le défilement
  if (scene.capture) {
    scene.temps = PARAMS.instantCapture;
    scene.rotation = PARAMS.instantCapture * 0.12 + scene.defilement * 0.0006;
  } else if (!MOUVEMENT_REDUIT) {
    scene.temps += dt;
    scene.rotation += dt * (0.12 * scene.pose.rotation + Math.abs(scene.vitesse) * 0.55);
  } else {
    scene.temps = PARAMS.instantCapture;
    scene.rotation = PARAMS.instantCapture * 0.12;
  }

  // Allumage progressif
  if (scene.allumee && scene.allumage < 1) {
    scene.allumage = Math.min(1, scene.allumage + dt / REGLAGES.dureeAllumage);
  }

  // Fusion des deux trous noirs : les ondes gravitationnelles partent au moment du contact.
  //    (Seulement quand la distance passe sous le seuil dans le chapitre, pas en y revenant par le bas.)
  const separation = scene.pose.separation;
  if (scene.pose.binaire > 0.9 && separation < 0.02 && separationPrecedente >= 0.02 && !scene.capture) declencherOnde(1.4);
  separationPrecedente = separation;
}

let initialisee = false;

/** Démarre le suivi de la fenêtre, du pointeur et la boucle de mise à jour. */
export function initialiserScene() {
  if (initialisee) return;
  initialisee = true;
  actualiserFenetre();
  window.addEventListener('resize', () => {
    // Quand la largeur change, la page se recompose et sa hauteur aussi : on
    // retient l'endroit lu (chapitre et progression) pour y revenir après la
    // nouvelle mesure. Un simple changement de hauteur (barre d'adresse d'un
    // téléphone) ne déplace rien.
    if (window.innerWidth !== scene.largeur && !ancrage && scene.chapitres.length) {
      const chapitre = scene.chapitres.find((c) => c.id === scene.chapitre);
      if (chapitre) ancrage = { chapitre, part: (scene.defilement - chapitre.haut) / chapitre.hauteur };
    }
    actualiserFenetre();
    demanderMesure();
  });
  window.addEventListener(
    'pointermove',
    (evenement) => {
      const p = scene.pointeur;
      p.px = evenement.clientX;
      p.py = evenement.clientY;
      p.x = (evenement.clientX / scene.largeur) * 2 - 1;
      p.y = -((evenement.clientY / scene.hauteur) * 2 - 1);
      if (!p.present) {
        // Premier mouvement : pas de traîne depuis le centre de l'écran.
        p.present = true;
        pointeurPrecedent.x = p.x;
        pointeurPrecedent.y = p.y;
      }
    },
    { passive: true },
  );
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(demanderMesure).observe(document.body);
  document.fonts?.ready.then(demanderMesure);
  window.addEventListener('load', demanderMesure);
  surImage(actualiser, 10);
  // Rien ne bouge à l'écran quand la 3D est en pause ou absente : la boucle
  // d'interface peut s'endormir entre deux gestes (voir lib/boucle.js).
  definirVeille(() => scene.pause || (scene.allumee && !scene.capture && (MOUVEMENT_REDUIT || scene.secours)));
}

/** Courbe d'allumage adoucie (0 → 1), pour l'interface. */
export const allumageAdouci = () => sortieCubique(scene.allumage);
