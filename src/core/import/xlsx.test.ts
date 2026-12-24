import ExcelJS from 'exceljs';
import { strToU8, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { importuj, zgadnijMapowanie } from './tabela';
import { czytajArtykuly } from './artykuly';
import { czytajPlikMebla } from './xlsx';

const czytajListeRozkrojow = (p: Uint8Array) => {
  const { lista, bladListy } = czytajPlikMebla(p);
  if (bladListy !== null) throw new Error(bladListy);
  return lista;
};

const NAGLOWEK = ['Ilość', 'Oznaczenie', 'Długość wymiar stały (mm)', 'Szerokość wymiar stały (mm)', 'Grubość wymiar stały (mm)', 'Numer rysunku', 'Nr części'];

async function plik(wiersze: ExcelJS.CellValue[][], zakladka = 'Lista rozkrojów skumulowany') {
  const w = new ExcelJS.Workbook();
  w.addWorksheet('Lista rozkrojów').addRow(['inna zakładka']);
  w.addWorksheet(zakladka).addRows(wiersze);
  return new Uint8Array(await w.xlsx.writeBuffer());
}

/** Ręcznie zapisany plik, żeby sprawdzić zapisy, których ExcelJS nie tworzy. */
const surowy = (arkusz: string, teksty = '', cel = 'worksheets/sheet1.xml') => zipSync({
  'xl/workbook.xml': strToU8('<x:workbook><x:sheets><x:sheet name="Lista rozkrojów skumulowanych" sheetId="1" r:id="rId7"/></x:sheets></x:workbook>'),
  'xl/_rels/workbook.xml.rels': strToU8(`<Relationships><Relationship Target="${cel}" Id="rId7"/></Relationships>`),
  'xl/sharedStrings.xml': strToU8(`<sst>${teksty}</sst>`),
  'xl/worksheets/sheet1.xml': strToU8(`<worksheet><sheetData>${arkusz}</sheetData></worksheet>`),
});

describe('plik Excel z listą rozkrojów', () => {
  it('przenosi ilość, opis, wymiary i grubość z właściwej zakładki', async () => {
    const t = czytajListeRozkrojow(await plik([NAGLOWEK, [2, 'Lewa strona, "Prawa" <strona> & plecy', 1300, 180, 18, 'R-1', 'C-1'], [1, 'Drzwi', 1296, 401.5, 18, 'R-2', 'C-2'], [], [1, 'Plecy', 1270, 798, 3]]));
    const { mapowanie, poczatek } = zgadnijMapowanie(t);
    const w = importuj(t, mapowanie, poczatek);
    expect(w.wiersze.map(({ dane, grubosc }) => [dane.opis, dane.dlugosc, dane.szerokosc, dane.sztuki, grubosc, dane.uwagi])).toEqual([
      ['Lewa strona, "Prawa" <strona> & plecy', '1300', '180', '2', '18', ''],
      ['Drzwi', '1296', '401,5', '1', '18', ''],
      ['Plecy', '1270', '798', '1', '3', ''],
    ]);
    expect(w.pominiete).toBe(0);
  });

  it('czyta wynik formuły i tekst z formatowaniem', async () => {
    expect(czytajListeRozkrojow(await plik([[{ formula: '700+20.5', result: 720.5 }, { richText: [{ text: 'Bok ' }, { text: 'lewy', font: { bold: true } }] }]]))).toEqual([['720,5', 'Bok lewy']]);
  });

  it('zachowuje puste komórki, zaokrągla jak Excel i czyta różne zapisy XML', () => {
    const arkusz = '<row r="1"><c r="A1" s="3"/><c r="B1" t="s"><v>0</v></c><c r="AA1"><v>401.49999999999999</v></c></row><row/><row><c t="inlineStr"><is><t>a&#322;b</t></is></c><c><v>774.0</v></c></row>';
    const teksty = '<si><r><t xml:space="preserve">Pó</t></r><r><t>łka</t></r><rPh sb="0" eb="1"><t>zły</t></rPh></si>';
    for (const cel of ['worksheets/sheet1.xml', '/xl/worksheets/sheet1.xml']) {
      const t = czytajListeRozkrojow(surowy(arkusz, teksty, cel));
      expect(t[0]).toHaveLength(27);
      expect([t[0]?.[0], t[0]?.[1], t[0]?.[26]]).toEqual(['', 'Półka', '401,5']);
      expect(t[1]).toEqual(['ałb', '774']);
    }
  });

  it('czyta wykaz artykułów i zachowuje zera na początku numerów', async () => {
    const w = new ExcelJS.Workbook();
    w.addWorksheet('Wykaz artykułów').addRows([['Ilość', 'Nr ident.'], [9, 'zła zakładka']]);
    w.addWorksheet('Wykaz artykułów skumulowany').addRows([['Ilość', 'Nr ident.', 'Nr art.', 'Oznaczenie', 'Kolor/Powierzchnia'], [6, '00012345', ' 71X', 'Zawias', 'niklowany'], [1.5, '00054321', '', 'Listwa', '']]);
    const { artykuly, bladListy } = czytajPlikMebla(new Uint8Array(await w.xlsx.writeBuffer()));
    expect(bladListy).toContain('nie ma zakładki');
    expect(artykuly && czytajArtykuly(artykuly)).toEqual([
      { ilosc: '6', nrIdent: '00012345', nrArt: '71X', nazwa: 'Zawias', kolor: 'niklowany' },
      { ilosc: '1,5', nrIdent: '00054321', nrArt: '', nazwa: 'Listwa', kolor: '' },
    ]);
    expect(czytajPlikMebla(await plik([NAGLOWEK])).artykuly).toBeNull();
    expect(czytajArtykuly([['Ilość', 'Oznaczenie'], ['1', 'Zawias']])).toBeNull();
  });

  it('zły plik opisuje po polsku', async () => {
    const inny = await plik([NAGLOWEK], 'Arkusz');
    expect(() => czytajListeRozkrojow(inny)).toThrow('W pliku nie ma zakładki „Lista rozkrojów skumulowany”. Zakładki w pliku: „Lista rozkrojów”, „Arkusz”.');
    expect(() => czytajListeRozkrojow(strToU8('to nie zip'))).toThrow('nie da się odczytać');
    expect(() => czytajListeRozkrojow(zipSync({ 'a.txt': strToU8('a') }))).toThrow('To nie jest plik Excela');
  });
});
