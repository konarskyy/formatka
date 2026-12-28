import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { luk, przekatna } from './geometria';
import { rozstawElementow, rozstawOtworow } from './rozstaw';
import { PROWADNICE, SYSTEMY } from './systemySzuflad';
import { szufladySkrzynkowe, szufladySystemowe } from './szuflady';

describe('równy rozstaw', () => {
  it('liczy odstępy z luzem przy krawędziach i bez niego', () => {
    expect(rozstawElementow({ dlugosc: 1000, szerokosc: 100, ile: 4, przyKrawedziach: true }).dane).toEqual({ odstep: 12000, polozenia: [12000, 34000, 56000, 78000] });
    expect(rozstawElementow({ dlugosc: 1000, szerokosc: 100, ile: 4, przyKrawedziach: false }).dane).toEqual({ odstep: 20000, polozenia: [0, 30000, 60000, 90000] });
  });

  it('zaokrąglenia nie narastają, a elementy się nie nakładają', () => {
    fc.assert(fc.property(fc.integer({ min: 100000, max: 300000 }), fc.integer({ min: 100, max: 10000 }), fc.integer({ min: 2, max: 9 }), fc.boolean(), (l, s, ile, przyKrawedziach) => {
      const w = rozstawElementow({ dlugosc: l / 100, szerokosc: s / 100, ile, przyKrawedziach }).dane;
      if (!w) throw new Error('Brak wyniku');
      w.polozenia.forEach((x, i) => {
        expect(x).toBeGreaterThanOrEqual(i === 0 ? 0 : (w.polozenia[i - 1] ?? 0) + s);
        expect(x + s).toBeLessThanOrEqual(l);
        // Lewa i prawa strona są lustrzane z dokładnością do 0,01 mm.
        expect(Math.abs(x - (l - s - (w.polozenia[ile - 1 - i] ?? 0)))).toBeLessThanOrEqual(1);
      });
    }));
  });

  it('otwory: skrajne w podanych odległościach, a pojedynczy na środku', () => {
    expect(rozstawOtworow({ dlugosc: 700, odPoczatku: 50, odKonca: 50, ile: 4 }).dane).toEqual({ odstep: 20000, polozenia: [5000, 25000, 45000, 65000] });
    expect(rozstawOtworow({ dlugosc: 700, odPoczatku: 50, odKonca: 150, ile: 1 }).dane?.polozenia).toEqual([30000]);
  });

  it('wskazuje pole do poprawy', () => {
    expect(rozstawElementow({ dlugosc: 300, szerokosc: 100.5, ile: 3, przyKrawedziach: true }).bledy?.ile).toContain('301,5 mm');
    expect(rozstawElementow({ dlugosc: Number.NaN, szerokosc: 1, ile: 3, przyKrawedziach: true }).bledy).toHaveProperty('dlugosc');
    expect(rozstawOtworow({ dlugosc: 100, odPoczatku: 60, odKonca: 50, ile: 2 }).bledy).toHaveProperty('odKonca');
  });
});

describe('przekątna i łuk', () => {
  it('przekątna prostokąta', () => {
    expect(przekatna({ dlugosc: 300, szerokosc: 400 }).dane).toBe(50000);
    expect(przekatna({ dlugosc: 720, szerokosc: 564 }).dane).toBe(91460);
  });

  it('półokrąg i łuk płaski', () => {
    const pol = luk({ cieciwa: 200, znane: 'wysokosc', wartosc: 100, punkty: 2 }).dane;
    expect(pol).toEqual({ promien: 10000, wysokosc: 10000, dlugoscLuku: 31416, punkty: [{ x: 0, y: 0 }, { x: 10000, y: 10000 }, { x: 20000, y: 0 }] });
    // Trójkąt 300-400-500: cięciwa 800, promień 500, wysokość 200.
    expect(luk({ cieciwa: 800, znane: 'wysokosc', wartosc: 200 }).dane?.promien).toBe(50000);
    expect(luk({ cieciwa: 800, znane: 'promien', wartosc: 500 }).dane?.wysokosc).toBe(20000);
  });

  it('odrzuca łuk większy od półokręgu', () => {
    expect(luk({ cieciwa: 200, znane: 'wysokosc', wartosc: 101 }).bledy).toHaveProperty('wartosc');
    expect(luk({ cieciwa: 200, znane: 'promien', wartosc: 99 }).bledy).toHaveProperty('wartosc');
  });
});

