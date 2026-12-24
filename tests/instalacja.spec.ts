import { expect } from '@playwright/test';
import { LISTA, test } from './dane';

test('po pierwszym otwarciu działa bez internetu, razem z rozkrojem', async ({ page, context }) => {
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await context.setOffline(true);
  await page.reload();
  await page.getByRole('button', { name: 'Nowe zlecenie' }).click();
  await page.getByRole('button', { name: 'Wklej z Excela' }).click();
  await page.getByRole('textbox', { name: /Zaznacz komórki/ }).fill(LISTA);
  await page.getByRole('button', { name: 'Dodaj 6 pozycji' }).click();
  await expect(page.getByText('1 płyta', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Zamów w Ergosferze' }).click();
  await page.getByLabel('Obrzeże, kod i nazwa').fill('Biały');
  await page.getByLabel(/^Potwierdzam/).check();
  const pobranie = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Zapisz plik Excel' }).click();
  expect((await pobranie).suggestedFilename()).toContain('ERGOSFERA');
});
