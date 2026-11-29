#!/usr/bin/env node
'use strict';
// -----------------------------------------------------------------------------
// TEST DE FUMÉE — parcourt le site CONSTRUIT (dist/) dans un vrai navigateur.
//
//   npm run build && npm run test:smoke
//
// Le site est servi depuis un sous-dossier (/perso/vitrine/), comme sur GitHub
// Pages : tout doit fonctionner en chemins relatifs. Les démos sont hébergées
// ailleurs : elles sont remplacées par une page factice, pour un test qui ne
// dépend pas du réseau.
//
// Scénarios : préchargeur puis héros · défilement de bout en bout · bac à sable
// (gabarits, rotation, QR code, piège à focus, historique, commande, formulaire
// prérempli) · lien direct #demo= · adresse mal encodée et ancre de section au
// chargement · mobile 390 px · mouvement réduit · formules Éco et Premium
// (filtre du showroom, formulaire prérempli, aucun montant inventé) ·
// préréglage halo · repli sans WebGL. Dans tous les cas : aucune erreur dans la
// console, aucune requête en échec, aucune requête externe au chargement.
//
// Variables d'environnement (toutes facultatives) :
//   SMOKE_SEULEMENT=bac,mobile   ne lance que certains scénarios
//   SMOKE_URL=https://…/         teste une adresse déjà en ligne au lieu de dist/
//   SMOKE_PORT=9090              port du serveur local
//   SMOKE_CAPTURES=dossier       enregistre une capture à chaque étape clé
//   SMOKE_GPU=1                  utilise la carte graphique (par défaut : rendu
//                                logiciel, plus lent mais identique partout)
// -----------------------------------------------------------------------------
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright est introuvable. Lancez `npm install`, puis `npx playwright install chromium`.');
  process.exit(2);
}

const RACINE = path.resolve(__dirname, '..', 'dist');
const PREFIXE = '/perso/vitrine/';
const CAPTURES = process.env.SMOKE_CAPTURES ? path.resolve(process.env.SMOKE_CAPTURES) : null;
const SEULEMENT = (process.env.SMOKE_SEULEMENT || '').split(',').map((nom) => nom.trim()).filter(Boolean);
const DELAI = 120000; // le rendu logiciel est lent : délais larges

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
};

const DEMO_FACTICE = `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Démo factice</title></head>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#101014;color:#f5f2ec;font:16px/1.5 system-ui,sans-serif">
<main style="text-align:center"><h1>Démo factice</h1><p>Page de remplacement du test de fumée.</p><a href="#haut">Un lien</a></main>
</body></html>`;

// --- Serveur local ---------------------------------------------------------------------

