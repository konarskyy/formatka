import { readFileSync } from 'node:fs';
import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { importuj, podzielTabele, zgadnijMapowanie } from '../import/tabela';
import { naFormatke, nowyWiersz, type Wiersz } from '../lista/wiersz';
import type { ZapisaneZlecenie } from '../lista/zlecenie';
import { USTAWIENIA_DOMYSLNE } from '../model/schemat';
import { sumujArtykuly } from '../lista/artykuly';
import { arkuszArtykulow } from './arkusz';
import { naCsv } from './csv';
import { type DaneZamowienia, MAKS_POZYCJI, podzielNaFormularze, wypelnijFormularz } from './ergosfera';
import { czytajKopie, utworzKopie, zleceniaDoDopisania } from './kopia';

const szablon = new Uint8Array(readFileSync('src/szablony/ergosfera.xlsx'));
const DANE: DaneZamowienia = { zamawiajacy: 'Firma <A> & B', telefon: '000', email: 'a@example.com', data: '24.12.2026', nazwa: 'Kuchnia', plyta: 'Biały, 18 mm', obrzeze: 'Biały' };
const wiersze: Wiersz[] = [
  nowyWiersz('a', 'm', { opis: 'Bok; "lewy"', dlugosc: '757,25', szerokosc: '540', sztuki: '2', krawedzie: ['1', '', '2', '42x2'], uwagi: 'frez na plecy na 520' }),
  nowyWiersz('b', 'm', { opis: 'Wieniec', dlugosc: '414', szerokosc: '540', sztuki: '3', krawedzie: ['', '42x1', '', ''] }),
];
const formatki = wiersze.map((w) => naFormatke(w).formatka).filter((f) => f !== null);

async function otworz(plik: Uint8Array) {
  const w = new ExcelJS.Workbook();
  await w.xlsx.load(Buffer.from(plik) as unknown as ArrayBuffer);
  const s = w.worksheets[0];
  if (!s) throw new Error('brak arkusza');
  return s;
}

describe('formularz Ergosfery', () => {
  it('wpisuje każdą wartość do właściwej komórki', async () => {
    const s = await otworz(wypelnijFormularz(szablon, DANE, formatki));
    const w = (a: string) => s.getCell(a).value;
    expect(['C5', 'C6', 'C7', 'C9', 'C10', 'C13', 'C14'].map(w)).toEqual(['Firma <A> & B', '000', 'a@example.com', '24.12.2026', 'Kuchnia', 'Biały, 18 mm', 'Biały']);
    expect(['A', 'B', 'C', 'D', 'E', 'G', 'H', 'I', 'J', 'K'].map((k) => w(`${k}20`))).toEqual([1, 'Bok; "lewy"', 757.25, 540, 2, 1, null, 2, '42x2', 'frez na plecy na 520']);
    // Długość mniejsza od szerokości zostaje na swoim miejscu.
    expect(['A', 'B', 'C', 'D', 'E', 'G', 'H', 'I', 'J', 'K'].map((k) => w(`${k}21`))).toEqual([2, 'Wieniec', 414, 540, 3, null, '42x1', null, null, null]);
    expect(w('B22')).toBeNull();
    // Format „0” pokazałby 757,25 jako 757.
    expect(s.getCell('C20').numFmt ?? 'General').toBe('General');
    expect(s.getCell('D139').numFmt ?? 'General').toBe('General');
  });

  it('w każdym wierszu szablonu formuły odwołują się do tego samego wiersza', async () => {
    const s = await otworz(szablon);
    for (let r = 20; r < 20 + MAKS_POZYCJI; r++) {
      expect(s.getCell(`A${r}`).value).toBe(r - 19);
      for (const k of ['N', 'O', 'P', 'Q', 'R', 'S']) {
        const formula = s.getCell(`${k}${r}`).formula;
        expect(formula).toBeTruthy();
        expect(new Set([...formula.matchAll(/\b[A-Z](\d+)\b/g)].map((m) => m[1]))).toEqual(new Set([String(r)]));
      }
    }
  });

  it('szablon nie zawiera danych zamawiającego', async () => {
    const s = await otworz(szablon);
    for (const a of ['C5', 'C6', 'C7', 'C9', 'C10', 'C13', 'C14']) expect(s.getCell(a).value).toBeNull();
  });

  it('długą listę dzieli na kilka formularzy bez gubienia pozycji', () => {
    const [f] = formatki;
    if (!f) throw new Error('brak formatki');
    const dluga = Array.from({ length: 250 }, (_, i) => ({ ...f, id: String(i) }));
    expect(podzielNaFormularze(dluga).map((x) => x.length)).toEqual([120, 120, 10]);
    expect(podzielNaFormularze(dluga).flat()).toEqual(dluga);
    expect(() => wypelnijFormularz(szablon, DANE, dluga)).toThrow('120');
  });
});

