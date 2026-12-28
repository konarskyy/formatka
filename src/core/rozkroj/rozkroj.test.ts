import { describe, expect, it } from 'vitest';
import { USTAWIENIA_DOMYSLNE } from '../model/schemat';
import { metryOkleiny } from '../okleina/metry';
import { BIEL, formatka, ZAMOWIENIE_KORPUSY } from '../testy/dane';
import { kolejnoscCiec } from './ciecia';
import { type DaneRozkroju, rozkroj } from './rozkroj';
import { najwiekszaResztka } from './szukanie';

const licz = (d: Partial<DaneRozkroju>) => {
  const [wynik] = rozkroj({ formatki: [], materialy: [BIEL], resztki: [], ustawienia: USTAWIENIA_DOMYSLNE, ...d });
  if (!wynik) throw new Error('Brak wyniku');
  return wynik;
};
const ile = (w: ReturnType<typeof licz>) => w.arkusze.reduce((s, a) => s + a.sztuki.length, 0);

describe('rozkrój', () => {
  it('test akceptacyjny: 15 sztuk na 1 płycie, wykorzystanie 65,1%', () => {
    const w = licz({
      formatki: [
        formatka('a', 720, 505, 4), formatka('b', 564, 505, 2), formatka('c', 564, 490, 2),
        formatka('d', 713, 596, 2), formatka('e', 564, 100, 4), formatka('f', 1200, 100, 1),
      ],
    });
    expect(w.niezmieszczone).toEqual([]);
    expect(ile(w)).toBe(15);
    expect(w.liczbaPlyt).toBe(1);
    expect((w.wykorzystanie * 100).toFixed(1)).toBe('65.1');
  });

  it('prawdziwe zamówienie: 33 sztuki na 2 płytach i 27,0 m okleiny', () => {
    const w = licz({ formatki: ZAMOWIENIE_KORPUSY });
    expect(ile(w)).toBe(33);
    expect(w.liczbaPlyt).toBe(2);
    expect(w.wykorzystanie * 2 * 2.8 * 2.07).toBeCloseTo(8.395716, 6);
    // Próg pilnuje jakości szukania: resztka ma co najmniej 2,0 m².
    expect(najwiekszaResztka({ arkusze: w.arkusze, nieulozone: [] }) / 1e10).toBeGreaterThan(2);
    expect(metryOkleiny(ZAMOWIENIE_KORPUSY).get('1')).toBeCloseTo(27.006, 6);
  });

  it('daje ten sam wynik dla tych samych danych, także przy innej kolejności na liście', () => {
    const a = licz({ formatki: ZAMOWIENIE_KORPUSY });
    expect(licz({ formatki: ZAMOWIENIE_KORPUSY })).toEqual(a);
    expect(licz({ formatki: ZAMOWIENIE_KORPUSY.toReversed() })).toEqual(a);
  });

  it('formatka równa obszarowi po obrzynaniu mieści się, o 0,01 mm większa już nie', () => {
    expect(licz({ formatki: [formatka('a', 2780, 2050, 1)] }).liczbaPlyt).toBe(1);
    const w = licz({ formatki: [formatka('a', 2780.01, 2050, 2)] });
    expect(w.arkusze).toEqual([]);
    expect(w.niezmieszczone).toEqual([{ formatkaId: 'a', sztuki: 2, powod: 'Po obrzynaniu mieści się najwyżej 2780 × 2050 mm. Popraw wymiar albo podziel element.' }]);
  });

  it('uwzględnia rzaz: dwie połówki mieszczą się dopiero po odjęciu 5 mm', () => {
    expect(licz({ formatki: [formatka('a', 1387.5, 2050, 2)] }).liczbaPlyt).toBe(1);
    expect(licz({ formatki: [formatka('a', 1387.51, 2050, 2)] }).liczbaPlyt).toBe(2);
  });

  it('przy usłojeniu nie obraca i podaje powód', () => {
    const w = licz({ formatki: [formatka('a', 500, 2500, 1)], materialy: [{ ...BIEL, uslojenie: true }] });
    expect(w.niezmieszczone[0]?.powod).toContain('materiał ma usłojenie');
    expect(licz({ formatki: [formatka('a', 500, 2500, 1, { obrot: false })] }).niezmieszczone[0]?.powod).toContain('obrót jest wyłączony');
    expect(licz({ formatki: [formatka('a', 500, 2500, 1)] }).niezmieszczone).toEqual([]);
  });

  it('najpierw zużywa własne resztki, ale tylko tyle, ile ich jest', () => {
    const resztki = [{ id: 'r', materialId: BIEL.id, dlugosc: 620, szerokosc: 420, sztuki: 1 }];
    const jedna = licz({ formatki: [formatka('a', 600, 400, 1)], resztki });
    expect(jedna.liczbaPlyt).toBe(0);
    const dwie = licz({ formatki: [formatka('a', 600, 400, 2)], resztki });
    expect(dwie.arkusze.map((a) => a.arkusz.rodzaj)).toEqual(['resztka', 'plyta']);
  });

  it('formatkę pasującą tylko na resztkę zgłasza, gdy resztek zabraknie', () => {
    const w = licz({
      formatki: [formatka('a', 3000, 300, 2)],
      resztki: [{ id: 'r', materialId: BIEL.id, dlugosc: 3100, szerokosc: 400, sztuki: 1 }],
    });
    expect(ile(w)).toBe(1);
    expect(w.niezmieszczone).toMatchObject([{ formatkaId: 'a', sztuki: 1 }]);
  });

  it('liczy każdy materiał osobno i odrzuca nieznany', () => {
    const hdf = { ...BIEL, id: 'hdf', grubosc: 3 };
    const formatki = [formatka('a', 500, 500, 1), formatka('b', 500, 500, 1, { materialId: 'hdf' })];
    const w = rozkroj({ formatki, materialy: [BIEL, hdf], resztki: [], ustawienia: USTAWIENIA_DOMYSLNE });
    expect(w.map((x) => [x.materialId, x.liczbaPlyt])).toEqual([['biel', 1], ['hdf', 1]]);
    expect(() => licz({ formatki, materialy: [BIEL] })).toThrow('nieznany materiał');
  });

  it('kolejność cięć zaczyna od obrzynania, a długość cięcia zgadza się z ręcznym rachunkiem', () => {
    const w = licz({ formatki: [formatka('a', 2780, 1000, 1)] });
    const [arkusz] = w.arkusze;
    if (!arkusz) throw new Error('Brak arkusza');
    expect(kolejnoscCiec(arkusz).map((c) => c.rodzaj)).toEqual(['obrzynanie', 'obrzynanie', 'obrzynanie', 'obrzynanie', 'podzial']);
    // 2 × 2800 + 2 × 2050 obrzynania + jedno cięcie 2780
    expect(w.dlugoscCieciaMb).toBeCloseTo(12.48, 9);
  });
});
