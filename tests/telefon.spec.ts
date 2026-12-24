import { expect, test } from '@playwright/test';
import { LISTA } from './dane';

test('na telefonie strona nie rozjeżdża się na boki', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Nowe zlecenie' }).click();
  await page.getByRole('button', { name: 'Wklej z Excela' }).click();
  await page.getByRole('textbox', { name: /Zaznacz komórki/ }).fill(LISTA);
  await page.getByRole('button', { name: 'Dodaj 6 pozycji' }).click();
  await expect(page.getByRole('img', { name: 'Płyta 1, 15 formatek' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
