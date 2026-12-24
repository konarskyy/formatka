import { describe, expect, it } from 'vitest';
import { czytajLiczbe, naFormatke, nowyWiersz } from '../lista/wiersz';
import { importuj, podzielTabele, zgadnijMapowanie } from './tabela';

const wczytaj = (tekst: string) => {
  const t = podzielTabele(tekst);
  const { mapowanie, poczatek } = zgadnijMapowanie(t);
  return importuj(t, mapowanie, poczatek);
};

describe('import tabeli', () => {
  it('czyta fragment formularza Ergosfery z dwuwierszowym nagłówkiem i pustą kolumną', () => {
    const w = wczytaj([
      'L.P\tOPIS ELEMENTU\tDługość (mm)\tSzerokość (mm)\tIlość (szt)\t\tOklejanie\t\t\t\tCECHA ELEMENTU',
      '\t\t\t\t\t\tDług\tDług\tSzer\tSzer\t',
      '1\tBok\t757\t540\t2\t\t1\t\t\t\tfrez na plecy na 520',
      '2\tTrawers\t764\t80\t2\t\t1\tG\t\t\t',
      '3\t\t\t\t\t\t\t\t\t\t',
    ].join('\n'));
    expect(w.wiersze).toEqual([
      { opis: 'Bok', dlugosc: '757', szerokosc: '540', sztuki: '2', obrot: true, krawedzie: ['1', '', '', ''], uwagi: 'frez na plecy na 520' },
      { opis: 'Trawers', dlugosc: '764', szerokosc: '80', sztuki: '2', obrot: true, krawedzie: ['1', '42x2', '', ''], uwagi: '' },
    ]);
    expect(w.pominiete).toBe(2);
  });

  it('bez nagłówka rozpoznaje liczbę porządkową, opis i wymiary', () => {
    expect(wczytaj('1\tBok\t720\t505\t4\n2\tPółka\t564\t490\t2').wiersze.map((x) => [x.opis, x.dlugosc, x.szerokosc, x.sztuki])).toEqual([
      ['Bok', '720', '505', '4'], ['Półka', '564', '490', '2'],
    ]);
    expect(wczytaj('720\t505\t4').wiersze[0]).toMatchObject({ dlugosc: '720', szerokosc: '505', sztuki: '4' });
  });

  it('czyta CSV ze średnikami, cudzysłowami i przecinkiem dziesiętnym', () => {
    const w = wczytaj('\ufeffNazwa;Długość;Szerokość;Sztuk\r\n"Bok; ""lewy""";720,5;505;1\r\n');
    expect(w.wiersze[0]).toMatchObject({ opis: 'Bok; "lewy"', dlugosc: '720,5' });
  });

  it('nie gubi błędnych wartości i ostrzega o nieznanej okleinie', () => {
    const w = wczytaj('Opis\tDługość\tSzerokość\tIlość\tOklejanie\nBok\tabc\t500\t1\tX');
    expect(w.wiersze[0]?.dlugosc).toBe('abc');
    expect(w.ostrzezenia).toEqual(['Pozycja 1: nieznany rodzaj okleiny „X”. Ustaw go ręcznie.']);
  });
});

describe('wiersz listy', () => {
  it.each([['720', 720], ['720,5', 720.5], ['1 200 mm', 1200], ['1.200', Number.NaN], ['12a', Number.NaN], ['-5', Number.NaN], ['', Number.NaN]])('czyta „%s”', (t, v) => {
    expect(czytajLiczbe(t)).toBe(v);
  });

  it('pokazuje błąd przy właściwym polu', () => {
    expect(naFormatke(nowyWiersz('a', 'm', { dlugosc: '0', szerokosc: '500', sztuki: '1,5' })).bledy).toEqual({
      dlugosc: 'Wymiar musi być większy od zera.', sztuki: 'Liczba sztuk musi być całkowita.',
    });
    expect(naFormatke(nowyWiersz('a', 'm', { dlugosc: '700', szerokosc: '500', sztuki: '1', krawedzie: ['1', '', '2', ''] })).formatka?.oklejenie).toEqual({
      dluga1: { rodzaj: '1', grubosc: 1 }, dluga2: null, krotka1: { rodzaj: '2', grubosc: 2 }, krotka2: null,
    });
  });
});
