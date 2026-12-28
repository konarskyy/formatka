import { readFileSync } from 'node:fs';
import { expect } from '@playwright/test';
import { test } from './dane';

test('szuflady LEGRABOX trafiają do zlecenia jednym kliknięciem i dają się cofnąć', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Nowe zlecenie' }).click();
  await expect(page.getByLabel('Nazwa zlecenia')).toBeVisible();
  await page.getByRole('link', { name: 'Kalkulatory' }).click();
  await page.getByLabel('Nazwa mebla').fill('Szafka');
  await page.getByLabel('Szerokość korpusu').fill('495');
  await page.getByLabel('Głębokość wewnątrz').fill('380');
  await page.getByLabel('Liczba szuflad').fill('2');
  await page.getByLabel('Wysokość boku').selectOption('K');
  await expect(page.getByRole('row', { name: /Dno szuflady LEGRABOX K.*424 340 16 2/ })).toBeVisible();
  await expect(page.getByRole('row', { name: /Ścianka tylna szuflady LEGRABOX K 421 101 16 2/ })).toBeVisible();

  await page.getByRole('button', { name: 'Dodaj do zlecenia' }).click();
  await expect(page.getByText('Dodano 2 pozycje.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Dodaj do zlecenia' })).toBeDisabled();
  await page.getByRole('button', { name: 'Cofnij' }).click();
  await page.getByRole('button', { name: 'Dodaj do zlecenia' }).click();
  await page.getByRole('link', { name: 'Pokaż listę' }).click();

  await page.getByLabel('Płyta', { exact: true }).selectOption({ label: 'Płyta 16 mm' });
  await expect(page.getByText('4 sztuki w 2 pozycjach')).toBeVisible();
  await expect(page.getByLabel('Opis, pozycja 1', { exact: true })).toHaveValue('Szafka: dno szuflady LEGRABOX K');
  await expect(page.getByLabel('Długość, pozycja 1', { exact: true })).toHaveValue('424');
  await expect(page.getByLabel('Szerokość, pozycja 1', { exact: true })).toHaveValue('340');
});

test('półki i zawiasy: kolizja wyłącza rysunek, a po poprawce powstaje PDF', async ({ page }) => {
  await page.goto('/#/kalkulatory');
  await page.getByRole('button', { name: 'Półki i zawiasy' }).click();
  for (const [pole, wartosc] of [
    ['Nazwa mebla', 'Szafka łazienkowa'], ['Wysokość boku', '720'], ['Głębokość boku', '510'], ['Własne wysokości półek', '110'], ['Cofnięcie półki od przodu', '20'], ['Głębokość otworu', '10'],
    ['Oś otworu poniżej spodu półki', '2,5'], ['Wysokość frontu', '716'], ['Szerokość frontu', '396'], ['Nałożenie na bok', '16'], ['Dół frontu nad dołem boku', '2'],
  ] as const) await page.getByLabel(pole).fill(wartosc);
  await expect(page.getByRole('alert')).toContainText('Zawias 1 koliduje z półką 1');
  await expect(page.getByRole('button', { name: 'Zapisz PDF' })).toHaveCount(0);

  await page.getByLabel('Własne wysokości półek').fill('');
  await expect(page.getByText('Osie zawiasów od dołu frontu: 100 · 616')).toBeVisible();
  await expect(page.getByRole('img')).toHaveCount(3);
  const pobranie = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Zapisz PDF' }).click();
  const plik = await pobranie;
  expect(plik.suggestedFilename()).toBe('Szafka łazienkowa osie wierceń.pdf');
  const tresc = readFileSync(await plik.path()).toString('latin1');
  expect(tresc.startsWith('%PDF')).toBe(true);
  expect(tresc.match(/\/Type \/Page\b(?!s)/g)).toHaveLength(3);
  expect(tresc).toContain('FontFile2');
});

test('równy rozstaw i łuk, a błąd jest przy polu', async ({ page }) => {
  await page.goto('/#/kalkulatory');
  await page.getByRole('button', { name: 'Równy rozstaw' }).click();
  await page.getByLabel('Cała długość').fill('1000');
  await page.getByLabel('Liczba elementów').fill('4');
  await page.getByLabel('Szerokość jednego elementu').fill('300');
  await expect(page.getByText('Elementy zajmują 1200 mm')).toBeVisible();
  await page.getByLabel('Szerokość jednego elementu').fill('100');
  await expect(page.getByText('120,00 mm')).toBeVisible();
  await page.getByRole('button', { name: 'Przekątna i łuk' }).click();
  await page.getByLabel('Szerokość łuku').fill('800');
  await page.getByRole('textbox', { name: 'Wysokość łuku' }).fill('200');
  await expect(page.getByText('500 mm', { exact: true })).toBeVisible();
});
