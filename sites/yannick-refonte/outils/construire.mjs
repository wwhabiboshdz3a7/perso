// Écrit les pages de la version de base en HTML statique, à partir de commun/donnees.js.
// Usage : node outils/construire.mjs            (aperçu : pages en noindex)
//         node outils/construire.mjs --prod     (mise en ligne : pages indexables)
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAUT } from '../commun/donnees.js';
import { entete, pied, corpsAccueil, corpsService, corpsContact, corpsMentions, donneesStructurees, DOMAINE, urlService } from '../commun/gabarits.js';
import { corpsImmersif } from '../commun/gabarits-immersif.js';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
const PROD = process.argv.includes('--prod');
const d = DEFAUT, i = d.identite;

function tete({ titre, description, chemin, r, jsonld, css = 'site.css', type = 'website' }) {
  const url = `${DOMAINE}/${chemin}`;
  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${titre}</title>
<meta name="description" content="${description}">
<meta name="robots" content="${PROD ? 'index, follow, max-image-preview:large' : 'noindex, nofollow'}">
<link rel="canonical" href="${url}">
<meta name="author" content="${i.nomComplet}">
<meta name="theme-color" content="#000000">
<meta property="og:type" content="${type}">
<meta property="og:locale" content="fr_FR">
<meta property="og:site_name" content="${i.agence}">
<meta property="og:title" content="${titre}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${DOMAINE}/commun/marque/og-ybsm.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${r}commun/marque/favicon.png" type="image/png">
<link rel="apple-touch-icon" href="${r}studio/icones/icone-180.png">
<link rel="preload" href="${r}commun/fonts/archivo-latin-wdth-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${r}commun/polices.css">
<link rel="stylesheet" href="${r}${css}">
<script type="application/ld+json">${jsonld}</script>
</head>`;
}

function ecrire(chemin, html) {
  const f = join(RACINE, chemin, 'index.html');
  mkdirSync(dirname(f), { recursive: true });
  writeFileSync(f, html);
  console.log('écrit', join(chemin, 'index.html'));
}

const page = (r, courant, corps, page) => `
<body data-page="${page}" data-racine="${r}">
<a class="evitement" href="#contenu">Aller au contenu</a>
<div id="barre"></div>
${entete(d, r, courant)}
<main id="contenu">
${corps}
</main>
${pied(d, r)}
<script type="module" src="${r}site.js"></script>
</body>
</html>
`;

// Accueil
ecrire('', tete({
  titre: `${i.nomComplet}, agent de football licencié FIFA à ${i.ville} | ${i.agence}`,
  description: `${i.nomComplet}, agent de football licencié FIFA à ${i.ville}. Représentation de joueurs, accompagnement de carrière et relations avec les clubs, en France et dans 7 autres pays.`,
  chemin: '', r: '', jsonld: donneesStructurees(d, 'accueil'),
}) + page('', 'accueil', corpsAccueil(d, ''), 'accueil'));


// Propositions de DA : l'accueil avec une feuille de style en plus et le logo adapté au fond.
const PROPOSITIONS = [
  { slug: 'charte', logo: ['mono-noir.png', 'mono-ybsm-marine.png'], grand: ['logo-noir.png', 'logo-ybsm-sombre-1200.png'] },
  { slug: 'terrain', logo: ['mono-noir.png', 'mono-blanc.png'], grand: ['logo-noir.png', 'logo-blanc.png'] },
];
for (const pr of PROPOSITIONS) {
  const r = '../../';
  let html = tete({ titre: `Proposition de DA : ${pr.slug}`, description: 'Proposition de direction artistique.', chemin: '', r, jsonld: '{}' }) + page(r, 'accueil', corpsAccueil(d, r), 'accueil');
  html = html.replace('</head>', `<link rel="stylesheet" href="../${pr.slug}.css">\n</head>`).replace('<meta name="robots" content="index, follow, max-image-preview:large">', '<meta name="robots" content="noindex, nofollow">');
  html = html.split(pr.logo[0]).join(pr.logo[1]).split(pr.grand[0]).join(pr.grand[1]);
  ecrire(`propositions/${pr.slug}`, html);
}

// Services
d.site.services.forEach((s, k) => {
  const r = '../../';
  ecrire(urlService(s), tete({
    titre: `${s.titre} | ${i.nomComplet}, agent de football à ${i.ville}`,
    description: `${s.texte} ${i.nomComplet}, agent de football licencié FIFA à ${i.ville}.`,
    chemin: urlService(s), r, jsonld: donneesStructurees(d, 'service', { service: s, fil: [['Accueil', ''], ['Services', '#services'], [s.titre, urlService(s)]] }),
  }) + page(r, 'services', corpsService(d, k, r), `service-${k}`));
});

// Contact et mentions
ecrire('contact/', tete({
  titre: `Contacter ${i.nomComplet}, agent de football à ${i.ville} | ${i.agence}`,
  description: `Joueurs, familles, clubs : écrivez à ${i.nomComplet}, agent de football licencié FIFA à ${i.ville}. Réponse personnelle.`,
  chemin: 'contact/', r: '../', jsonld: donneesStructurees(d, 'contact', { fil: [['Accueil', ''], ['Contact', 'contact/']] }),
}) + page('../', 'contact', corpsContact(d, '../'), 'contact'));
ecrire('mentions-legales/', tete({
  titre: `Mentions légales | ${i.agence}`, description: `Mentions légales du site de ${i.agence}, ${i.ville}.`,
  chemin: 'mentions-legales/', r: '../', jsonld: donneesStructurees(d, 'mentions'),
}) + page('../', 'mentions', corpsMentions(d, '../'), 'mentions'));

// Version immersive (même contenu, même référencement ; canonique vers l'accueil)
ecrire('immersif/', tete({
  titre: `${i.nomComplet}, agent de football licencié FIFA à ${i.ville} | ${i.agence}`,
  description: `${i.nomComplet}, agent de football licencié FIFA à ${i.ville}. Un agent proche, un réseau ouvert.`,
  chemin: '', r: '../', css: 'immersif/immersif.css', jsonld: donneesStructurees(d, 'accueil'),
}).replace('</head>', '<script type="importmap">{ "imports": { "three": "../vendor/three.module.js" } }</script>\n</head>') + corpsImmersif(d, '../'));

// Plan du site et robots
const pages = ['', ...d.site.services.map(urlService), 'contact/', 'mentions-legales/'];
const jour = new Date().toISOString().slice(0, 10);
writeFileSync(join(RACINE, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map((p) => `  <url><loc>${DOMAINE}/${p}</loc><lastmod>${jour}</lastmod></url>`).join('\n')}
</urlset>
`);
writeFileSync(join(RACINE, 'robots.txt'), PROD
  ? `User-agent: *\nAllow: /\nDisallow: /studio/\n\nSitemap: ${DOMAINE}/sitemap.xml\n`
  : `# Aperçu : rien n'est indexé tant que le site n'est pas sur ybsm.agency\nUser-agent: *\nDisallow: /\n`);
console.log('écrit sitemap.xml, robots.txt', PROD ? '(production)' : '(aperçu, noindex)');
