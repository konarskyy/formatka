import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { BIEL, formatka } from '../testy/dane';
import { czyGilotynowy, sprawdzUklad } from './kontrola';
import { rozkroj } from './rozkroj';
import type { Arkusz, Sztuka, Uklad, Wezel } from './typy';

const mm = (min: number, max: number) => fc.integer({ min: min * 100, max: max * 100 }).map((x) => x / 100);
const lista = fc.array(fc.record({ d: mm(40, 3000), s: mm(40, 2200), n: fc.integer({ min: 1, max: 5 }), obrot: fc.boolean() }), { minLength: 1, maxLength: 10 });
const resztki = fc.array(fc.record({ d: mm(100, 1500), s: mm(100, 1000), n: fc.integer({ min: 1, max: 2 }) }), { maxLength: 3 });

/** Odtwarza cięcia z drzewa i sprawdza, że każda część powstaje z cięcia przez całą szerokość. */
function sprawdzDrzewo(w: Wezel, o: { x: number; y: number; w: number; h: number }, rzaz: number): number {
  if (w.typ === 'wolne') { expect(w.obszar).toEqual(o); return 0; }
  if (w.typ === 'formatka') { expect({ x: w.sztuka.x, y: w.sztuka.y, w: w.sztuka.w, h: w.sztuka.h }).toEqual(o); return 1; }
  expect(w.obszar).toEqual(o);
  const wzdluz = w.kierunek === 'wzdluz';
  const a = wzdluz ? { ...o, h: w.pozycja - o.y } : { ...o, w: w.pozycja - o.x };
  const start = w.pozycja + rzaz;
  const b = wzdluz ? { ...o, y: start, h: o.y + o.h - start } : { ...o, x: start, w: o.x + o.w - start };
  if (!w.b) expect(wzdluz ? b.h : b.w).toBeLessThanOrEqual(0);
  return sprawdzDrzewo(w.a, a, rzaz) + (w.b ? sprawdzDrzewo(w.b, b, rzaz) : 0);
}

describe('własności rozkroju', () => {
  it('losowe listy: poprawny układ, komplet sztuk i wykonalne cięcia', () => {
    fc.assert(
      fc.property(lista, resztki, fc.constantFrom(0, 3.2, 5), fc.constantFrom(0, 10), fc.boolean(), (l, r, rzaz, obrzynanie, uslojenie) => {
        const formatki = l.map((x, i) => formatka(`f${i}`, x.d, x.s, x.n, { obrot: x.obrot }));
        const [w] = rozkroj({
          formatki, materialy: [{ ...BIEL, uslojenie }], proby: 30,
          resztki: r.map((x, i) => ({ id: `r${i}`, materialId: BIEL.id, dlugosc: x.d, szerokosc: x.s, sztuki: x.n })),
          ustawienia: { rzaz, obrzynanie, obrzynajResztki: true, odejmujOkleine: false },
        });
        if (!w) throw new Error('Brak wyniku');
        const ulozone = w.arkusze.reduce((s, a) => s + a.sztuki.length, 0);
        expect(ulozone + w.niezmieszczone.reduce((s, x) => s + x.sztuki, 0)).toBe(formatki.reduce((s, f) => s + f.sztuki, 0));
        for (const a of w.arkusze) {
          const t = a.arkusz.obrzynanie;
          const obszar = { x: t, y: t, w: a.arkusz.dlugosc - 2 * t, h: a.arkusz.szerokosc - 2 * t };
          expect(sprawdzDrzewo(a.drzewo, obszar, Math.round(rzaz * 100))).toBe(a.sztuki.length);
          if (uslojenie) expect(a.sztuki.every((s) => !s.obrocona)).toBe(true);
        }
      }),
      { numRuns: 300, seed: 7 },
    );
  });
});

describe('kontrola układu wykrywa błędy', () => {
  const plyta: Arkusz = { rodzaj: 'plyta', resztkaId: null, dlugosc: 1000, szerokosc: 1000, obrzynanie: 10 };
  const sztuka: Sztuka = { formatkaId: 'a', dlugosc: 300, szerokosc: 200, obrot: false };
  const p = (x: number, y: number, w = 300, h = 200, obrocona = false) => ({ formatkaId: 'a', x, y, w, h, obrocona });
  const uklad = (...sztuki: ReturnType<typeof p>[]): Uklad => ({
    arkusze: [{ arkusz: plyta, sztuki, wolne: [], drzewo: { typ: 'wolne', obszar: { x: 0, y: 0, w: 0, h: 0 } } }], nieulozone: [],
  });
  const sprawdz = (u: Uklad, n: number) => sprawdzUklad(u, Array.from({ length: n }, () => sztuka), [], plyta, 5).join();

  it.each([
    ['poprawny', uklad(p(10, 10), p(315, 10)), 2, ''],
    ['za blisko', uklad(p(10, 10), p(314, 10)), 2, 'bliżej niż rzaz'],
    ['poza płytą', uklad(p(9, 10)), 1, 'poza płytę'],
    ['brak sztuki', uklad(p(10, 10)), 2, 'ma być 2 szt., jest 1'],
    ['niedozwolony obrót', uklad(p(10, 10, 200, 300, true)), 1, 'niedozwolony obrót'],
  ])('%s', (_, u, n, blad) => {
    if (blad) expect(sprawdz(u, n)).toContain(blad);
    else expect(sprawdz(u, n)).toBe('');
  });

  it('układ „wiatraczek” nie jest gilotynowy', () => {
    const wiatraczek = [
      { x: 0, y: 0, w: 20, h: 10 }, { x: 20, y: 0, w: 10, h: 20 }, { x: 10, y: 20, w: 20, h: 10 }, { x: 0, y: 10, w: 10, h: 20 },
    ];
    expect(czyGilotynowy(wiatraczek, 0)).toBe(false);
    expect(czyGilotynowy(wiatraczek.slice(0, 3), 0)).toBe(true);
  });
});
