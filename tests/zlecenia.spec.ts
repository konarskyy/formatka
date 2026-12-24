import { readFileSync } from 'node:fs';
import { expect, type Page, test } from '@playwright/test';
import ExcelJS from 'exceljs';
import { LISTA } from './dane';

async function noweZlecenie(page: Page, nazwa: string) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Nowe zlecenie' }).click();
  await page.getByLabel('Nazwa zlecenia').fill(nazwa);
  await page.getByRole('button', { name: 'Wklej z Excela' }).click();
  await page.getByRole('textbox', { name: /Zaznacz komórki/ }).fill(LISTA);
  await page.getByRole('button', { name: 'Dodaj 6 pozycji' }).click();
  await expect(page.getByText('1 płyta', { exact: true })).toBeVisible();
  await expect(page.getByText('Zapisano na tym komputerze')).toBeVisible();
}

test('zlecenie przetrwa odświeżenie strony i szybkie wyjście', async ({ page }) => {
  await noweZlecenie(page, 'Kuchnia');
  await page.reload();
  await expect(page.getByLabel('Nazwa zlecenia')).toHaveValue('Kuchnia');
  await expect(page.getByText('15 sztuk w 6 pozycjach')).toBeVisible();
  // Wyjście przed upływem opóźnienia zapisu.
  await page.getByLabel('Opis, pozycja 1', { exact: true }).fill('Bok lewy');
  await page.getByRole('link', { name: 'Zlecenia' }).click();
  await page.getByRole('link', { name: 'Otwórz: Kuchnia' }).click();
  await expect(page.getByLabel('Opis, pozycja 1', { exact: true })).toHaveValue('Bok lewy');
});

test('zmiana w drugim oknie pojawia się w pierwszym', async ({ page, context }) => {
  await noweZlecenie(page, 'Kuchnia');
  const drugie = await context.newPage();
  await drugie.goto(page.url());
  await drugie.getByLabel('Sztuk, pozycja 1', { exact: true }).fill('5');
  await expect(page.getByLabel('Sztuk, pozycja 1', { exact: true })).toHaveValue('5');
  await page.getByLabel('Sztuk, pozycja 2', { exact: true }).fill('3');
  await expect(drugie.getByText('17 sztuk w 6 pozycjach')).toBeVisible();
});

test('duplikuje, usuwa po potwierdzeniu i przywraca z kopii', async ({ page }) => {
  await noweZlecenie(page, 'Szafa');
  await page.getByRole('link', { name: 'Zlecenia' }).click();
  await page.getByRole('button', { name: 'Duplikuj: Szafa' }).click();
  await expect(page.getByRole('link', { name: 'Szafa (kopia)', exact: true })).toBeVisible();

  const pobranie = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Zapisz kopię' }).click();
  const kopia = await (await pobranie).path();

  await page.getByRole('button', { name: 'Usuń: Szafa', exact: true }).click();
  await page.getByRole('button', { name: 'Usuń zlecenie' }).click();
  await expect(page.getByRole('listitem')).toHaveCount(1);
  await page.getByTestId('plik-kopii').setInputFiles({ name: 'kopia.json', mimeType: 'application/json', buffer: readFileSync(kopia) });
  await expect(page.getByText('Dopisano 1 zlecenie.')).toBeVisible();
  await expect(page.getByRole('listitem')).toHaveCount(2);
  await page.getByTestId('plik-kopii').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
  await expect(page.getByText(/nie jest kopią zapasową/)).toBeVisible();
});

test('zapisuje formularz Ergosfery dopiero po uzupełnieniu danych', async ({ page }) => {
  await noweZlecenie(page, 'Kuchnia: góra');
  await page.getByRole('button', { name: 'Zamów w Ergosferze' }).click();
  const zapisz = page.getByRole('button', { name: 'Zapisz plik Excel' });
  await expect(zapisz).toBeDisabled();
  await page.getByLabel('Zamawiający').fill('Firma testowa');
  await page.getByLabel('Data').fill('2026-12-28');
  await page.getByLabel('Obrzeże, kod i nazwa').fill('Biały 22');
  await expect(zapisz).toBeDisabled();
  await page.getByLabel(/^Potwierdzam/).check();
  const pobranie = page.waitForEvent('download');
  await zapisz.click();
  const plik = await pobranie;
  expect(plik.suggestedFilename()).toBe('Kuchnia- góra Płyta 18 mm ERGOSFERA.xlsx');

  const w = new ExcelJS.Workbook();
  await w.xlsx.readFile(await plik.path());
  const s = w.worksheets[0];
  if (!s) throw new Error('brak arkusza');
  expect(['C5', 'C9', 'C10', 'C13', 'C14'].map((a) => s.getCell(a).value)).toEqual(['Firma testowa', '28.12.2026', 'Kuchnia: góra', 'Płyta 18 mm', 'Biały 22']);
  expect(['B', 'C', 'D', 'E', 'G', 'K'].map((k) => s.getCell(`${k}20`).value)).toEqual(['Bok', 720, 505, 4, 1, 'frez na plecy']);
  expect([20, 21, 22, 23, 24, 25].reduce((suma, r) => suma + Number(s.getCell(`E${r}`).value), 0)).toBe(15);

  // Za duża formatka blokuje zamówienie.
  await page.getByRole('button', { name: 'Zamknij' }).click();
  await page.getByLabel('Długość, pozycja 1', { exact: true }).fill('3000');
  await page.getByRole('button', { name: 'Zamów w Ergosferze' }).click();
  await page.getByLabel(/^Potwierdzam/).check();
  await expect(page.getByText('Popraw formatki, które nie mieszczą się na płycie.')).toBeVisible();
  await expect(zapisz).toBeDisabled();
});

test('wydruk ma stronę z listą i po jednej stronie na płytę', async ({ page }) => {
  await noweZlecenie(page, 'Kuchnia');
  const pdf = (await page.pdf({ preferCSSPageSize: true })).toString('latin1');
  expect(pdf.match(/\/Type\s*\/Page\b/g)).toHaveLength(2);
  expect(pdf).toMatch(/\/MediaBox\s*\[0 0 84[12][\d.]* 59[45]/);
});
