import { expect, type Page } from '@playwright/test';
import ExcelJS from 'exceljs';
import { LISTA, plikZProgramu, test, wczytajListe } from './dane';

const pole = (page: Page, nazwa: string, nr: number) => page.getByLabel(`${nazwa}, pozycja ${nr}`, { exact: true });

async function dodajListe(page: Page) {
  await wczytajListe(page);
  await page.getByRole('button', { name: 'Dodaj 6 pozycji' }).click();
  await expect(page.getByText('1 płyta', { exact: true })).toBeVisible();
}

const plyta = (page: Page, nazwa: string) => page.getByRole('group', { name: 'Płyty w zleceniu' }).getByRole('button', { name: nazwa, exact: true });

async function sprawdzPlyty(page: Page, nazwy: string[]) {
  await expect(page.getByRole('group', { name: 'Płyty w zleceniu' }).getByRole('button')).toHaveCount(nazwy.length + 1);
  for (const nazwa of nazwy) await expect(plyta(page, nazwa)).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  const bledy: string[] = [];
  page.on('pageerror', (e) => bledy.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('ERR_FAILED')) bledy.push(m.text()); });
  await page.goto('/');
  await page.getByRole('button', { name: 'Nowe zlecenie' }).click();
  await page.exposeFunction('bledyStrony', () => bledy);
});

test.afterEach(async ({ page }) => {
  expect(await page.evaluate(() => (window as unknown as { bledyStrony: () => Promise<string[]> }).bledyStrony())).toEqual([]);
});

test('wpisuje formatki samą klawiaturą', async ({ page }) => {
  await pole(page, 'Opis', 1).fill('Bok');
  await page.keyboard.press('Tab');
  await page.keyboard.type('2170,25');
  await page.keyboard.press('Tab');
  await page.keyboard.type('1505,75');
  await page.keyboard.press('Tab');
  await page.keyboard.type('4');
  await page.keyboard.press('Enter');
  await expect(pole(page, 'Opis', 2)).toBeFocused();
  await expect(page.getByText('4 sztuki w 1 pozycji')).toBeVisible();
  await expect(page.getByRole('img', { name: 'Płyta 1, 1 formatek' })).toBeVisible();
  await expect(page.getByText('Pozycja 1: 2170,25 × 1505,75').first()).toBeAttached();
  // Cały wymiar jest widoczny w polu, nic nie jest ucięte.
  for (const nazwa of ['Długość', 'Szerokość']) expect(await pole(page, nazwa, 1).evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
});

test('wczytuje listę razem z okleiną i pokazuje rozkrój', async ({ page }) => {
  await dodajListe(page);
  await expect(page.getByText('15 sztuk w 6 pozycjach')).toBeVisible();
  // 3 286 232 mm² formatek na płycie 2800 × 2070.
  await expect(page.getByText('56,7%', { exact: true })).toBeVisible();
  await expect(page.getByText('Okleina 42x2')).toBeVisible();
  await expect(pole(page, 'Cechy', 1)).toHaveValue('frez na plecy na 520');
  // Cały główny ekran mieści się bez przewijania na boki.
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight)).toBe(true);
  await page.getByRole('button', { name: 'Kolejność cięć' }).click();
  await expect(page.getByText('Obrzynanie').nth(3)).toBeVisible();
});

test('wklejenie w komórkę tabeli otwiera podgląd', async ({ page }) => {
  await pole(page, 'Opis', 1).focus();
  await page.evaluate((t) => {
    const dane = new DataTransfer();
    dane.setData('text/plain', t);
    document.activeElement?.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dane, bubbles: true, cancelable: true }));
  }, LISTA);
  await expect(page.getByRole('dialog', { name: 'Wklejona lista' })).toBeVisible();
});

