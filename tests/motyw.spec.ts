import { expect, type Page } from '@playwright/test';
import { test, wczytajListe } from './dane';

const JASNE = 'rgb(255, 255, 255)';
const CIEMNE = 'rgb(23, 25, 28)';
const tlo = (page: Page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor);

test('domyślnie motyw idzie za ustawieniem systemu, także w trakcie pracy', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  await expect(page.getByRole('radio', { name: 'Motyw jak w systemie' })).toBeChecked();
  expect(await tlo(page)).toBe(CIEMNE);
  await page.emulateMedia({ colorScheme: 'light' });
  await expect.poll(() => tlo(page)).toBe(JASNE);
});

test('ręczny wybór wygrywa z systemem, zostaje po odświeżeniu i przechodzi do drugiego okna', async ({ page, context }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  const drugie = await context.newPage();
  await drugie.goto('/');
  await page.getByRole('radio', { name: 'Motyw ciemny' }).check();
  expect(await tlo(page)).toBe(CIEMNE);
  await expect.poll(() => tlo(drugie)).toBe(CIEMNE);
  await page.reload();
  await expect(page.getByRole('radio', { name: 'Motyw ciemny' })).toBeChecked();
  expect(await tlo(page)).toBe(CIEMNE);
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#25282c');

  await page.getByRole('radio', { name: 'Motyw jak w systemie' }).check();
  expect(await tlo(page)).toBe(JASNE);
});

test('wydruk jest jasny także w trybie ciemnym', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('radio', { name: 'Motyw ciemny' }).check();
  await page.getByRole('button', { name: 'Nowe zlecenie' }).click();
  await wczytajListe(page);
  await page.getByRole('button', { name: 'Dodaj 6 pozycji' }).click();
  await expect(page.getByText('1 płyta', { exact: true })).toBeVisible();
  await page.emulateMedia({ media: 'print' });
  expect(await tlo(page)).toBe(JASNE);
  const formatka = page.getByTestId('wydruk').getByRole('img', { name: 'Płyta 1, 15 formatek' }).locator('g').first();
  await expect(formatka.locator('rect')).toHaveCSS('fill', 'rgb(241, 227, 198)');
  await expect(formatka.locator('text')).toHaveCSS('fill', 'rgb(23, 24, 26)');
});