function servir(port) {
  const serveur = http.createServer((requete, reponse) => {
    const chemin = decodeURIComponent(new URL(requete.url, 'http://localhost').pathname);
    if (!chemin.startsWith(PREFIXE)) {
      reponse.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      reponse.end('Le site est servi sous ' + PREFIXE);
      return;
    }
    let fichier = path.join(RACINE, chemin.slice(PREFIXE.length));
    if (!fichier.startsWith(RACINE)) {
      reponse.writeHead(403);
      reponse.end();
      return;
    }
    if (fs.existsSync(fichier) && fs.statSync(fichier).isDirectory()) fichier = path.join(fichier, 'index.html');
    if (!fs.existsSync(fichier)) {
      reponse.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      reponse.end('Introuvable');
      return;
    }
    reponse.writeHead(200, { 'Content-Type': TYPES[path.extname(fichier)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    if (requete.method === 'HEAD') reponse.end();
    else fs.createReadStream(fichier).pipe(reponse);
  });
  return new Promise((resoudre, rejeter) => {
    serveur.once('error', rejeter);
    serveur.listen(port, '127.0.0.1', () => resoudre(serveur));
  });
}

async function demarrerServeur() {
  if (!fs.existsSync(path.join(RACINE, 'index.html'))) {
    console.error('dist/index.html est introuvable : lancez d’abord `npm run build`.');
    process.exit(2);
  }
  const premier = Number(process.env.SMOKE_PORT) || 9090;
  for (let port = premier; port < premier + 10; port += 1) {
    try {
      const serveur = await servir(port);
      return { serveur, base: `http://localhost:${port}${PREFIXE}` };
    } catch (erreur) {
      if (erreur.code !== 'EADDRINUSE') throw erreur;
    }
  }
  throw new Error(`Aucun port libre entre ${premier} et ${premier + 9}.`);
}

// --- Outils ------------------------------------------------------------------------------

const resultats = [];
let scenarioCourant = null;

/** Note une vérification ; le test continue même si elle échoue. */
function verifier(libelle, condition, detail = '') {
  const reussi = !!condition;
  scenarioCourant.verifications.push({ libelle, reussi, detail });
  console.log(`   ${reussi ? '✔' : '✘'} ${libelle}${!reussi && detail ? ` — ${detail}` : ''}`);
  return reussi;
}

const BRUIT = /ReadPixels|GPU stall|GroupMarkerNotSet|Automatic fallback to software WebGL|software rendering/i;

/** Ouvre une page et consigne tout ce qui ne devrait pas arriver. */
async function ouvrir(navigateur, base, { vue = { width: 1440, height: 900 }, mobile = false, reduit = false, params = 'qualite=basse', ancre = '' } = {}) {
  const origine = new URL(base).origin;
  const contexte = await navigateur.newContext({
    viewport: vue,
    deviceScaleFactor: 1,
    isMobile: mobile,
    hasTouch: mobile,
    reducedMotion: reduit ? 'reduce' : 'no-preference',
    locale: 'fr-FR',
  });
  const journal = { erreurs: [], echecs: [], externes: [], demos: [], interaction: false };

  // Tout ce qui sort de l'origine du site (les démos) reçoit une page factice.
  await contexte.route(
    (url) => url.protocol.startsWith('http') && url.origin !== origine,
    (route) => {
      const requete = route.request();
      (journal.interaction ? journal.demos : journal.externes).push(requete.url());
      const type = requete.resourceType();
      if (type === 'document') return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: DEMO_FACTICE });
      if (type === 'media') return route.fulfill({ status: 200, contentType: 'video/mp4', body: '' });
      return route.fulfill({ status: 200, contentType: 'text/plain', body: '' });
    },
  );

  const page = await contexte.newPage();
  page.on('console', (message) => {
    if (message.type() === 'error' && !BRUIT.test(message.text())) journal.erreurs.push(`console : ${message.text()}`.slice(0, 400));
  });
  page.on('pageerror', (erreur) => journal.erreurs.push(`exception : ${String(erreur.stack || erreur)}`.slice(0, 600)));
  page.on('response', (reponse) => {
    if (reponse.status() >= 400) journal.echecs.push(`${reponse.status()} ${reponse.url()}`);
  });
  page.on('requestfailed', (requete) => {
    const raison = requete.failure()?.errorText || '';
    // Une vidéo d'aperçu interrompue quand le pointeur quitte la carte n'est pas un échec.
    if (/ERR_ABORTED/.test(raison)) return;
    journal.echecs.push(`échec ${requete.url()} ${raison}`);
  });

  const adresse = `${base}${params ? `?${params}` : ''}${ancre}`;
  await page.goto(adresse, { waitUntil: 'commit', timeout: DELAI });
  return { page, contexte, journal, adresse };
}

const etat = (page) =>
  page.evaluate(() => {
    const s = window.__vitrine;
    return {
      chapitre: s?.chapitre,
      allumee: !!s?.allumee,
      pause: !!s?.pause,
      images: s?.images ?? 0,
      pret: !!s?.pret,
      y: Math.round(window.scrollY),
      max: Math.round(document.documentElement.scrollHeight - window.innerHeight),
      debord: document.documentElement.scrollWidth - window.innerWidth,
      fond: document.querySelector('[data-fond]')?.dataset.fond,
      diagnostic: s?.diagnostic,
    };
  });

/** Attend la fin du préchargement : trou noir allumé, préchargeur retiré, titre révélé. */
async function attendreHeros(page) {
  await page.waitForFunction(() => window.__vitrine?.allumee === true, null, { timeout: DELAI, polling: 200 });
  await page.waitForFunction(() => !document.querySelector('.prechargeur'), null, { timeout: DELAI, polling: 200 });
  await page.waitForFunction(
    () => {
      // Les mots du titre montent derrière un masque : révélé = plus de décalage.
      const mot = document.querySelector('h1 .mot__interieur');
      if (!mot) return false;
      const transformation = getComputedStyle(mot).transform;
      return transformation === 'none' || Math.abs(new DOMMatrixReadOnly(transformation).m42) < 2;
    },
    null,
    { timeout: DELAI, polling: 200 },
  );
}

async function capturer(page, nom) {
  if (!CAPTURES) return;
  fs.mkdirSync(CAPTURES, { recursive: true });
  await page.screenshot({ path: path.join(CAPTURES, `${nom}.png`) }).catch(() => {});
}

/** Le cadre (iframe) de la démo ouverte dans le bac à sable. */
async function cadreDemo(page) {
  await page.waitForSelector('[role="dialog"] iframe', { timeout: DELAI });
  await page.waitForSelector('.bac__etat[data-etat="pret"]', { timeout: DELAI });
  const poignee = await page.$('[role="dialog"] iframe');
  return poignee.contentFrame();
}

const tailleCadre = async (page) => {
  const cadre = await (await page.$('[role="dialog"] iframe')).contentFrame();
  return cadre.evaluate(() => ({ l: window.innerWidth, h: window.innerHeight }));
};

/** Vérifications communes à la fin de chaque scénario. */
function bilan(journal, { demosAuChargement = false } = {}) {
  verifier('aucune erreur dans la console', journal.erreurs.length === 0, journal.erreurs.slice(0, 4).join(' | '));
  verifier('aucune requête en échec', journal.echecs.length === 0, journal.echecs.slice(0, 4).join(' | '));
  if (!demosAuChargement) verifier('aucune requête externe au chargement', journal.externes.length === 0, journal.externes.slice(0, 4).join(' | '));
}

// --- Scénarios ---------------------------------------------------------------------------

const SCENARIOS = {
  /** Préchargeur, allumage, héros, puis défilement à la molette jusqu'en bas de page. */
  async parcours(navigateur, base) {
    const { page, contexte, journal } = await ouvrir(navigateur, base);
    await page.waitForSelector('.prechargeur', { timeout: DELAI });
    const compteur = (await page.textContent('.prechargeur__compteur')) || '';
    verifier('le préchargeur affiche un compteur', /^\d{3}\s*%$/.test(compteur.trim()), `« ${compteur} »`);
    await capturer(page, 'parcours-1-prechargeur');
    await attendreHeros(page);
    const depart = await etat(page);
    verifier('le trou noir est allumé, le préchargeur retiré', depart.allumee);
    verifier('le titre du héros est révélé', /\S/.test((await page.textContent('h1')) || ''));
    verifier('le fond 3D (WebGL) est actif', depart.fond === 'webgl', `fond : ${depart.fond}`);
    verifier('la scène 3D rend des images', depart.images > 0, `${depart.images} image(s)`);
    verifier('l’en-tête est affiché', await page.locator('.entete__logo').isVisible());
    await capturer(page, 'parcours-2-heros');

    // Défilement à la molette, pour passer par le défilement fluide.
    const attendus = await page.evaluate(() => [...document.querySelectorAll('[data-chapitre]')].map((section) => section.dataset.chapitre));
    const vus = [depart.chapitre];
    let debord = 0;
    let dernier = depart;
    await page.mouse.move(6, 420);
    for (let pas = 0; pas < 600; pas += 1) {
      await page.mouse.wheel(0, 520);
      await page.waitForTimeout(140);
      dernier = await etat(page);
      if (vus[vus.length - 1] !== dernier.chapitre) vus.push(dernier.chapitre);
      debord = Math.max(debord, dernier.debord);
      if (dernier.y >= dernier.max - 2) break;
    }
    journal.interaction = true;
    verifier('le défilement atteint le bas de la page', dernier.y >= dernier.max - 2, `${dernier.y} / ${dernier.max} px`);
    verifier(`les chapitres se suivent dans l’ordre (${attendus.join(' → ')})`, vus.join(',') === attendus.join(','), `vus : ${vus.join(' → ')}`);
    verifier('aucun débordement horizontal', debord <= 0, `${debord} px`);
    verifier('le pied de page est visible', await page.locator('footer').isVisible());
    await capturer(page, 'parcours-3-bas-de-page');

    // Retour en haut par le lien du pied de page : le focus suit.
    await page.locator('footer a[href="#hero"]').last().click();
    await page.waitForFunction(() => window.scrollY < 4, null, { timeout: DELAI, polling: 200 });
    verifier('le lien « Haut de page » remonte et déplace le focus', await page.evaluate(() => document.activeElement?.id === 'hero'));
    bilan(journal);
    await contexte.close();
  },

  /** Bac à sable : ouverture, gabarits, rotation, QR code, clavier, commande, formulaire. */
  async bac(navigateur, base) {
    const { page, contexte, journal } = await ouvrir(navigateur, base);
    await attendreHeros(page);
    verifier('aucune requête externe avant la première interaction', journal.externes.length === 0, journal.externes.slice(0, 3).join(' | '));
    journal.interaction = true;

    await page.locator('.entete__nav a[href="#showroom"]').click();
    await page.waitForFunction(() => window.__vitrine.chapitre === 'showroom', null, { timeout: DELAI, polling: 200 });
    const carte = page.locator('.phare__carte').first();
    await carte.scrollIntoViewIfNeeded();
    const nomCarte = ((await carte.locator('.phare__nom').textContent()) || '').trim();
    const longueurAvant = await page.evaluate(() => history.length);
    await carte.click();

    const fenetre = page.locator('[role="dialog"]');
    await fenetre.waitFor({ timeout: DELAI });
    const cadre = await cadreDemo(page);
    const ancre = await page.evaluate(() => window.location.hash);
    verifier('la démo s’ouvre dans le bac à sable', /^#demo=.+/.test(ancre), ancre);
    verifier('le titre de la fenêtre est le nom de la démo', ((await fenetre.locator('h2').textContent()) || '').trim() === nomCarte, nomCarte);
    verifier('la démo est chargée dans le cadre', (await cadre.title()).length > 0);
    // Démo sur une autre origine (cas du test) : « Page affichée en … » ; même origine : « Chargée en … ».
    verifier('le temps de chargement mesuré est affiché', /(Chargée|Page affichée) en \d/.test((await page.textContent('.bac__etat')) || ''));
    verifier('sans score renseigné, les jauges indiquent un objectif', (await page.locator('.bac__panneau .mesures__objectif').count()) > 0 || (await page.locator('.bac__panneau .jauge[data-mesure="true"]').count()) > 0);
    const ouvert = await etat(page);
    verifier('la scène 3D est en pause derrière la démo', ouvert.pause);
    verifier('le reste de la page est inerte', await page.evaluate(() => document.getElementById('page').hasAttribute('inert')));
    await capturer(page, 'bac-1-ordinateur');

    // Gabarits : la démo est rendue à sa vraie largeur.
    let taille = await tailleCadre(page);
    verifier('gabarit Ordinateur : démo rendue à 1440 px', taille.l === 1440, `${taille.l} px`);
    await page.getByRole('button', { name: /^Tablette/ }).click();
    await page.waitForTimeout(900);
    taille = await tailleCadre(page);
    verifier('gabarit Tablette : démo rendue à 768 px', taille.l === 768, `${taille.l} px`);
    verifier('le gabarit actif est signalé (aria-pressed)', (await page.getByRole('button', { name: /^Tablette/ }).getAttribute('aria-pressed')) === 'true');
    await capturer(page, 'bac-2-tablette');
    await page.getByRole('button', { name: /^Mobile/ }).click();
    await page.waitForTimeout(900);
    taille = await tailleCadre(page);
    verifier('gabarit Mobile : démo rendue à 393 px', taille.l === 393, `${taille.l} px`);
    await capturer(page, 'bac-3-mobile');
    await page.getByRole('button', { name: /Pivoter/ }).click();
    await page.waitForTimeout(900);
    taille = await tailleCadre(page);
    verifier('rotation : le mobile passe en paysage', taille.l > taille.h, `${taille.l} × ${taille.h}`);
    await page.keyboard.press('1');
    await page.waitForTimeout(900);
    taille = await tailleCadre(page);
    verifier('touche 1 : retour au gabarit Ordinateur', taille.l === 1440, `${taille.l} px`);

    // QR code, puis piège à focus.
    await page.getByRole('button', { name: /QR code/ }).click();
    verifier('le QR code s’affiche', await page.locator('.bac__volet svg[role="img"]').isVisible());
    await capturer(page, 'bac-4-qr-code');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
    verifier('Échap referme d’abord le volet, pas la démo', (await page.locator('.bac__volet').count()) === 0 && (await fenetre.count()) === 1);
    await page.locator('[role="dialog"] header button').last().focus();
    let dehors = 0;
    for (let i = 0; i < 24; i += 1) {
      await page.keyboard.press('Tab');
      if (!(await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]')))) dehors += 1;
    }
    verifier('la tabulation reste dans la fenêtre (piège à focus)', dehors === 0, `${dehors} sortie(s)`);

    // Fermeture : Échap, puis bouton « précédent » du navigateur.
    await page.keyboard.press('Escape');
    await fenetre.waitFor({ state: 'detached', timeout: DELAI });
    const ferme = await etat(page);
    verifier('Échap referme la démo et relance la scène', !ferme.pause && !(await page.evaluate(() => window.location.hash)).startsWith('#demo='));
    verifier('la page redevient utilisable', await page.evaluate(() => !document.getElementById('page').hasAttribute('inert')));
    verifier('le focus revient sur la carte', await page.evaluate(() => document.activeElement?.classList.contains('phare__carte')));

    // Historique : la fermeture revient à l'entrée d'avant l'ouverture, au lieu d'en empiler une.
    const historique = await page.evaluate(() => ({ longueur: history.length, ancre: location.hash }));
    verifier('fermer la démo n’ajoute pas d’entrée à l’historique', historique.longueur === longueurAvant + 1, `${longueurAvant} → ${historique.longueur}`);
    await page.goBack();
    await page.waitForTimeout(900);
    verifier('« précédent » après la fermeture ne rouvre pas la démo', (await fenetre.count()) === 0 && !(await page.evaluate(() => window.location.hash)).startsWith('#demo='), await page.evaluate(() => window.location.hash));
    await carte.click();
    await fenetre.waitFor({ timeout: DELAI });
    await page.goBack();
    await fenetre.waitFor({ state: 'detached', timeout: DELAI });
    verifier('le bouton « précédent » du navigateur referme la démo', true);

    // « Commander une architecture similaire » : formulaire prérempli.
    await carte.click();
    await cadreDemo(page);
    const identifiant = decodeURIComponent((await page.evaluate(() => window.location.hash)).replace('#demo=', ''));
    await page.getByRole('button', { name: /Commander une architecture similaire/ }).click();
    await fenetre.waitFor({ state: 'detached', timeout: DELAI });
    await page.waitForFunction(
      () => {
        const cadre = document.getElementById('formulaire')?.getBoundingClientRect();
        return cadre && cadre.top < window.innerHeight * 0.6 && cadre.bottom > window.innerHeight * 0.4 && window.__vitrine.chapitre === 'contact';
      },
      null,
      { timeout: DELAI, polling: 200 },
    );
    verifier('la page descend jusqu’au formulaire de contact', true);
    verifier('le formulaire est prérempli avec la démo', (await page.locator('#formulaire select[name="demo"]').inputValue()) === identifiant, identifiant);
    verifier('le message est amorcé avec le nom de la démo', ((await page.locator('#formulaire textarea[name="message"]').inputValue()) || '').includes(nomCarte));
    verifier('la démo choisie est rappelée au-dessus des champs', await page.locator('.formulaire__demo').isVisible());
    await capturer(page, 'bac-5-formulaire-prerempli');

    // Validation, puis envoi (point d'envoi s'il est défini, sinon e-mail prérempli).
    const formulaire = page.locator('#formulaire form');
    const action = await formulaire.getAttribute('action');
    if (action) await page.route((url) => url.pathname === new URL(action, page.url()).pathname, (route) => (route.request().method() === 'POST' ? route.fulfill({ status: 200, contentType: 'application/json', body: '{}' }) : route.continue()));
    await formulaire.locator('button[type="submit"]').click();
    verifier('les champs obligatoires vides sont signalés', (await page.locator('#formulaire .champ__erreur').count()) >= 2);
    verifier('le focus va au premier champ en erreur', await page.evaluate(() => document.activeElement?.id === 'contact-nom'));
    await page.locator('#contact-nom').fill('Test de fumée');
    await page.locator('#formulaire input[name="email"]').fill('test@example.com');
    await formulaire.locator('button[type="submit"]').click();
    const confirmation = page.locator('.formulaire__confirmation h3');
    await confirmation.waitFor({ timeout: DELAI });
    const titre = ((await confirmation.textContent()) || '').trim();
    verifier(`un message de confirmation s’affiche (« ${titre} »)`, action ? titre === 'Message envoyé.' : titre === 'Votre message est prêt.');
    await capturer(page, 'bac-6-confirmation');
    bilan(journal, { demosAuChargement: true });
    await contexte.close();
  },

  /** Lien direct #demo=<identifiant> : le site s'ouvre sur la démo. */
  async direct(navigateur, base) {
    const depart = Date.now();
    const { page, contexte, journal } = await ouvrir(navigateur, base, { ancre: '#demo=aurele' });
    const fenetre = page.locator('[role="dialog"]');
    await fenetre.waitFor({ timeout: DELAI });
    await cadreDemo(page);
    const duree = (Date.now() - depart) / 1000;
    verifier('le lien direct ouvre la démo', ((await fenetre.locator('h2').textContent()) || '').trim() === 'Aurèle');
    verifier('la démo passe devant le préchargeur', await page.evaluate(() => !document.querySelector('.prechargeur') || document.querySelector('.prechargeur').dataset.efface === 'true'));
    console.log(`     (démo affichée et chargée en ${duree.toFixed(1)} s)`);
    await capturer(page, 'direct-1-demo');
    journal.interaction = true;
    const longueurAvant = await page.evaluate(() => history.length);
    await page.keyboard.press('Escape');
    await fenetre.waitFor({ state: 'detached', timeout: DELAI });
    await attendreHeros(page);
    verifier('fermer une démo ouverte par lien direct n’ajoute pas d’entrée à l’historique', (await page.evaluate(() => history.length)) === longueurAvant && (await page.evaluate(() => window.location.hash)) === '');
    verifier('à la fermeture, le site est là : trou noir allumé, héros révélé', (await etat(page)).allumee);
    await capturer(page, 'direct-2-site');
    await page.evaluate(() => {
      window.location.hash = '#demo=identifiant-inconnu';
    });
    await page.waitForTimeout(600);
    verifier('un identifiant inconnu n’ouvre rien', (await fenetre.count()) === 0);
    bilan(journal, { demosAuChargement: true });
    await contexte.close();
  },

  /** Adresses : lien #demo= mal encodé, ancre de section au chargement (bureau et mouvement réduit). */
  async adresse(navigateur, base) {
    // Lien mal encodé : le site s'ouvre normalement, sans démo.
    const mal = await ouvrir(navigateur, base, { ancre: '#demo=caf%C3' });
    await attendreHeros(mal.page);
    verifier('un lien #demo= mal encodé ouvre le site normalement', (await mal.page.locator('[role="dialog"]').count()) === 0 && (await etat(mal.page)).allumee);
    // En cours de visite, une adresse abîmée ne fait pas disparaître la page.
    await mal.page.evaluate(() => {
      window.location.hash = '#demo=%';
    });
    await mal.page.waitForTimeout(800);
    verifier('taper « #demo=% » ne vide pas la page', await mal.page.evaluate(() => !!document.querySelector('#contenu h1') && !document.querySelector('.limite-erreur')));
    bilan(mal.journal);
    await mal.contexte.close();

    // Ancre de section : le site s'ouvre sur la section, le focus y est placé.
    for (const [libelle, options, section] of [
      ['bureau', {}, 'contact'],
      ['mouvement réduit', { reduit: true, params: 'qualite=basse&mouvement=reduit' }, 'methode'],
    ]) {
      const { page, contexte, journal } = await ouvrir(navigateur, base, { ...options, ancre: `#${section}` });
      await attendreHeros(page);
      await page.waitForFunction((id) => window.__vitrine.chapitre === id, section, { timeout: DELAI, polling: 200 }).catch(() => {});
      const arrivee = await page.evaluate((id) => ({
        chapitre: window.__vitrine.chapitre,
        haut: Math.round(document.getElementById(id).getBoundingClientRect().top),
        focus: document.activeElement?.id,
      }), section);
      verifier(`#${section} au chargement (${libelle}) : la page s’ouvre sur la section`, arrivee.chapitre === section && Math.abs(arrivee.haut) <= 4, JSON.stringify(arrivee));
      verifier(`#${section} au chargement (${libelle}) : le focus est sur la section`, arrivee.focus === section, arrivee.focus);
      await capturer(page, `adresse-${section}`);
      bilan(journal);
      await contexte.close();
    }
  },

  /** Mobile 390 px : héros, menu, absence de débordement, bac à sable en gabarit mobile. */
  async mobile(navigateur, base) {
    const { page, contexte, journal } = await ouvrir(navigateur, base, { vue: { width: 390, height: 844 }, mobile: true });
    await attendreHeros(page);
    verifier('aucune requête externe au chargement', journal.externes.length === 0, journal.externes.slice(0, 3).join(' | '));
    journal.interaction = true;
    verifier('pas de curseur personnalisé sur écran tactile', (await page.locator('.curseur').count()) === 0);
    await capturer(page, 'mobile-1-heros');

    // Menu mobile.
    await page.locator('.entete__menu').tap();
    await page.locator('#menu-mobile').waitFor({ timeout: DELAI });
    verifier('le menu s’ouvre, le reste de la page devient inerte', await page.evaluate(() => document.getElementById('contenu').hasAttribute('inert')));
    await capturer(page, 'mobile-2-menu');
    await page.locator('#menu-mobile a[href="#methode"]').tap();
    await page.waitForFunction(() => window.__vitrine.chapitre === 'methode' && !document.getElementById('menu-mobile'), null, { timeout: DELAI, polling: 200 });
    verifier('un lien du menu mène à sa section et referme le menu', await page.evaluate(() => !document.getElementById('contenu').hasAttribute('inert')));

    // Débordement horizontal à plusieurs hauteurs de page.
    let debord = 0;
    for (const part of [0, 0.12, 0.25, 0.4, 0.55, 0.7, 0.85, 1]) {
      await page.evaluate((p) => window.scrollTo(0, (document.documentElement.scrollHeight - window.innerHeight) * p), part);
      await page.waitForTimeout(350);
      debord = Math.max(debord, (await etat(page)).debord);
    }
    verifier('aucun débordement horizontal', debord <= 0, `${debord} px`);
    await capturer(page, 'mobile-3-bas-de-page');

    // Bac à sable : gabarit mobile par défaut.
    const carte = page.locator('.phare__carte').first();
    await carte.scrollIntoViewIfNeeded();
    await carte.tap();
    await cadreDemo(page);
    verifier('sur téléphone, la démo s’ouvre en gabarit Mobile', (await page.getByRole('button', { name: /^Mobile/ }).getAttribute('aria-pressed')) === 'true');
    const taille = await tailleCadre(page);
    verifier('démo rendue à 393 px', taille.l === 393, `${taille.l} px`);
    await capturer(page, 'mobile-4-bac');
    await page.locator('[role="dialog"] header button').last().tap();
    await page.locator('[role="dialog"]').waitFor({ state: 'detached', timeout: DELAI });
    verifier('le bouton Fermer referme la démo', true);
    bilan(journal, { demosAuChargement: true });
    await contexte.close();
  },

  /** prefers-reduced-motion : image fixe, défilement natif, tout le contenu lisible. */
  async reduit(navigateur, base) {
    const { page, contexte, journal } = await ouvrir(navigateur, base, { reduit: true });
    await attendreHeros(page);
    verifier('le mode « mouvement réduit » est actif', await page.evaluate(() => document.documentElement.classList.contains('mouvement-reduit')));
    await page.waitForFunction(() => window.__vitrine.pret === true, null, { timeout: DELAI, polling: 200 });
    await page.waitForTimeout(1500);
    const avant = (await etat(page)).images;
    await page.waitForTimeout(2000);
    const apres = (await etat(page)).images;
    verifier('la scène est une image fixe (plus aucun rendu en continu)', apres - avant <= 1, `${apres - avant} image(s) en 2 s`);
    await page.evaluate(() => window.scrollTo(0, 1800));
    await page.waitForTimeout(250);
    verifier('le défilement est natif (sans inertie)', (await etat(page)).y === 1800);
    verifier('les quatre étapes de la méthode sont affichées l’une sous l’autre', (await page.locator('#methode .etape').count()) === 4);
    await page.evaluate(() => document.getElementById('methode').scrollIntoView());
    await page.waitForTimeout(600);
    await capturer(page, 'reduit-1-methode');
    bilan(journal);
    await contexte.close();
  },

  /** Section Formules (Éco et Premium) : contenus, filtre du showroom, formulaire prérempli, aucun prix inventé. */
  async formules(navigateur, base) {
    const { page, contexte, journal } = await ouvrir(navigateur, base);
    await attendreHeros(page);
    journal.interaction = true;
    const infos = await page.evaluate(() => {
      const section = document.getElementById('formules');
      const texte = (section?.textContent || '').replace(/[\u00a0\u202f]/g, ' ');
      const tete = [document.title, ...[...document.querySelectorAll('meta[content]')].map((meta) => meta.content), ...[...document.querySelectorAll('script[type="application/ld+json"]')].map((script) => script.textContent)].join(' ');
      return {
        texte,
        offres: [...document.querySelectorAll('#formules .offre')].map((offre) => offre.dataset.offre),
        page: (document.body.textContent + ' ' + tete).replace(/[\u00a0\u202f]/g, ' '),
        sections: document.querySelectorAll('[data-chapitre="formules"]').length,
        options: [...document.querySelectorAll('#formulaire select[name="formule"] option')].map((option) => option.value).filter(Boolean),
      };
    });
    verifier('une seule section Formules, avec les cartes Éco et Premium', infos.sections === 1 && infos.offres.join(',') === 'eco,premium', infos.offres.join(','));
    verifier('la formule Éco annonce une mise en ligne en 24 h, garantie', /24 h, garanti/.test(infos.texte));
    verifier('la formule Premium détaille le film, la 3D et l’assistant', ['Tout ce que contient la formule Éco', 'défilement', '3D', 'assistant'].every((mot) => infos.texte.includes(mot)));
    verifier('aucun prix affiché : les champs « prix » sont vides, rien n’est inventé (page et en-tête)', !/€/.test(infos.page));
    verifier('le formulaire propose « Formule : Éco / Premium / Je ne sais pas encore »', infos.options.join(',') === 'Éco,Premium,Je ne sais pas encore', infos.options.join(','));
    await page.evaluate(() => document.getElementById('formules').scrollIntoView());
    await page.waitForTimeout(1500);
    await capturer(page, 'formules-1-section');

    // « Voir les démos Éco » : la collection du showroom ne montre que l'Éco.
    await page.locator('#formules .offre[data-offre="eco"] button.bouton-ligne').click();
    await page.waitForFunction(() => window.__vitrine.chapitre === 'showroom' && document.querySelector('.segments__choix[aria-pressed="true"]')?.textContent.includes('Éco'), null, { timeout: DELAI, polling: 200 });
    // Les cartes retirées s'effacent en fondu avant de quitter la page.
    await page.waitForFunction(() => [...document.querySelectorAll('.collection .carte-demo')].every((carte) => carte.dataset.formule === 'eco'), null, { timeout: 15000, polling: 200 }).catch(() => {});
    const cartes = await page.evaluate(() => [...document.querySelectorAll('.collection .carte-demo')].map((carte) => carte.dataset.formule));
    verifier('« Voir les démos Éco » filtre la collection sur l’Éco', cartes.length > 0 && cartes.every((formule) => formule === 'eco'), `${cartes.length} carte(s) : ${[...new Set(cartes)].join(',')}`);
    await capturer(page, 'formules-2-filtre');

    // « Choisir la formule Premium » : le formulaire de contact est prérempli.
    await page.evaluate(() => document.getElementById('formules').scrollIntoView());
    await page.waitForTimeout(800);
    await page.locator('#formules .offre[data-offre="premium"] a[href="#contact"]').click();
    await page.waitForFunction(() => window.__vitrine.chapitre === 'contact', null, { timeout: DELAI, polling: 200 });
    verifier('« Choisir la formule Premium » préremplit la formule', (await page.locator('#formulaire select[name="formule"]').inputValue()) === 'Premium');
    verifier('le message est amorcé avec la formule', ((await page.locator('#formulaire textarea[name="message"]').inputValue()) || '').includes('Premium'));
    await capturer(page, 'formules-3-contact');
    bilan(journal);
    await contexte.close();
  },

  /** Préréglage de marque « halo » : identité, couleurs et section Formules. */
  async halo(navigateur, base) {
    const { page, contexte, journal } = await ouvrir(navigateur, base, { params: 'qualite=basse&marque=halo' });
    await attendreHeros(page);
    const infos = await page.evaluate(() => ({
      marque: document.documentElement.dataset.marque,
      titre: document.title,
      fond: getComputedStyle(document.documentElement).getPropertyValue('--fond').trim().toLowerCase(),
      formules: document.getElementById('formules')?.textContent || '',
      sectionsFormules: document.querySelectorAll('[data-chapitre="formules"]').length,
      offres: document.querySelectorAll('#formules .offre').length,
      logo: document.querySelector('.entete__logo [role="img"]')?.getAttribute('aria-label'),
    }));
    verifier('la marque « halo » est appliquée', infos.marque === 'halo' && /halo/i.test(infos.titre), `${infos.marque} · ${infos.titre}`);
    verifier('la palette Nuit remplace le noir abyssal', infos.fond === '#0e1017', infos.fond);
    verifier('le logo porte le nom Halo', infos.logo === 'Halo', infos.logo);
    verifier('la section Formules existe (Lueur, Éclat, Aura, Orbite)', ['Lueur', 'Éclat', 'Aura', 'Orbite', '349', '690', '1 290', '49'].every((mot) => infos.formules.replace(/ | /g, ' ').includes(mot)));
    verifier('une seule section Formules : la grille interne du préréglage, pas Éco / Premium', infos.sectionsFormules === 1 && infos.offres === 0, `${infos.sectionsFormules} section(s), ${infos.offres} carte(s) Éco / Premium`);
    await capturer(page, 'halo-1-heros');
    await page.evaluate(() => document.getElementById('formules').scrollIntoView());
    await page.waitForTimeout(1500);
    await capturer(page, 'halo-2-formules');
    journal.interaction = true;
    bilan(journal);
    await contexte.close();
  },

  /** Sans WebGL : fond CSS de secours, site entièrement utilisable. */
  async sanswebgl(navigateur, base) {
    const { page, contexte, journal } = await ouvrir(navigateur, base, { params: 'webgl=non' });
    await attendreHeros(page);
    const infos = await etat(page);
    verifier('le fond de secours remplace la scène 3D', infos.fond === 'secours' && (await page.locator('canvas').count()) === 0, `fond : ${infos.fond}`);
    verifier('le héros et ses boutons sont utilisables', await page.getByRole('link', { name: /Explorer le Showroom/ }).isVisible());
    await capturer(page, 'sanswebgl-1-heros');
    journal.interaction = true;
    await page.getByRole('button', { name: /Tester une démo en live/ }).click();
    await cadreDemo(page);
    verifier('le bac à sable s’ouvre', true);
    bilan(journal, { demosAuChargement: true });
    await contexte.close();
  },
};

const TITRES = {
  parcours: 'Préchargeur, héros, défilement de bout en bout',
  bac: 'Bac à sable, commande et formulaire',
  direct: 'Lien direct #demo=',
  adresse: 'Adresses abîmées et ancres de section',
  mobile: 'Mobile 390 px',
  reduit: 'Mouvement réduit',
  formules: 'Formules Éco et Premium',
  halo: 'Préréglage halo',
  sanswebgl: 'Repli sans WebGL',
};

// --- Lancement ---------------------------------------------------------------------------

(async () => {
  const inconnus = SEULEMENT.filter((nom) => !SCENARIOS[nom]);
  if (inconnus.length) {
    console.error(`Scénario inconnu : ${inconnus.join(', ')}. Disponibles : ${Object.keys(SCENARIOS).join(', ')}.`);
    process.exit(2);
  }

  let serveur = null;
  let base = process.env.SMOKE_URL;
  if (base) {
    if (!base.endsWith('/')) base += '/';
  } else {
    ({ serveur, base } = await demarrerServeur());
  }
  console.log(`Test de fumée — ${base}\n`);

  const options = process.env.SMOKE_GPU ? [] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
  const navigateur = await chromium.launch({ args: options });
  const debut = Date.now();

  for (const [nom, scenario] of Object.entries(SCENARIOS)) {
    if (SEULEMENT.length && !SEULEMENT.includes(nom)) continue;
    scenarioCourant = { nom, verifications: [] };
    resultats.push(scenarioCourant);
    const depart = Date.now();
    console.log(`▸ ${TITRES[nom]}`);
    try {
      await scenario(navigateur, base);
    } catch (erreur) {
      verifier('le scénario va jusqu’au bout', false, String(erreur.message || erreur).split('\n')[0].slice(0, 300));
      await Promise.all(navigateur.contexts().map((contexte) => contexte.close().catch(() => {})));
    }
    console.log(`   (${((Date.now() - depart) / 1000).toFixed(0)} s)\n`);
  }

  await navigateur.close();
  serveur?.close();

  const toutes = resultats.flatMap((scenario) => scenario.verifications.map((verification) => ({ ...verification, scenario: scenario.nom })));
  const echecs = toutes.filter((verification) => !verification.reussi);
  console.log(`${toutes.length - echecs.length} vérification(s) réussie(s) sur ${toutes.length}, en ${((Date.now() - debut) / 1000).toFixed(0)} s.`);
  if (echecs.length) {
    console.log('\nÉchecs :');
    for (const echec of echecs) console.log(`  ✘ [${echec.scenario}] ${echec.libelle}${echec.detail ? ` — ${echec.detail}` : ''}`);
    process.exit(1);
  }
  console.log('Tout est en ordre.');
})().catch((erreur) => {
  console.error(erreur);
  process.exit(1);
});
