// Génère les vignettes du showroom dans `public/apercus/` à partir des médias du
// catalogue de démos, pour que les cartes s'affichent même si les démos sont
// injoignables.
//
//   npm run apercus                         (catalogue cherché à côté du dépôt)
//   DEMOS_DIR=/chemin/vers/sites/demos npm run apercus
//
// Source de chaque vignette :
//   - Éco     : <chemin>/hero.webp
//   - Premium : l'affiche de la boucle vidéo (même nom que le .mp4, en .webp)
// Une démo sans source locale (adresse externe) garde l'image déjà présente.

import { existsSync, mkdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { DEMOS } from '../src/data/demos.js';

const racine = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const candidats = [
  process.env.DEMOS_DIR,
  join(racine, '..', 'perso', 'sites', 'demos'),
  join(racine, '..', 'sites', 'demos'),
  join(racine, 'sites', 'demos'),
].filter(Boolean);
const catalogue = candidats.find((dossier) => existsSync(dossier));

if (!catalogue) {
  console.error('Catalogue de démos introuvable. Indiquez son dossier avec DEMOS_DIR=…');
  process.exit(1);
}

const sortie = join(racine, 'public', 'apercus');
mkdirSync(sortie, { recursive: true });

const LARGEUR = 720; // cartes de la collection
const LARGEUR_PHARE = 1280; // cartes de la grille bento
const RATIO = 16 / 10;

function source(demo) {
  if (!demo.chemin) return null;
  if (demo.formule === 'eco') return join(catalogue, demo.chemin, 'hero.webp');
  if (demo.video) return join(catalogue, demo.video.replace(/\.mp4$/i, '.webp'));
  return null;
}

async function vignette(entree, fichier, largeur, qualite) {
  await sharp(entree)
    .resize({ width: largeur, height: Math.round(largeur / RATIO), fit: 'cover', position: 'attention' })
    .webp({ quality: qualite, effort: 6 })
    .toFile(fichier);
  return statSync(fichier).size;
}

let total = 0;
let nombre = 0;
for (const demo of DEMOS) {
  const entree = source(demo);
  if (!entree || !existsSync(entree)) {
    console.warn(`· ${demo.id} : pas de source locale, vignette inchangée`);
    continue;
  }
  const nom = demo.apercu.replace(/^apercus\//, '');
  total += await vignette(entree, join(sortie, nom), LARGEUR, 64);
  nombre += 1;
  if (demo.phare) {
    total += await vignette(entree, join(sortie, nom.replace(/\.webp$/, '-grand.webp')), LARGEUR_PHARE, 70);
    nombre += 1;
  }
}

console.log(`${nombre} vignettes écrites dans public/apercus/ (${(total / 1024).toFixed(0)} Ko au total).`);
