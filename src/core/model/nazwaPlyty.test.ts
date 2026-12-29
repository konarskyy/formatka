import { expect, it } from 'vitest';
import { BIEL } from '../testy/dane';
import { nazwaTymczasowa, plytyDoZamiany, wzorObrzeza, wzorPlyty } from './nazwaPlyty';

it('numeruje płyty tej samej grubości i nie bierze nazwy tymczasowej za wzór', () => {
  const pierwsza = { ...BIEL, nazwa: nazwaTymczasowa(18.5, []) };
  const druga = { ...BIEL, nazwa: nazwaTymczasowa(18.5, [pierwsza]) };
  expect([pierwsza.nazwa, druga.nazwa]).toEqual(['Płyta 18,5 mm', 'Płyta 18,5 mm (2)']);
  expect([wzorPlyty(pierwsza), wzorPlyty(druga), wzorObrzeza(druga)]).toEqual(['', '', '']);
});

it('obrzeże przejmuje wzór płyty, dopóki nie wpisano innego', () => {
  const m = { ...BIEL, nazwa: 'Egger W960 SM' };
  expect(wzorObrzeza(m)).toBe('Egger W960 SM');
  expect(wzorObrzeza({ ...m, obrzeze: 'Egger W1000' })).toBe('Egger W1000');
});

it('formatkę można przenieść tylko na płytę o tej samej grubości', () => {
  const fronty = { ...BIEL, id: 'fronty', nazwa: 'Egger H1180' };
  const plecy = { ...BIEL, id: 'plecy', nazwa: 'HDF', grubosc: 3 };
  expect(plytyDoZamiany([BIEL, plecy, fronty], BIEL.id)).toEqual([BIEL, fronty]);
  expect(plytyDoZamiany([BIEL, plecy, fronty], 'plecy')).toEqual([plecy]);
});
