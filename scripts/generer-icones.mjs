// Génère l'icône PNG (écran d'accueil iOS) à partir de public/icone.svg.
//   npm run icones
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const racine = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const svg = readFileSync(join(racine, 'public', 'icone.svg'));
// Sur iOS l'icône est déjà arrondie par le système : on la rend sur un fond plein.
await sharp(svg, { density: 600 }).resize(180, 180).flatten({ background: '#030305' }).png({ compressionLevel: 9 }).toFile(join(racine, 'public', 'icone-180.png'));
console.log('public/icone-180.png écrit.');
