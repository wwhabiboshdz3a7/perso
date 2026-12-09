import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';

/** Chemin de la console dans la démo (non lié depuis la vitrine). */
export const CONSOLE = readFileSync(new URL('../../scripts/build-demo.sh', import.meta.url), 'utf8').match(/console-[a-z0-9]{8}/)![0] + '/';

/** Collecte les erreurs de la page ; à vérifier en fin de test. */
export function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

/** Demande de séjour depuis la page logement (démo : sans prix, donc demande). Renvoie la référence. */
export async function requestStay(page: Page, id: string, from: number, to: number, name: string) {
  await page.goto(`logement/?id=${id}`);
  await page.locator('#reserver').scrollIntoViewIfNeeded();
  const days = page.locator('#reserver .days button');
  await days.nth(from).click(); await days.nth(to).click();
  await page.fill('[name=guest_name]', name);
  await page.fill('[name=guest_email]', 'essai@example.com');
  await page.fill('[name=guest_phone]', '06 00 00 00 00');
  await page.check('[name=accept_terms]');
  await page.locator('#reserver form button[type=submit]').click();
  await page.waitForURL(/reservation/);
}

/** Connexion à la console de démo, double authentification comprise. */
export async function signIn(page: Page) {
  await page.goto(CONSOLE);
  await page.fill('input[type=email]', 'demo@console.test');
  await page.fill('input[type=password]', 'demonstration');
  await page.getByRole('button', { name: 'Continuer' }).click();
  const note = page.locator('.demo-note', { hasText: 'code actuel' });
  await note.waitFor();
  const code = (await note.textContent())!.match(/\d{6}/)![0];
  await page.fill('input[name=code]', code);
  await page.getByRole('button', { name: 'Valider' }).click();
  await page.locator('.cal').waitFor();
}
