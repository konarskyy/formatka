import { expect } from '@playwright/test';
import { test, wczytajListe } from './dane';

test('po pierwszym otwarciu działa bez internetu, razem z rozkrojem', async ({ page, context }) => {
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await context.setOffline(true);
  await page.reload();
  await page.getByRole('button', { name: 'Nowe zlecenie' }).click();
  await wczytajListe(page);
  await page.getByRole('button', { name: 'Dodaj 6 pozycji' }).click();
  await expect(page.getByText('1 płyta', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Zamów w Ergosferze' }).click();
  await page.getByLabel('Kod płyty dla wszystkich poniżej').fill('Biały');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Bez usłojenia' }).click();
  await page.getByLabel(/^Potwierdzam/).check();
  const pobranie = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Zapisz plik Excel' }).click();
  expect((await pobranie).suggestedFilename()).toContain('ERGOSFERA');
});
