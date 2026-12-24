import ExcelJS from 'exceljs';
import { type Page, test as base } from '@playwright/test';

/** Przykładowe korpusy skopiowane tak, jak kopiuje je Excel. */
export const LISTA = [
  'Opis\tDługość\tSzerokość\tIlość\tOklejanie\t\t\t\tCecha elementu',
  'Bok\t720\t505\t4\t1\t\t\t\tfrez na plecy na 520',
  'Wieniec\t564\t505\t2\t1\t\t\t\t',
  'Półka\t564\t490\t2\t1\t\t\t\t',
  'Listwa\t564\t100\t4\t\t\t\t\t',
  'Front\t716\t296\t2\t1\t1\t1\t1\t',
  'Cokół\t600\t100\t1\tG\t\t\t\t',
].join('\n');

/** Plik o układzie zakładek i kolumn takim, jak z programu do projektowania mebli. */
export async function plikZProgramu(zakladka = 'Lista rozkrojów skumulowany'): Promise<Buffer> {
  const w = new ExcelJS.Workbook();
  w.addWorksheet('Lista rozkrojów').addRows([['Ilość', 'Pozycja', 'Oznaczenie', 'Długość wymiar stały (mm)', 'Szerokość wymiar stały (mm)', 'Grubość wymiar stały (mm)'], ['Korpus', 'Przykład'], [9, 'A/1', 'Zła zakładka', 111, 111, 18]]);
  w.addWorksheet(zakladka).addRows([
    ['Ilość', 'Oznaczenie', 'Długość wymiar stały (mm)', 'Szerokość wymiar stały (mm)', 'Grubość wymiar stały (mm)', 'Numer rysunku', 'Nr części'],
    [2, 'Lewa strona korpusu, Prawa strona korpusu', 1200, 200, 18, 'X-1, X-2', 'X-3, X-4'],
    [1, 'Wieniec dolny', 764, 200, 36, 'X-5', 'X-6'],
    [1, 'Ścianka tylna korpusu', 1170, 790, 3, 'X-7', 'X-8'],
    [2, 'Drzwi', 1196, 396.5, 18, 'X-9', 'X-10'],
  ]);
  w.addWorksheet('Wykaz artykułów skumulowany').addRows([
    ['Ilość', 'Nr ident.', 'Nr art.', 'Oznaczenie', 'Kolor/Powierzchnia'],
    [6, '00012345', 'Z-1', 'Zawias', 'niklowany'],
    [1, '00054321', 'Z-2', 'Zawieszka', 'biała'],
  ]);
  return Buffer.from(await w.xlsx.writeBuffer());
}

export async function wczytajListe(page: Page) {
  await page.getByTestId('plik-listy').setInputFiles({ name: 'lista.csv', mimeType: 'text/csv', buffer: Buffer.from(LISTA) });
}

/** Testy nie łączą się z prawdziwą bazą zleceń. */
export const test = base.extend({
  context: async ({ context }, uzyj) => {
    await context.route(/dexie\.cloud/, (trasa) => trasa.abort());
    await uzyj(context);
  },
});
