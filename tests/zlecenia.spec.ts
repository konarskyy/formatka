import { readFileSync } from 'node:fs';
import { expect, type Page } from '@playwright/test';
import ExcelJS from 'exceljs';
import { test, wczytajListe } from './dane';

async function noweZlecenie(page: Page, nazwa: string) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Nowe zlecenie' }).click();
  await page.getByLabel('Nazwa zlecenia').fill(nazwa);
  await wczytajListe(page);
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
  await page.getByRole('link', { name: 'Kuchnia', exact: true }).click();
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
  await expect(page.getByRole('button', { name: /^Usuń: / })).toHaveCount(1);
  await page.getByTestId('plik-kopii').setInputFiles({ name: 'kopia.json', mimeType: 'application/json', buffer: readFileSync(kopia) });
  await expect(page.getByText('Dopisano 1 zlecenie.')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Usuń: / })).toHaveCount(2);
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
  await expect(page.getByText('Te formatki nie mają kodu płyty.')).toBeVisible();
  await page.getByLabel('Kod płyty dla wszystkich poniżej').fill('Egger W960 SM');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Bez usłojenia' }).click();
  await expect(page.getByLabel('Obrzeże, kod i nazwa')).toHaveAttribute('placeholder', 'jak płyta: Egger W960 SM');
  await expect(zapisz).toBeDisabled();
  await page.getByLabel(/^Potwierdzam/).check();

  await page.getByRole('button', { name: /^1 Bok/ }).click();
  const bok = page.getByRole('group', { name: 'Cechy elementu, pozycja 1' });
  await expect(bok.getByLabel('Frez na plecy', { exact: true })).toBeChecked();
  await bok.getByLabel('Frez na plecy na').fill('');
  await expect(page.getByText('Uzupełnij cechy elementów.')).toBeVisible();
  await expect(zapisz).toBeDisabled();
  await bok.getByLabel('Frez na plecy na').fill('510');
  await bok.getByLabel('Rząd otworów').check();
  await bok.getByLabel('Frez na listwę LED', { exact: true }).check();
  await expect(zapisz).toBeDisabled();
  await bok.getByLabel('środek formatki').check();
  await expect(zapisz).toBeEnabled();
  await bok.getByLabel('od przodu', { exact: true }).check();
  await bok.getByLabel('Frez na listwę LED, mm od przodu do osi').fill('32,5');
  await bok.getByLabel('Inne', { exact: true }).check();
  await bok.getByLabel('Inna cecha').pressSequentially('zaokrąglić róg');
  await page.getByRole('button', { name: /^5 Front/ }).click();
  const front = page.getByRole('group', { name: 'Cechy elementu, pozycja 5' });
  await front.getByLabel('Rząd otworów').check();
  await front.getByLabel('Rząd otworów').uncheck();
  await front.getByLabel('Nawierty na puszki zawiasów').check();
  await expect(zapisz).toBeDisabled();
  await front.getByLabel('Liczba nawiertów na element').fill('2');

  const pobranie = page.waitForEvent('download');
  await zapisz.click();
  const plik = await pobranie;
  expect(plik.suggestedFilename()).toBe('Kuchnia- góra Egger W960 SM ERGOSFERA.xlsx');

  const w = new ExcelJS.Workbook();
  await w.xlsx.readFile(await plik.path());
  const s = w.worksheets[0];
  if (!s) throw new Error('brak arkusza');
  expect(['C5', 'C9', 'C10', 'C13', 'C14'].map((a) => s.getCell(a).value)).toEqual(['Firma testowa', '28.12.2026', 'Kuchnia: góra', 'Egger W960 SM, 18 mm', 'Egger W960 SM']);
  expect(['B', 'C', 'D', 'E', 'G', 'K'].map((k) => s.getCell(`${k}20`).value)).toEqual(['Bok', 720, 505, 4, 1, 'frez na plecy na 510, rząd otworów, frez na listwę LED 32,5 mm od przodu do osi frezu, zaokrąglić róg']);
  expect(s.getCell('K24').value).toBe('nawierty na puszki zawiasów: 2 szt. na element');
  expect([20, 21, 22, 23, 24, 25].reduce((suma, r) => suma + Number(s.getCell(`E${r}`).value), 0)).toBe(15);

  // Za duża formatka blokuje zamówienie.
  await page.getByRole('button', { name: 'Zamknij' }).click();
  await page.getByLabel('Długość, pozycja 1', { exact: true }).fill('3000');
  await page.getByRole('button', { name: 'Zamów w Ergosferze' }).click();
  await page.getByLabel(/^Potwierdzam/).check();
  await expect(page.getByText('Popraw formatki, które nie mieszczą się na płycie.')).toBeVisible();
  await expect(zapisz).toBeDisabled();
});