test('wczytuje CSV w kodowaniu Windows-1250', async ({ page }) => {
  // „Półka” w Windows-1250: ó = F3, ł = B3.
  const buffer = Buffer.concat([Buffer.from('Nazwa;D'), Buffer.from([0xb3]), Buffer.from('ugo'), Buffer.from([0x9c, 0xe6]), Buffer.from(';Szeroko'), Buffer.from([0x9c, 0xe6]), Buffer.from(';Sztuk\r\nP'), Buffer.from([0xf3, 0xb3]), Buffer.from('ka;564;490;2\r\n')]);
  await page.getByTestId('plik-listy').setInputFiles({ name: 'lista.csv', mimeType: 'text/csv', buffer });
  await page.getByRole('button', { name: 'Dodaj 1 pozycję' }).click();
  await expect(pole(page, 'Opis', 1)).toHaveValue('Półka');
});

test('błędny wymiar i za duża formatka są opisane i nie znikają', async ({ page }) => {
  await dodajListe(page);
  await pole(page, 'Długość', 1).fill('abc');
  await expect(page.getByText('Rozkrój nie obejmuje 1 pozycji z błędem.')).toBeVisible();
  await pole(page, 'Długość', 1).fill('3000');
  await expect(page.getByText('Nie mieści się: 4 sztuki.')).toBeVisible();
  await expect(page.getByText(/Nie mieści się: 4 szt\./)).toBeVisible();
});

test('cofa, ponawia, duplikuje i usuwa', async ({ page }) => {
  await dodajListe(page);
  await page.getByRole('button', { name: 'Usuń pozycję 1' }).click();
  await expect(pole(page, 'Opis', 1)).toHaveValue('Wieniec');
  await page.keyboard.press('ControlOrMeta+z');
  await expect(pole(page, 'Opis', 1)).toHaveValue('Bok');
  await page.getByRole('button', { name: 'Ponów' }).click();
  await expect(pole(page, 'Opis', 1)).toHaveValue('Wieniec');
  await page.getByRole('button', { name: 'Duplikuj pozycję 1' }).click();
  await expect(pole(page, 'Długość', 2)).toBeFocused();
  await expect(pole(page, 'Opis', 2)).toHaveValue('Wieniec');
});

