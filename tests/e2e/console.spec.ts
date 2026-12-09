import { expect, test } from '@playwright/test';
import { CONSOLE, requestStay, signIn, watchErrors } from './helpers.ts';

test.beforeEach(({}, info) => test.skip(info.project.name !== 'ordinateur' && !info.title.includes('téléphone'), 'console testée sur ordinateur'));

test('mauvais mot de passe puis mauvais code : refusés', async ({ page }) => {
  await page.goto(CONSOLE);
  await page.fill('input[type=email]', 'demo@console.test');
  await page.fill('input[type=password]', 'mauvais-mot-de-passe');
  await page.getByRole('button', { name: 'Continuer' }).click();
  await expect(page.locator('.toast.bad')).toBeVisible();
  await expect(page.locator('.cal')).toHaveCount(0);
  await page.fill('input[type=password]', 'demonstration');
  await page.getByRole('button', { name: 'Continuer' }).click();
  await page.fill('input[name=code]', '000000');
  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(page.locator('.toast.bad', { hasText: 'Code incorrect' })).toBeVisible();
  await expect(page.locator('.cal')).toHaveCount(0);
});

test('accepter une demande exige de saisir sa référence', async ({ page }) => {
  await requestStay(page, 'villa', 10, 13, 'Jeanne Essai');
  await signIn(page);
  await page.goto(CONSOLE + '#/reservations');
  await page.locator('tr.click', { hasText: 'Jeanne Essai' }).click();
  const ref = (await page.locator('dialog h2').first().textContent())!.replace('Réservation ', '').trim();
  await page.getByRole('button', { name: 'Accepter', exact: true }).click();
  const confirm = page.locator('dialog').last();
  const go = confirm.locator('button[type=submit]');
  await expect(go).toBeDisabled();
  await confirm.locator('input').fill('MAUVAISE');
  await expect(go).toBeDisabled();
  await confirm.locator('input').fill(ref);
  await go.click();
  await expect(page.locator('tr', { hasText: 'Jeanne Essai' })).toContainText('Confirmée');
  await page.goto(CONSOLE + '#/journal');
  await expect(page.locator('tbody')).toContainText('Demande acceptée');
});

test('bloquer des dates depuis le calendrier', async ({ page }) => {
  await signIn(page);
  const free = page.locator('.cal-row:nth-child(2) button.cell:not([disabled])');
  await free.nth(2).click(); await free.nth(4).click();
  await page.fill('dialog textarea[name=note]', 'Entretien');
  await page.getByRole('button', { name: 'Bloquer', exact: true }).click();
  await expect(page.locator('.bar.src-block')).toContainText('Entretien');
});

test('tous les écrans s’ouvrent sans erreur', async ({ page }) => {
  const errors = watchErrors(page);
  await signIn(page);
  for (const v of ['reservations', 'paiements', 'logements/villa/fiche', 'logements/villa/prix', 'logements/villa/ical', 'logements/villa/voyageur',
    'logements/villa/actions', 'logements/villa/photos', 'menage', 'messages', 'comptes', 'journal', 'reglages']) {
    await page.goto(CONSOLE + '#/' + v);
    await expect(page.locator('main h1')).toBeVisible();
    await expect(page.locator('main .err')).toHaveCount(0);
  }
  expect(errors).toEqual([]);
});

test('la console refuse de s’afficher dans un cadre', async ({ page }) => {
  await page.goto('');
  await page.evaluate((src) => { const f = document.createElement('iframe'); f.src = src; f.id = 'f'; document.body.append(f); }, CONSOLE);
  const frame = page.frameLocator('#f');
  await page.waitForTimeout(1500);
  await expect(frame.locator('input[type=email]')).toHaveCount(0);
});

test('téléphone : connexion et calendrier utilisables', async ({ page }, info) => {
  test.skip(info.project.name !== 'telephone');
  await signIn(page);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  await expect(page.locator('.cal-wrap')).toBeVisible();
});