test('drzwi i korpus z płyty 18 mm mają osobne wzory i osobne pliki', async ({ page }) => {
  await noweZlecenie(page, 'Szafka');
  // Kod wpisany na liście trafia do zamówienia sam.
  await page.getByLabel('Kod płyty, pozycja 1', { exact: true }).fill('Egger W960 SM');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Bez usłojenia' }).click();
  await page.getByRole('button', { name: 'Zamów w Ergosferze' }).click();
  const zamowienie = page.getByRole('dialog', { name: 'Zamówienie do Ergosfery' });
  await zamowienie.getByLabel(/^Potwierdzam/).check();
  await expect(zamowienie.getByRole('region', { name: 'Egger W960 SM' }).getByText('Kod płyty, z listy formatek')).toBeVisible();
  // Reszta nie ma kodu, więc dostaje go razem i dołącza do tej samej płyty.
  await expect(zamowienie.getByText('Te formatki nie mają kodu płyty.')).toBeVisible();
  await zamowienie.getByLabel('Kod płyty dla wszystkich poniżej').fill('Egger W960 SM');
  await page.keyboard.press('Enter');
  await expect(zamowienie.getByRole('region')).toHaveCount(1);
  await zamowienie.getByLabel('Kod płyty, pozycja 5').fill('Egger H1180');
  await page.keyboard.press('Enter');
  await page.getByRole('dialog', { name: 'Nowy kod płyty: Egger H1180' }).getByRole('button', { name: 'Ma usłojenie' }).click();
  await expect(zamowienie).toBeVisible();

  const plikDla = async (wzor: string) => {
    const pobranie = page.waitForEvent('download');
    await zamowienie.getByRole('region', { name: wzor }).getByRole('button', { name: 'Zapisz plik Excel' }).click();
    const w = new ExcelJS.Workbook();
    await w.xlsx.readFile(await (await pobranie).path());
    const s = w.worksheets[0];
    return ['C13', 'C14', 'B20', 'E20', 'B24', 'B25'].map((a) => s?.getCell(a).value ?? null);
  };
  expect(await plikDla('Egger W960 SM')).toEqual(['Egger W960 SM, 18 mm', 'Egger W960 SM', 'Bok', 4, 'Cokół', null]);
  expect(await plikDla('Egger H1180')).toEqual(['Egger H1180, 18 mm', 'Egger H1180', 'Front', 2, null, null]);
});

test('wydruk ma stronę z listą i po jednej stronie na płytę', async ({ page }) => {
  await noweZlecenie(page, 'Kuchnia');
  const pdf = (await page.pdf({ preferCSSPageSize: true })).toString('latin1');
  expect(pdf.match(/\/Type\s*\/Page\b/g)).toHaveLength(2);
  expect(pdf).toMatch(/\/MediaBox\s*\[0 0 84[12][\d.]* 59[45]/);
});

test('dwa okna zmieniają jednocześnie różne pozycje i nic nie ginie', async ({ page, context }) => {
  await noweZlecenie(page, 'Kuchnia');
  const drugie = await context.newPage();
  await drugie.goto(page.url());
  await expect(drugie.getByText('15 sztuk w 6 pozycjach')).toBeVisible();
  await Promise.all([
    page.getByLabel('Sztuk, pozycja 1', { exact: true }).fill('9'),
    // W jednym oknie po kolei, bo dwa pola naraz nie mogą mieć kursora.
    drugie.getByLabel('Sztuk, pozycja 2', { exact: true }).fill('8').then(() => drugie.getByLabel('Cechy, pozycja 1', { exact: true }).fill('nowa uwaga')),
  ]);
  for (const p of [page, drugie]) {
    await expect(p.getByLabel('Sztuk, pozycja 1', { exact: true })).toHaveValue('9');
    await expect(p.getByLabel('Sztuk, pozycja 2', { exact: true })).toHaveValue('8');
    await expect(p.getByLabel('Cechy, pozycja 1', { exact: true })).toHaveValue('nowa uwaga');
  }
  await page.reload();
  await expect(page.getByLabel('Sztuk, pozycja 2', { exact: true })).toHaveValue('8');
});

test('przenosi zlecenia z pierwszej wersji aplikacji', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Nie ma jeszcze żadnego zlecenia.')).toBeVisible();
  await page.evaluate(async () => {
    localStorage.clear();
    await new Promise<void>((gotowe, blad) => {
      const q = indexedDB.open('formatka', 10);
      q.onerror = () => { blad(new Error('indexedDB')); };
      q.onupgradeneeded = () => {
        q.result.createObjectStore('zlecenia', { keyPath: 'id' }).add({
          id: 'z1', nazwa: 'Stare zlecenie', utworzono: '2026-12-24T10:00:00.000Z', zmieniono: '2026-12-24T10:00:00.000Z', resztki: [],
          materialy: [{ id: 'm1', nazwa: 'Biały 18', grubosc: 18, plyta: { dlugosc: 2800, szerokosc: 2070 }, cena: null, uslojenie: false, obrzeze: '' }],
          ustawienia: { rzaz: 5, obrzynanie: 10, obrzynajResztki: true, odejmujOkleine: false },
          wiersze: [{ id: 'w1', materialId: 'm1', opis: 'Bok', dlugosc: '700', szerokosc: '500', sztuki: '3', obrot: true, krawedzie: ['1', '', '', ''], uwagi: '' }],
        });
      };
      q.onsuccess = () => { q.result.close(); gotowe(); };
    });
  });
  await page.reload();
  await expect(page.getByRole('link', { name: 'Stare zlecenie', exact: true })).toBeVisible();
  await expect(page.getByRole('row', { name: /Stare zlecenie Biały 18 3 / })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: /^Usuń: / })).toHaveCount(1);
});
