import { expect } from '@playwright/test';
import { test, wczytajListe } from './dane';

test('na telefonie strona nie rozjeżdża się na boki', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Nowe zlecenie' }).click();
  await wczytajListe(page);
  await page.getByRole('button', { name: 'Dodaj 6 pozycji' }).click();
  await expect(page.getByRole('img', { name: 'Płyta 1, 15 formatek' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