it('CSV wczytuje się z powrotem bez zmian', () => {
  const tabela = podzielTabele(naCsv(wiersze, 18.5));
  const { mapowanie, poczatek } = zgadnijMapowanie(tabela);
  const wynik = importuj(tabela, mapowanie, poczatek);
  expect(wynik.wiersze.map((w, i) => nowyWiersz(wiersze[i]?.id ?? '', 'm', w.dane))).toEqual(wiersze);
  expect(wynik.wiersze.map((w) => w.grubosc)).toEqual(['18,5', '18,5']);
  expect(wynik.ostrzezenia).toEqual([]);
});

it('plik z artykułami zachowuje numery jako tekst, a ilości jako liczby', async () => {
  const a = { nrIdent: '00012345', nrArt: '7<1', nazwa: 'Zawias & "puszka"', kolor: '' };
  const s = await otworz(arkuszArtykulow(sumujArtykuly([{ id: '1', mebel: 'Szafka', artykuly: [{ ...a, ilosc: '6' }] }, { id: '2', mebel: 'Regał', artykuly: [{ ...a, ilosc: '3' }] }])));
  expect(s.name).toBe('Artykuły');
  expect(['A', 'B', 'C', 'D', 'F'].map((k) => s.getCell(`${k}2`).value)).toEqual([9, '00012345', '7<1', 'Zawias & "puszka"', 'Szafka: 6, Regał: 3']);
});

describe('kopia zapasowa', () => {
  const zlecenie: ZapisaneZlecenie = {
    id: 'z1', nazwa: 'Kuchnia', utworzono: '2026-12-24T10:00:00.000Z', zmieniono: '2026-12-24T11:00:00.000Z', wiersze, resztki: [], ustawienia: USTAWIENIA_DOMYSLNE, artykuly: [],
    materialy: [{ id: 'm', nazwa: 'Biały', grubosc: 18, plyta: { dlugosc: 2800, szerokosc: 2070 }, cena: null, uslojenie: false, obrzeze: '' }],
  };

  it('odtwarza zlecenia bez zmian i odrzuca obcy plik', () => {
    expect(czytajKopie(utworzKopie([zlecenie], '2026-12-24T12:00:00.000Z'))).toEqual([zlecenie]);
    expect(() => czytajKopie('{"a":1}')).toThrow('nie jest kopią');
    expect(() => czytajKopie('abc')).toThrow('nie jest kopią');
  });

  it('nigdy nie nadpisuje zlecenia z listy', () => {
    const nowsze = { ...zlecenie, zmieniono: '2026-12-25T11:00:00.000Z' };
    expect(zleceniaDoDopisania([], [zlecenie], () => 'nowe')).toEqual([zlecenie]);
    expect(zleceniaDoDopisania([zlecenie], [zlecenie], () => 'nowe')).toEqual([]);
    expect(zleceniaDoDopisania([nowsze], [zlecenie], () => 'nowe')).toEqual([{ ...zlecenie, id: 'nowe', nazwa: 'Kuchnia (z kopii)' }]);
  });
});
