import { describe, expect, it } from 'vitest';
import { nazwaTymczasowa } from '../model/nazwaPlyty';
import { type Material, USTAWIENIA_DOMYSLNE } from '../model/schemat';
import { BIEL } from '../testy/dane';
import { listaGrubosci, nadajKod, nadajKodPlycie, numeryPozycji, plytaDlaKodu, uzupelnijPlyty, znajdzKod } from './kody';
import { polacz } from './rekordy';
import { nowyWiersz } from './wiersz';
import type { Zlecenie } from './zlecenie';

const BEZ_KODU: Material = { ...BIEL, id: 'm18', nazwa: nazwaTymczasowa(18, []) };
const HDF: Material = { ...BIEL, id: 'hdf', nazwa: 'HDF', grubosc: 3 };
const W960 = plytaDlaKodu('W960', BEZ_KODU, false, []);
const w = (id: string, materialId: string) => nowyWiersz(id, materialId, { opis: id });
const zl = (materialy: Material[], wiersze: Zlecenie['wiersze']): Zlecenie => ({ nazwa: '', materialy, wiersze, resztki: [], ustawienia: USTAWIENIA_DOMYSLNE, artykuly: [] });
const plyty = (z: Zlecenie) => z.wiersze.map((x) => `${x.id}:${z.materialy.find((m) => m.id === x.materialId)?.nazwa ?? 'BRAK'}`);

describe('kody płyt przy formatkach', () => {
  const z = zl([BEZ_KODU, HDF, W960], [w('bok', 'm18'), w('plecy', 'hdf'), w('drzwi', W960.id), w('półka', 'm18')]);

  it('jedna lista i wspólna numeracja dla grubości, niezależnie od kodu', () => {
    expect(listaGrubosci(z, 18).map((x) => x.id)).toEqual(['bok', 'drzwi', 'półka']);
    expect([...numeryPozycji(z)]).toEqual([['bok', 1], ['drzwi', 2], ['półka', 3], ['plecy', 1]]);
  });

  it('znajduje kod bez względu na wielkość liter, ale tylko w tej samej grubości', () => {
    expect(znajdzKod(z.materialy, 18, ' w960 ')).toBe(W960);
    expect(znajdzKod(z.materialy, 3, 'W960')).toBeUndefined();
  });

  it('nadaje kod, a płyta bez kodu znika z ostatnią formatką', () => {
    const raz = nadajKod(z, 'bok', W960);
    expect(plyty(raz)).toEqual(['bok:W960', 'plecy:HDF', 'drzwi:W960', 'półka:Płyta 18 mm']);
    expect(nadajKod(raz, 'półka', W960).materialy).toEqual([HDF, W960]);
    expect(nadajKod(z, 'bok', HDF)).toBe(z);
  });

  it('płyta z ustawieniami zostaje, nawet gdy nie ma już formatek', () => {
    const debowa = plytaDlaKodu('H1180', BEZ_KODU, true, []);
    const zDebem = nadajKod(z, 'drzwi', debowa);
    expect(nadajKod(zDebem, 'drzwi', BEZ_KODU).materialy).toContain(debowa);
  });

  it('kod wpisany dla całej płyty łączy się z istniejącym', () => {
    const resztka = { id: 'r', materialId: 'm18', dlugosc: 500, szerokosc: 400, sztuki: 1 };
    const p = nadajKodPlycie({ ...z, resztki: [resztka] }, 'm18', 'w960', false);
    expect(plyty(p)).toEqual(['bok:W960', 'plecy:HDF', 'drzwi:W960', 'półka:W960']);
    expect(p.resztki).toEqual([{ ...resztka, materialId: W960.id }]);
    const nowy = nadajKodPlycie(z, 'm18', ' H1180 ', true);
    expect(nowy.materialy[0]).toEqual({ ...BEZ_KODU, nazwa: 'H1180', uslojenie: true });
  });

  it('gdy dwie osoby dodadzą kody jednocześnie, żadna formatka nie traci płyty', () => {
    const start = zl([BEZ_KODU], [w('a', 'm18'), w('b', 'm18'), w('c', 'm18')]);
    const h = plytaDlaKodu('H1180 | dąb', BEZ_KODU, true, []);
    const moje = nadajKod(start, 'a', W960);
    const cudze = nadajKod(start, 'b', h);
    const razem = polacz(start, moje, cudze);
    expect(plyty(razem)).toEqual(['a:W960', 'b:H1180 | dąb', 'c:Płyta 18 mm']);
    // W bazie została tylko lista płyt jednej osoby.
    expect(uzupelnijPlyty({ ...razem, materialy: [BEZ_KODU] }).materialy).toEqual([BEZ_KODU, W960, h]);
  });
});