test('zmienia płytę, okleinę i korzysta z resztki', async ({ page }) => {
  await dodajListe(page);
  await page.getByRole('button', { name: 'Okleina i obrót, pozycja 4' }).click();
  await page.getByLabel('Wszystkie boki').selectOption('2');
  for (const bok of ['Długa, górna', 'Długa, dolna', 'Krótka, lewa', 'Krótka, prawa']) await expect(page.getByLabel(bok)).toHaveValue('2');
  await page.getByLabel('Krótka, lewa').selectOption('');
  await expect(page.getByLabel('Wszystkie boki')).toHaveValue('rozne');
  await page.getByRole('button', { name: 'Zamknij' }).click();
  await expect(page.getByText('Okleina 2', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Zmień' }).click();
  await page.getByLabel('Rzaz piły').fill('-1');
  await page.getByRole('button', { name: 'Zapisz' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByLabel('Rzaz piły').fill('4');
  await page.getByRole('button', { name: 'Dodaj resztkę' }).click();
  await page.getByLabel('Długość', { exact: true }).fill('1500');
  await page.getByLabel('Szerokość', { exact: true }).fill('800');
  await page.getByRole('button', { name: 'Zapisz' }).click();
  await expect(page.getByText('rzaz 4')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Resztka 1/ })).toBeVisible();
});

test('drugi materiał ma osobną listę', async ({ page }) => {
  await dodajListe(page);
  await page.getByRole('button', { name: 'Dodaj płytę' }).click();
  await page.getByLabel('Kod i nazwa płyty').fill('Dąb 18');
  await page.getByRole('button', { name: 'Zapisz' }).click();
  await expect(page.getByText('0 sztuk w 0 pozycjach')).toBeVisible();
  await expect(plyta(page, 'Dąb 18, 18 mm')).toHaveAttribute('aria-current', 'true');
  await plyta(page, 'Płyta 18 mm').click();
  await expect(page.getByText('15 sztuk w 6 pozycjach')).toBeVisible();
});

test('przenosi formatkę na płytę o innym wzorze', async ({ page }) => {
  await dodajListe(page);
  await page.getByLabel('Płyta, pozycja 5', { exact: true }).selectOption('Nowy wzór…');
  const okno = page.getByRole('dialog', { name: 'Nowa płyta' });
  // Inny wzór ma zawsze tę samą grubość.
  await expect(okno.getByLabel('Grubość')).not.toBeEditable();
  await okno.getByLabel('Kod i nazwa płyty').fill('Dąb');
  await okno.getByRole('button', { name: 'Zapisz' }).click();
  await expect(page.getByText('13 sztuk w 5 pozycjach')).toBeVisible();
  await page.getByLabel('Płyta, pozycja 1', { exact: true }).selectOption('Dąb');
  await expect(page.getByText('9 sztuk w 4 pozycjach')).toBeVisible();
  await page.getByRole('button', { name: 'Cofnij' }).click();
  await expect(page.getByText('13 sztuk w 5 pozycjach')).toBeVisible();

  await page.getByLabel('Płyta', { exact: true }).selectOption('Dąb, 18 mm');
  await expect(page.getByText('2 sztuki w 1 pozycji')).toBeVisible();
  await expect(pole(page, 'Opis', 1)).toHaveValue('Front');
  // Przeniesienie i nowa płyta to jeden krok cofania.
  await page.getByRole('button', { name: 'Cofnij' }).click();
  await sprawdzPlyty(page, ['Płyta 18 mm']);
  await expect(page.getByText('15 sztuk w 6 pozycjach')).toBeVisible();
});

test('wczytuje zakładkę z pliku Excel i rozdziela formatki na płyty według grubości', async ({ page }) => {
  await page.getByTestId('plik-listy').setInputFiles({ name: 'szafka.xlsx', mimeType: 'application/octet-stream', buffer: await plikZProgramu() });
  const okno = page.getByRole('dialog', { name: 'szafka.xlsx' });
  await expect(okno.getByText('Zła zakładka')).toHaveCount(0);
  await expect(okno.getByLabel(/^Nazwa mebla/)).toHaveValue('szafka');
  // Drzwi mają tę samą grubość co korpus, ale mogą być z innej płyty.
  await okno.getByLabel('Płyta dla pozycji 4').selectOption({ label: 'Nowa: Płyta 18 mm (2)' });
  await okno.getByRole('button', { name: 'Dodaj 4 pozycje' }).click();

  await sprawdzPlyty(page, ['Płyta 18 mm', 'Płyta 3 mm', 'Płyta 18 mm (2)']);
  await expect(page.getByText('4 sztuki w 2 pozycjach')).toBeVisible();
  await expect(pole(page, 'Długość', 1)).toHaveValue('1200');
  // Wieniec 36 mm to dwie sztuki z płyty 18 mm.
  await expect(pole(page, 'Opis', 2)).toHaveValue('szafka: wieniec dolny (36 z 2 × 18)');
  await expect(pole(page, 'Sztuk', 2)).toHaveValue('2');
  await expect(page.getByRole('cell', { name: '18', exact: true })).toHaveCount(2);
  await plyta(page, 'Płyta 3 mm').click();
  await expect(page.getByRole('cell', { name: '3', exact: true })).toHaveCount(1);
  await expect(pole(page, 'Opis', 1)).toHaveValue('szafka: ścianka tylna korpusu');
  await expect(page.getByRole('img', { name: 'Płyta 1, 1 formatek' })).toBeVisible();
  await plyta(page, 'Płyta 18 mm (2)').click();
  await expect(pole(page, 'Szerokość', 1)).toHaveValue('396,5');

  // Całe wczytanie to jeden krok cofania, także po zapisaniu w bazie.
  await expect(page.getByText('Zapisano na tym komputerze')).toBeVisible();
  await page.getByRole('button', { name: 'Cofnij' }).click();
  await sprawdzPlyty(page, ['Płyta 18 mm']);
  await expect(page.getByText('0 sztuk w 0 pozycjach')).toBeVisible();
});

test('plik bez właściwej zakładki niczego nie dodaje', async ({ page }) => {
  await page.getByTestId('plik-listy').setInputFiles({ name: 'inny.xlsx', mimeType: 'application/octet-stream', buffer: await plikZProgramu('Arkusz') });
  await expect(page.getByRole('alert')).toHaveText('W pliku nie ma zakładki „Lista rozkrojów skumulowany”. Zakładki w pliku: „Lista rozkrojów”, „Arkusz”, „Wykaz artykułów skumulowany”.');
});

test('wczytuje kilka plików naraz i pokazuje, którego nie da się wczytać', async ({ page }) => {
  const plik = async (name: string, zakladka?: string) => ({ name, mimeType: 'application/octet-stream', buffer: await plikZProgramu(zakladka) });
  await page.getByTestId('plik-listy').setInputFiles([await plik('szafka.xlsx'), await plik('inny.xlsx', 'Arkusz'), await plik('regał.xlsx')]);
  const okno = page.getByRole('dialog', { name: 'Wczytywanie 3 plików' });
  await expect(okno.getByRole('alert')).toContainText('Nie wczytam pliku inny.xlsx.');
  await okno.getByRole('region', { name: 'regał.xlsx' }).getByLabel('Płyta dla pozycji 4').selectOption({ label: 'Pomiń' });
  await okno.getByRole('button', { name: 'Dodaj 7 pozycji' }).click();

  // Obie ścianki 3 mm trafiają na jedną nową płytę.
  await sprawdzPlyty(page, ['Płyta 18 mm', 'Płyta 3 mm']);
  await expect(page.getByText('10 sztuk w 5 pozycjach')).toBeVisible();
  await expect(pole(page, 'Opis', 4)).toHaveValue('regał: lewa strona korpusu, prawa strona korpusu');
  await plyta(page, 'Płyta 3 mm').click();
  await expect(pole(page, 'Opis', 2)).toHaveValue('regał: ścianka tylna korpusu');
  await page.getByRole('button', { name: 'Cofnij' }).click();
  await expect(page.getByText('0 sztuk w 0 pozycjach')).toBeVisible();
});

test('sumuje artykuły z kilku plików po numerze i zapisuje je do Excela', async ({ page }) => {
  const plik = async (name: string) => ({ name, mimeType: 'application/octet-stream', buffer: await plikZProgramu() });
  await page.getByTestId('plik-listy').setInputFiles([await plik('szafka.xlsx'), await plik('regał.xlsx')]);
  await page.getByRole('button', { name: 'Dodaj 8 pozycji' }).click();
  await expect(page.getByText('Zapisano na tym komputerze')).toBeVisible();
  // Artykuły zostają zapisane w bazie.
  await page.reload();
  await page.getByRole('button', { name: 'Artykuły do zamówienia' }).click();
  const okno = page.getByRole('dialog', { name: 'Artykuły do zamówienia' });
  await expect(okno.getByRole('row', { name: /^12 00012345 Z-1 Zawias/ })).toContainText('regał: 6, szafka: 6');

  await okno.getByTestId('plik-artykulow').setInputFiles([await plik('komoda.xlsx')]);
  await expect(okno.getByRole('row', { name: /^18 00012345/ })).toBeVisible();
  await okno.getByRole('button', { name: 'Usuń artykuły: szafka' }).click();
  await expect(okno.getByRole('row', { name: /^12 00012345/ })).toContainText('komoda: 6');

  const pobranie = page.waitForEvent('download');
  await okno.getByRole('button', { name: 'Zapisz plik Excel' }).click();
  const w = new ExcelJS.Workbook();
  await w.xlsx.readFile(await (await pobranie).path());
  expect(['A2', 'B2', 'A3', 'B3'].map((a) => w.worksheets[0]?.getCell(a).value)).toEqual([12, '00012345', 2, '00054321']);
});
