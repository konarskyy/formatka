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

test('na telefonie kalkulatory mieszczą się na szerokość', async ({ page }) => {
  await page.goto('/#/kalkulatory');
  for (const nazwa of ['Szuflady systemowe', 'Szuflady skrzynkowe', 'Półki i zawiasy', 'Równy rozstaw', 'Przekątna i łuk']) {
    await page.getByRole('button', { name: nazwa }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), nazwa).toBe(true);
  }
});
