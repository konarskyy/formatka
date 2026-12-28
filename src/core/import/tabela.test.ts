import { describe, expect, it } from 'vitest';
import { czytajLiczbe, naFormatke, nowyWiersz } from '../lista/wiersz';
import { MaterialSchemat } from '../model/schemat';
import { dobierzPlyte, importuj, nazwaMebla, opisZMeblem, podzielTabele, rozwarstwij, zgadnijMapowanie } from './tabela';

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
    expect(w.wiersze.map((x) => x.dane)).toEqual([
      { opis: 'Bok', dlugosc: '757', szerokosc: '540', sztuki: '2', obrot: true, krawedzie: ['1', '', '', ''], uwagi: 'frez na plecy na 520' },
      { opis: 'Trawers', dlugosc: '764', szerokosc: '80', sztuki: '2', obrot: true, krawedzie: ['1', '42x2', '', ''], uwagi: '' },
    ]);
    expect(w.pominiete).toBe(2);
  });

  it('bez nagłówka rozpoznaje liczbę porządkową, opis i wymiary', () => {
    expect(wczytaj('1\tBok\t720\t505\t4\n2\tPółka\t564\t490\t2').wiersze.map(({ dane: x }) => [x.opis, x.dlugosc, x.szerokosc, x.sztuki])).toEqual([
      ['Bok', '720', '505', '4'], ['Półka', '564', '490', '2'],
    ]);
    expect(wczytaj('720\t505\t4').wiersze[0]?.dane).toMatchObject({ dlugosc: '720', szerokosc: '505', sztuki: '4' });
  });

  it('czyta CSV ze średnikami, cudzysłowami i przecinkiem dziesiętnym', () => {
    const w = wczytaj('\ufeffNazwa;Długość;Szerokość;Sztuk\r\n"Bok; ""lewy""";720,5;505;1\r\n');
    expect(w.wiersze[0]?.dane).toMatchObject({ opis: 'Bok; "lewy"', dlugosc: '720,5' });
  });

  it('nie gubi błędnych wartości i ostrzega o nieznanej okleinie', () => {
    const w = wczytaj('Opis\tDługość\tSzerokość\tIlość\tOklejanie\nBok\tabc\t500\t1\tX');
    expect(w.wiersze[0]?.dane.dlugosc).toBe('abc');
    expect(w.ostrzezenia).toEqual(['Pozycja 1: nieznany rodzaj okleiny „X”. Ustaw go ręcznie.']);
  });
});

it('dokłada do opisu nazwę mebla z nazwy pliku', () => {
  expect(nazwaMebla('szafka nad umywalka\u0328 1.2.xlsx')).toBe('szafka nad umywalką 1.2');
  expect(opisZMeblem('szafka nad umywalką', 'Lewa strona korpusu, Prawa strona korpusu')).toBe('szafka nad umywalką: lewa strona korpusu, prawa strona korpusu');
  expect(opisZMeblem('Szafka', 'Ścianka HDF')).toBe('Szafka: ścianka HDF');
  expect(opisZMeblem('Szafka', 'HDF tył')).toBe('Szafka: HDF tył');
  expect(opisZMeblem(' ', 'Drzwi')).toBe('Drzwi');
  expect(opisZMeblem('Szafka', '')).toBe('Szafka');
});

describe('dobór płyty', () => {
  const plyta = (id: string, grubosc: number) => MaterialSchemat.parse({ id, nazwa: id, grubosc, plyta: { dlugosc: 2800, szerokosc: 2070 }, cena: null, uslojenie: false });
  const plyty = [plyta('a', 18), plyta('b', 18), plyta('c', 3)];

  it('nie wybiera płyty o innej grubości', () => {
    expect(dobierzPlyte('18', plyty, 'b')).toEqual({ rodzaj: 'plyta', materialId: 'b' });
    expect(dobierzPlyte('3', plyty, 'b')).toEqual({ rodzaj: 'plyta', materialId: 'c' });
    expect(dobierzPlyte('25', plyty, 'b')).toEqual({ rodzaj: 'nowa', grubosc: 25 });
  });

  it('element 36 mm skleja z dwóch sztuk płyty 18 mm', () => {
    expect(dobierzPlyte('36', plyty, 'b')).toEqual({ rodzaj: 'plyta', materialId: 'b' });
    expect(dobierzPlyte('36', plyty, 'c')).toEqual({ rodzaj: 'brak' });
    expect(dobierzPlyte('36', [plyta('c', 3)], 'c')).toEqual({ rodzaj: 'nowa', grubosc: 18 });
    // Prawdziwa płyta 36 mm, dodana do zlecenia, ma pierwszeństwo.
    expect(dobierzPlyte('36', [...plyty, plyta('d', 36)], 'b')).toEqual({ rodzaj: 'plyta', materialId: 'd' });

    const { dane } = wczytaj('Wieniec dolny\t774\t180\t3').wiersze[0] ?? {};
    if (!dane) throw new Error('brak wiersza');
    expect(rozwarstwij(dane, 36, 18)).toEqual({ ...dane, opis: 'Wieniec dolny (36 z 2 × 18)', sztuki: '6' });
    expect(rozwarstwij(dane, 18, 18)).toEqual(dane);
    expect(rozwarstwij({ ...dane, sztuki: 'x' }, 36, 18).sztuki).toBe('x');
  });

  it('pyta, gdy pasuje kilka płyt albo grubość jest nieczytelna', () => {
    expect(dobierzPlyte('18', plyty, 'c')).toEqual({ rodzaj: 'brak' });
    for (const g of ['', 'x', '0']) expect(dobierzPlyte(g, plyty, 'a')).toEqual({ rodzaj: 'brak' });
  });

  it('bez kolumny z grubością używa otwartej płyty', () => {
    expect(dobierzPlyte(null, plyty, 'c')).toEqual({ rodzaj: 'plyta', materialId: 'c' });
  });
});

describe('wiersz listy', () => {
  it.each([['720', 720], ['720,5', 720.5], ['720,25', 720.25], ['1 200 mm', 1200], ['1.200', Number.NaN], ['12a', Number.NaN], ['-5', Number.NaN], ['', Number.NaN]])('czyta „%s”', (t, v) => {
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
