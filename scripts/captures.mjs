#!/usr/bin/env node
// Captures d'écran de la démo (ordinateur et téléphone) dans docs/captures/.
// Prérequis : npm run demo. Les données affichées sont celles saisies par ce script, en mode démo.
import { spawn } from 'node:child_process';
import { mkdir, rm } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { chromium, devices } from 'playwright';

const OUT = new URL('../docs/captures/', import.meta.url).pathname;
const PORT = 4174, BASE = `http://localhost:${PORT}/`;
const CONSOLE = BASE + readFileSync(new URL('./build-demo.sh', import.meta.url), 'utf8').match(/console-[a-z0-9]{8}/)[0] + '/';
const server = spawn('node', ['tests/e2e/serve.mjs'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 600));
await rm(OUT, { recursive: true, force: true }); await mkdir(OUT, { recursive: true });

// Moteur WebGL logiciel : la visite 3D tourne sans carte graphique (lentement, d'où l'horloge ralentie plus bas).
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const errors = [];
async function session(name, opts) {
  const ctx = await browser.newContext({ locale: 'fr-FR', timezoneId: 'Europe/Paris', ...opts });
  const page = await ctx.newPage();
  // Sans carte graphique, chaque image prend ~100 ms : on ralentit l'horloge vue par la page pour que
  // le garde-fou de la visite ne bascule pas en image fixe pendant les captures.
  await page.addInitScript(() => { const n = performance.now.bind(performance); performance.now = () => n() / 12; });
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${name}: ${m.text()}`); });
  const shot = async (file, wait = 900) => { await page.waitForTimeout(wait); await page.screenshot({ path: `${OUT}${name}-${file}.jpg`, type: 'jpeg', quality: 80 }); };
  return { ctx, page, shot };
}
const tourTo = (page, f) => page.evaluate((f) => { const t = document.querySelector('.tour'); window.scrollTo(0, t.offsetTop + (t.offsetHeight - innerHeight) * f); }, f);

async function vitrine(name, opts, fractions) {
  const { ctx, page, shot } = await session(name, opts);
  await page.goto(BASE); await shot('01-ouverture', 7000);
  let i = 2;
  for (const f of fractions) { await tourTo(page, f); await shot(`${String(i++).padStart(2, '0')}-visite`, 9000); }
  await page.evaluate(() => document.querySelector('#logements').scrollIntoView()); await shot(`${String(i++).padStart(2, '0')}-logements`, 2500);
  await page.evaluate(() => document.querySelector('#reserver').scrollIntoView()); await shot(`${String(i++).padStart(2, '0')}-disponibilites`, 2500);
  await page.goto(BASE + 'logement/?id=villa'); await shot('20-logement', 2200);
  await page.locator('#reserver').scrollIntoViewIfNeeded();
  const days = page.locator('#reserver .days button');
  await days.nth(9).click(); await days.nth(13).click();
  await page.fill('[name=guest_name]', 'Camille Exemple'); await page.fill('[name=guest_email]', 'camille@example.com');
  await page.fill('[name=guest_phone]', '06 00 00 00 00'); await page.check('[name=accept_terms]');
  await shot('21-reservation', 600);
  await page.locator('#reserver form button[type=submit]').click(); await page.waitForURL(/reservation/); await shot('22-suivi', 1200);
  await page.getByRole('button', { name: /Accepter/ }).click(); await page.waitForTimeout(800);
  const link = await page.getByRole('link', { name: /espace séjour/i }).getAttribute('href');
  await page.goto(new URL(link, page.url()).href); await shot('23-espace-sejour', 1500);
  await ctx.close();
}

async function console_(name, opts, mobile) {
  const { ctx, page, shot } = await session(name, opts);
  // Une demande de séjour pour que les écrans ne soient pas vides (saisie par ce script, en démo).
  await page.goto(BASE + 'logement/?id=appartement'); await page.locator('#reserver').scrollIntoViewIfNeeded();
  const days = page.locator('#reserver .days button');
  await days.nth(6).click(); await days.nth(9).click();
  await page.fill('[name=guest_name]', 'Louis Exemple'); await page.fill('[name=guest_email]', 'louis@example.com');
  await page.fill('[name=guest_phone]', '06 00 00 00 00'); await page.fill('[name=message]', 'Arrivée vers 18 h.'); await page.check('[name=accept_terms]');
  await page.locator('#reserver form button[type=submit]').click(); await page.waitForURL(/reservation/);
  await page.goto(CONSOLE); await shot('30-console-connexion', 600);
  await page.fill('input[type=email]', 'demo@console.test'); await page.fill('input[type=password]', 'demonstration');
  await page.getByRole('button', { name: 'Continuer' }).click(); await page.locator('.demo-note', { hasText: 'code actuel' }).waitFor();
  await shot('31-console-double-authentification', 300);
  const code = (await page.locator('.demo-note', { hasText: 'code actuel' }).textContent()).match(/\d{6}/)[0];
  await page.fill('input[name=code]', code); await page.getByRole('button', { name: 'Valider' }).click(); await page.locator('.cal').waitFor();
  const free = page.locator('.cal-row:nth-child(2) button.cell:not([disabled])');
  await free.nth(4).click(); await free.nth(6).click(); await page.fill('dialog textarea[name=note]', 'Entretien piscine');
  await page.getByRole('button', { name: 'Bloquer', exact: true }).click(); await page.waitForTimeout(500);
  await shot('32-console-calendrier');
  await page.goto(CONSOLE + '#/reservations'); await page.locator('tr.click', { hasText: 'Louis Exemple' }).click(); await shot('33-console-fiche-reservation', 500);
  if (!mobile) {
    await page.getByRole('button', { name: 'Accepter', exact: true }).click(); await shot('34-console-confirmation', 400);
    await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
    await page.goto(CONSOLE + '#/logements/villa/prix'); await page.fill('[name=base_price]', '240'); await page.fill('[name=weekend_price]', '280');
    await page.getByRole('button', { name: 'Enregistrer' }).click(); await page.waitForTimeout(400);
    await page.evaluate(() => document.querySelector('.price-strip')?.scrollIntoView({ block: 'center' })); await shot('35-console-prix', 600);
    for (const [k, v] of [['36-console-espace-voyageur', 'logements/villa/voyageur'], ['37-console-calendriers-ical', 'logements/villa/ical'], ['38-console-journal', 'journal']]) {
      await page.goto(CONSOLE + '#/' + v); await shot(k, 700);
    }
  }
  await ctx.close();
}

try {
  await vitrine('ordinateur', { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }, [0.2, 0.37, 0.53, 0.62, 0.76, 0.95]);
  await vitrine('telephone', { ...devices['iPhone 13'] }, [0.2, 0.53, 0.76, 0.95]);
  await console_('ordinateur', { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }, false);
  await console_('telephone', { ...devices['iPhone 13'] }, true);
} finally { await browser.close(); server.kill(); }
console.log(errors.length ? `Erreurs :\n${errors.join('\n')}` : 'Aucune erreur dans les pages.');
