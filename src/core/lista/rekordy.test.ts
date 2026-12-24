import { describe, expect, it } from 'vitest';
import { BIEL } from '../testy/dane';
import { USTAWIENIA_DOMYSLNE } from '../model/schemat';
import { naPozycje, polacz, roznicaNaglowka, roznicaPozycji, type TrescNaglowka, trescNaglowka, zRekordow } from './rekordy';
import type { Zestaw } from './artykuly';
import { nowyWiersz, type Wiersz } from './wiersz';
import type { Zlecenie } from './zlecenie';

const w = (id: string, dane: Partial<Wiersz> = {}) => nowyWiersz(id, BIEL.id, { opis: id, ...dane });
const zl = (wiersze: Wiersz[], nazwa = 'Kuchnia'): Zlecenie => ({ nazwa, materialy: [BIEL], resztki: [], ustawienia: USTAWIENIA_DOMYSLNE, wiersze, artykuly: [] });
const zestaw = (id: string): Zestaw => ({ id, mebel: id, artykuly: [{ ilosc: '2', nrIdent: '001', nrArt: '', nazwa: 'Zawias', kolor: '' }] });
const opisy = (z: Zlecenie) => z.wiersze.map((x) => `${x.opis}:${x.dlugosc}`);

describe('rekordy w bazie', () => {
  it('zapis i odczyt niczego nie zmienia', () => {
    const z = zl([w('a', { krawedzie: ['1', '', '42x2', ''], uwagi: 'a|b' }), w('b', { obrot: false, dlugosc: 'abc' })]);
    expect(zRekordow(trescNaglowka(z), naPozycje('z', z.wiersze, []).reverse())).toEqual(z);
    expect(zRekordow({ ...trescNaglowka(z), materialy: '{' }, [])).toBeNull();
  });

  it('artykuły każdego mebla są w osobnym polu, a starszy zapis ich nie ma', () => {
    const z = { ...zl([w('a')]), artykuly: [zestaw('m1'), zestaw('m2')] };
    const n = trescNaglowka(z);
    expect(zRekordow(n, naPozycje('z', z.wiersze, []))).toEqual(z);
    expect(zRekordow(trescNaglowka(zl([])), [])?.artykuly).toEqual([]);
    const { id, mebel, artykuly } = zestaw('m1');
    expect(trescNaglowka({ ...z, artykuly: [{ artykuly, mebel, id }, zestaw('m2')] })).toEqual(n);
    const bezPierwszego = { ...z, artykuly: [zestaw('m2'), zestaw('m3')] };
    const roznica = roznicaNaglowka(n, trescNaglowka(bezPierwszego));
    expect(roznica).toEqual({ artykuly_m1: '', artykuly_m3: JSON.stringify(zestaw('m3')) });
    expect(zRekordow({ ...n, ...roznica } as TrescNaglowka, [])?.artykuly).toEqual(bezPierwszego.artykuly);
  });

  it('wstawienie pozycji nie zmienia rekordów sąsiadów', () => {
    const stare = naPozycje('z', [w('a'), w('b'), w('c')], []);
    const nowe = naPozycje('z', [w('a'), w('x'), w('y'), w('b'), w('c'), w('k')], stare);
    expect(nowe.map((p) => p.id)).toEqual([...nowe].sort((p, q) => p.lp - q.lp).map((p) => p.id));
    expect(nowe.filter((p) => ['a', 'b', 'c'].includes(p.id))).toEqual(stare);
  });

  it('zmiana jednego pola daje różnicę tylko w tym polu', () => {
    const [s] = naPozycje('z', [w('a')], []);
    const [n] = naPozycje('z', [w('a', { dlugosc: '700' })], s ? [s] : []);
    expect(s && n && roznicaPozycji(s, n)).toEqual({ dlugosc: '700' });
  });
});

describe('łączenie zmian dwóch osób', () => {
  const wspolne = zl([w('a', { dlugosc: '100' }), w('b', { dlugosc: '200' })]);

  it('zachowuje zmiany w różnych pozycjach, polach i nazwie', () => {
    const ekran = zl([w('a', { dlugosc: '101' }), w('b', { dlugosc: '200' })]);
    const baza = zl([w('a', { dlugosc: '100', szerokosc: '50' }), w('b', { dlugosc: '222' })], 'Nowa nazwa');
    const p = polacz(wspolne, ekran, baza);
    expect(p.nazwa).toBe('Nowa nazwa');
    expect(opisy(p)).toEqual(['a:101', 'b:222']);
    expect(p.wiersze[0]?.szerokosc).toBe('50');
  });

  it('zachowuje pozycje dodane przez obie osoby', () => {
    const ekran = zl([...wspolne.wiersze, w('moja')]);
    const [a, b] = wspolne.wiersze;
    if (!a || !b) throw new Error('brak wierszy');
    expect(opisy(polacz(wspolne, ekran, zl([a, w('cudza'), b]))).map((x) => x.split(':')[0])).toEqual(['a', 'cudza', 'b', 'moja']);
  });

  it('łączy artykuły dodane i usunięte przez obie osoby', () => {
    const z = (...id: string[]) => ({ ...wspolne, artykuly: id.map(zestaw) });
    expect(polacz(z('a', 'b', 'c'), z('b', 'c', 'moje'), z('a', 'b', 'cudze')).artykuly.map((x) => x.id)).toEqual(['b', 'cudze', 'moje']);
  });

  it('usuwa pozycję usuniętą przez jedną osobę, ale nie gubi zmienionej', () => {
    expect(opisy(polacz(wspolne, wspolne, zl(wspolne.wiersze.slice(1))))).toEqual(['b:200']);
    expect(opisy(polacz(wspolne, zl(wspolne.wiersze.slice(1)), wspolne))).toEqual(['b:200']);
    const ekran = zl([w('a', { dlugosc: '999' }), w('b', { dlugosc: '200' })]);
    expect(opisy(polacz(wspolne, ekran, zl(wspolne.wiersze.slice(1))))).toEqual(['a:999', 'b:200']);
  });
});
