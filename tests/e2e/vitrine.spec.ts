import { expect, test } from '@playwright/test';
import { CONSOLE, requestStay, watchErrors } from './helpers.ts';

const PAGES = ['', 'logement/?id=villa', 'mentions-legales/', 'confidentialite/', 'conditions/', 'en/booking/', 'reservation/'];

test('chaque page se charge sans erreur ni débordement horizontal', async ({ page }) => {
  const errors = watchErrors(page);
  for (const p of PAGES) {
    await page.goto(p);
    await page.waitForLoadState('networkidle');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, `débordement sur /${p}`).toBeLessThanOrEqual(1);
  }
  expect(errors).toEqual([]);
});

test('CSP stricte et aucun lien vers la console', async ({ page, request }) => {
  await page.goto('');
  const csp = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content');
  expect(csp).toContain("script-src 'self'");
  expect(csp).not.toContain('unsafe-inline');
  for (const p of PAGES) {
    const html = await (await request.get(p)).text();
    expect(html).not.toContain(CONSOLE.replace('/', ''));
    expect(html).not.toMatch(/href="[^"]*admin/i);
  }
});

test('mouvement réduit : la page reste complète et lisible', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce', locale: 'fr-FR' });
  const page = await ctx.newPage();
  const errors = watchErrors(page);
  await page.goto('http://localhost:4173/');
  await expect(page.locator('h1').first()).toBeVisible();
  expect(errors).toEqual([]);
  await ctx.close();
});

test('cinquante clics : une seule demande enregistrée', async ({ page }, info) => {
  test.skip(info.project.name !== 'ordinateur', 'parcours de réservation testé sur ordinateur');
  await page.goto('logement/?id=villa');
  await page.locator('#reserver').scrollIntoViewIfNeeded();
  const days = page.locator('#reserver .days button');
  await days.nth(8).click(); await days.nth(11).click();
  await page.fill('[name=guest_name]', 'Essai Idempotence');
  await page.fill('[name=guest_email]', 'essai@example.com');
  await page.fill('[name=guest_phone]', '06 00 00 00 00');
  await page.check('[name=accept_terms]');
  await page.evaluate(() => { const f = document.querySelector<HTMLFormElement>('#reserver form')!; for (let i = 0; i < 50; i++) f.requestSubmit(); });
  await page.waitForURL(/reservation/);
  const n = await page.evaluate(() => JSON.parse(localStorage.getItem('demo-bookings-v1') ?? '[]').length);
  expect(n).toBe(1);
});

test('changer adultes ou enfants garde le formulaire rempli', async ({ page }) => {
  await page.goto('logement/?id=villa');
  await page.locator('#reserver').scrollIntoViewIfNeeded();
  const days = page.locator('#reserver .days button');
  await days.nth(8).click(); await days.nth(11).click();
  await page.fill('[name=guest_name]', 'Essai Voyageurs');
  await page.fill('[name=guest_email]', 'essai@example.com');
  await page.fill('[name=guest_phone]', '06 00 00 00 00');
  await page.fill('[name=message]', 'Arrivée tardive');
  await page.check('[name=accept_terms]');
  await page.fill('[name=adults]', '4'); await page.locator('[name=adults]').dispatchEvent('change');
  await page.fill('[name=children]', '2'); await page.locator('[name=children]').dispatchEvent('change');
  await page.waitForTimeout(800);   // le devis est recalculé puis le formulaire reconstruit
  await expect(page.locator('#reserver form')).toBeVisible();
  await expect(page.locator('[name=guest_name]')).toHaveValue('Essai Voyageurs');
  await expect(page.locator('[name=guest_email]')).toHaveValue('essai@example.com');
  await expect(page.locator('[name=guest_phone]')).toHaveValue('06 00 00 00 00');
  await expect(page.locator('[name=message]')).toHaveValue('Arrivée tardive');
  await expect(page.locator('[name=accept_terms]')).toBeChecked();
});

test('dates déjà prises : refusées', async ({ page }, info) => {
  test.skip(info.project.name !== 'ordinateur');
  await requestStay(page, 'villa', 5, 8, 'Premier Voyageur');
  await page.goto('logement/?id=villa');
  await page.locator('#reserver').scrollIntoViewIfNeeded();
  // Les nuits prises sont marquées (le serveur refuse tout chevauchement ; l'arrivée un jour de départ reste possible).
  await expect(page.locator('#reserver .days .busy')).toHaveCount(3);
  await expect(page.locator('#reserver .days button.busy')).toHaveCount(0);   // non cliquables tant qu'aucune arrivée n'est choisie
});
