// Vérifie la logique d'adaptation des paliers de qualité (src/lib/qualite.js)
// avec des cadences d'images simulées. Aucun navigateur nécessaire.
//
//   npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ORDRE, PALIERS, SEUILS, creerRegulateur } from '../src/lib/qualite.js';

const BASSE = ORDRE.indexOf('basse');
const MOYENNE = ORDRE.indexOf('moyenne');
const HAUTE = ORDRE.indexOf('haute');

/** Fait tourner le régulateur à une cadence fixe pendant `secondes` ; retourne le palier atteint. */
function tourner(regulateur, { ips, secondes, indice, plafond = HAUTE, actif = true }) {
  const dt = 1 / ips;
  const changements = [];
  let mesures = 0;
  for (let t = 0; t < secondes; t += dt) {
    const mesure = regulateur.image(dt, { indice, plafond, actif });
    if (!mesure) continue;
    mesures += 1;
    assert.ok(Math.abs(mesure.ips - ips) < 1.5, `cadence mesurée ${mesure.ips} pour ${ips}`);
    if (mesure.indice !== indice) {
      changements.push({ de: ORDRE[indice], vers: ORDRE[mesure.indice], a: Math.round(t) });
      indice = mesure.indice;
    }
  }
  return { indice, changements, mesures };
}

test('les trois paliers sont ordonnés du plus léger au plus riche', () => {
  assert.deepEqual(ORDRE, ['basse', 'moyenne', 'haute']);
  for (let i = 1; i < ORDRE.length; i += 1) {
    const leger = PALIERS[ORDRE[i - 1]];
    const riche = PALIERS[ORDRE[i]];
    assert.ok(leger.particules < riche.particules, 'particules');
    assert.ok(leger.dpr < riche.dpr, 'résolution');
    assert.ok(leger.fluide.grille < riche.fluide.grille, 'grille du fluide');
    assert.ok(leger.fluide.pression <= riche.fluide.pression, 'itérations de pression');
    assert.ok(leger.post.bloom <= riche.post.bloom, 'niveaux de lueur');
    // Marche de rayons du trou noir : plus de pas, plus fins, et plus de pixels.
    assert.ok(leger.lentille.pas < riche.lentille.pas, 'pas de la marche de rayons');
    assert.ok(leger.lentille.finesse > riche.lentille.finesse, 'longueur des pas');
    assert.ok(leger.lentille.echelle < riche.lentille.echelle, 'résolution de la lentille');
  }
  // Le palier le plus riche reste raisonnable pour un portable (60 images/s visées).
  assert.ok(PALIERS.haute.lentille.pas <= 140 && PALIERS.haute.lentille.echelle <= 0.85);
});

test('à 60 images/s, le palier remonte d’un cran après quatre fenêtres', () => {
  const resultat = tourner(creerRegulateur(), { ips: 60, secondes: 30, indice: MOYENNE });
  assert.equal(resultat.indice, HAUTE);
  assert.equal(resultat.changements.length, 1);
  const attendu = SEUILS.repos + SEUILS.fenetre * SEUILS.confirmationsMontee;
  assert.ok(Math.abs(resultat.changements[0].a - attendu) <= 1, `montée vers ${resultat.changements[0].a} s`);
});

test('le palier ne dépasse jamais le plafond', () => {
  const resultat = tourner(creerRegulateur(), { ips: 120, secondes: 60, indice: BASSE, plafond: MOYENNE });
  assert.equal(resultat.indice, MOYENNE);
  assert.equal(resultat.changements.length, 1);
});

test('à 30 images/s, le palier descend après deux fenêtres, jusqu’au plus bas', () => {
  const resultat = tourner(creerRegulateur(), { ips: 30, secondes: 40, indice: HAUTE });
  assert.equal(resultat.indice, BASSE);
  assert.deepEqual(
    resultat.changements.map((changement) => changement.vers),
    ['moyenne', 'basse'],
  );
  const attendu = SEUILS.repos + SEUILS.fenetre * SEUILS.confirmationsDescente;
  assert.ok(Math.abs(resultat.changements[0].a - attendu) <= 1, `descente vers ${resultat.changements[0].a} s`);
});

test('très lent (15 images/s) : descente dès la première fenêtre', () => {
  const resultat = tourner(creerRegulateur(), { ips: 15, secondes: SEUILS.repos + SEUILS.fenetre + 0.5, indice: HAUTE });
  assert.equal(resultat.indice, MOYENNE);
});

test('un palier quitté pour lenteur n’est jamais repris', () => {
  const regulateur = creerRegulateur();
  const lent = tourner(regulateur, { ips: 30, secondes: 9, indice: HAUTE });
  assert.equal(lent.indice, MOYENNE);
  const rapide = tourner(regulateur, { ips: 60, secondes: 60, indice: lent.indice });
  assert.equal(rapide.indice, MOYENNE);
  assert.equal(rapide.changements.length, 0);
});

test('une seule fenêtre lente au milieu d’une cadence fluide ne change rien', () => {
  const regulateur = creerRegulateur();
  let etat = tourner(regulateur, { ips: 60, secondes: 5.1, indice: HAUTE });
  etat = tourner(regulateur, { ips: 35, secondes: 2, indice: etat.indice });
  etat = tourner(regulateur, { ips: 60, secondes: 10, indice: etat.indice });
  assert.equal(etat.indice, HAUTE);
});

test('une image très longue isolée (onglet réveillé) est ignorée', () => {
  const regulateur = creerRegulateur();
  let etat = tourner(regulateur, { ips: 60, secondes: 4, indice: HAUTE });
  assert.equal(regulateur.image(1.5, { indice: etat.indice, plafond: HAUTE }), null);
  etat = tourner(regulateur, { ips: 60, secondes: 10, indice: etat.indice });
  assert.equal(etat.indice, HAUTE);
});

test('palier imposé (adaptation inactive) : la cadence est mesurée, le palier ne bouge pas', () => {
  const resultat = tourner(creerRegulateur(), { ips: 12, secondes: 20, indice: HAUTE, actif: false });
  assert.equal(resultat.indice, HAUTE);
  assert.ok(resultat.mesures >= 5);
});

test('après un changement, la mesure reprend seulement après le temps de repos', () => {
  const regulateur = creerRegulateur();
  const etat = tourner(regulateur, { ips: 15, secondes: SEUILS.repos + SEUILS.fenetre + 0.5, indice: HAUTE });
  assert.equal(etat.indice, MOYENNE);
  const repos = tourner(regulateur, { ips: 15, secondes: SEUILS.repos - 0.5, indice: etat.indice });
  assert.equal(repos.mesures, 0);
});