describe('szuflady systemowe', () => {
  const dane = { szerokosc: 495, bok: 18, glebokosc: 380, ile: 2, system: 'legrabox', wysokosc: 'K', nl: null };

  it('LEGRABOX zgadza się z rysunkiem produkcyjnym Bluma od właściciela (LW 459, dno 424 × 340 i 424 × 290, tył 421 × 101 i 421 × 63)', () => {
    const k = szufladySystemowe(dane).dane;
    expect(k).toMatchObject({ lw: 459, nl: 350 });
    expect(k?.formatki.map((f) => [f.dlugosc, f.szerokosc, f.grubosc, f.sztuki])).toEqual([[424, 340, 16, 2], [421, 101, 16, 2]]);
    const m = szufladySystemowe({ ...dane, wysokosc: 'M', nl: 300 }).dane;
    expect(m?.formatki.map((f) => [f.dlugosc, f.szerokosc])).toEqual([[424, 290], [421, 63]]);
  });

  it.each([
    ['merivobox', 'N', [513, 474], [513, 60.5]],
    ['tandembox', 'M', [489, 476], [477, 84]],
    ['metabox', 'H', [533, 498], [533, 135]],
  ])('%s %s według katalogu, LW 564 i NL 500', (system, wysokosc, dno, tyl) => {
    expect(szufladySystemowe({ szerokosc: 600, bok: 18, glebokosc: 510, ile: 1, system, wysokosc, nl: null }).dane?.formatki.map((f) => [f.dlugosc, f.szerokosc])).toEqual([dno, tyl]);
  });

  it('dwa miejsca po przecinku przechodzą bez zaokrąglania', () => {
    const w = szufladySystemowe({ ...dane, szerokosc: 495.25 }).dane;
    expect(w?.lw).toBe(459.25);
    expect(w?.formatki.map((f) => f.dlugosc)).toEqual([424.25, 421.25]);
  });

  it('pilnuje głębokości korpusu', () => {
    expect(szufladySystemowe({ ...dane, glebokosc: 353 }).dane?.nl).toBe(350);
    expect(szufladySystemowe({ ...dane, glebokosc: 352.9 }).dane?.nl).toBe(300);
    expect(szufladySystemowe({ ...dane, nl: 400 }).bledy?.nl).toContain('403 mm');
    expect(szufladySystemowe({ ...dane, glebokosc: 200 }).bledy).toHaveProperty('glebokosc');
    expect(szufladySystemowe({ ...dane, szerokosc: 70 }).bledy).toHaveProperty('szerokosc');
  });

  it('długości prowadnic rosną, bo wybieramy ostatnią pasującą', () => {
    for (const { nl } of [...SYSTEMY.flatMap((s) => s.wysokosci), ...PROWADNICE]) expect(nl).toEqual([...nl].sort((a, b) => a - b));
  });
});

describe('szuflady skrzynkowe', () => {
  const dane = { szerokosc: 600, bok: 18, glebokosc: 510, ile: 2, prowadnica: 'movento760', nl: null, miejsce: null, dlugoscSzuflady: null, wysokosc: 150, grubosc: 16, gruboscDna: 3, rowek: 8, luzDna: 1 };
  const wymiary = (w: ReturnType<typeof szufladySkrzynkowe>) => w.dane?.formatki.map((f) => [f.dlugosc, f.szerokosc, f.grubosc, f.sztuki]);

  it('MOVENTO: SKW = LW - 42, SKL = NL - 10', () => {
    expect(wymiary(szufladySkrzynkowe(dane))).toEqual([[490, 150, 16, 4], [522, 150, 16, 4], [537, 473, 3, 2]]);
  });

  it('TANDEM na bok 17–19 mm: SKW = LW - 49 i inna grubość boku jest błędem', () => {
    expect(wymiary(szufladySkrzynkowe({ ...dane, prowadnica: 'tandem560f', grubosc: 18 }))?.[1]).toEqual([515, 150, 18, 4]);
    expect(szufladySkrzynkowe({ ...dane, prowadnica: 'tandem560f' }).bledy).toHaveProperty('grubosc');
    expect(szufladySkrzynkowe({ ...dane, grubosc: 18 }).bledy).toHaveProperty('grubosc');
  });

  it('prowadnice boczne: skrzynka z zewnątrz ma LW minus dwie prowadnice', () => {
    const boczne = { ...dane, prowadnica: 'boczne', miejsce: 12.7, dlugoscSzuflady: 500, grubosc: 18 };
    expect(wymiary(szufladySkrzynkowe(boczne))).toEqual([[500, 150, 18, 4], [502.6, 150, 18, 4], [517.6, 479, 3, 2]]);
    expect(szufladySkrzynkowe({ ...boczne, miejsce: null }).bledy).toHaveProperty('miejsce');
    expect(szufladySkrzynkowe({ ...boczne, dlugoscSzuflady: 511 }).bledy).toHaveProperty('dlugoscSzuflady');
  });

  it('odrzuca rowek i luz, przy których dno się nie utrzyma', () => {
    expect(szufladySkrzynkowe({ ...dane, rowek: 16 }).bledy).toHaveProperty('rowek');
    expect(szufladySkrzynkowe({ ...dane, luzDna: 16 }).bledy).toHaveProperty('luzDna');
  });
});
