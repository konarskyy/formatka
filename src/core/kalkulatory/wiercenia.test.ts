import { describe, expect, it } from 'vitest';
import { rozsun, STRONA, stronyWiercen } from './rysunekWiercen';
import { type DaneWiercen, planWiercen } from './wiercenia';
import { dobierzPuszke, liczbaZawiasow, minimalnaSzczelina, osieZawiasow, wagaFrontu } from './zawiasy';

const DANE: DaneWiercen = {
  wysokoscBoku: 720, glebokoscBoku: 510, gruboscBoku: 18, wieniec: 18,
  zPolkami: true, spodyPolek: null, ilePolek: 1, gruboscPolki: 18, cofnieciePolki: 20, osPodporki: 2.5, srednicaPodporki: 5, glebokoscPodporki: 10, podporkaPrzod: 37, podporkaTyl: 37,
  zFrontem: true, zastosowanie: 'nakladany', strona: 'lewa', wysokoscFrontu: 716, szerokoscFrontu: 396, gruboscFrontu: 18, material: 'wiorowa', nalozenie: 16, dolFrontu: 2,
  osie: null, zawiasOdDolu: 100, zawiasOdGory: 100, mocowanie: 'expando', kolkiPuszki: true, podniesienie: null,
};
const plan = (zmiany: Partial<DaneWiercen> = {}) => {
  const w = planWiercen({ ...DANE, ...zmiany });
  if (w.bledy) throw new Error(JSON.stringify(w.bledy));
  return w.dane;
};
const bledy = (zmiany: Partial<DaneWiercen>) => planWiercen({ ...DANE, ...zmiany }).bledy;

describe('dane zawiasu z karty Bluma', () => {
  it('odległość puszki zgadza się z tabelami „Drilling distance”', () => {
    expect(dobierzPuszke('nakladany', 14, 'wkrety')).toEqual([{ md: 0, tb: 3 }, { md: 3, tb: 6 }]);
    expect(dobierzPuszke('nakladany', 18, 'wkrety')).toEqual([{ md: 0, tb: 7 }]);
    expect(dobierzPuszke('nakladany', 5, 'wkrety')).toEqual([{ md: 9, tb: 3 }]);
    expect(dobierzPuszke('nakladany', 4, 'wkrety')).toEqual([]);
    expect(dobierzPuszke('nakladany', 8, 'expando')).toEqual([]);
    expect(dobierzPuszke('blizniaczy', 7.5, 'wkrety')).toEqual([{ md: 0, tb: 6 }]);
    expect(dobierzPuszke('blizniaczy', -4.5, 'wkrety')).toEqual([{ md: 9, tb: 3 }]);
    expect(dobierzPuszke('wpuszczany', -2, 'wkrety')).toEqual([{ md: 0, tb: 5 }]);
    expect(dobierzPuszke('wpuszczany', -7, 'wkrety')).toEqual([{ md: 3, tb: 3 }]);
  });

  it('liczba zawiasów rośnie z wysokością i wagą', () => {
    expect([750, 751, 1500, 2100, 2500, 2501].map((h) => liczbaZawiasow(h, 5))).toEqual([2, 3, 3, 4, 5, null]);
    expect([6, 6.1, 12.1, 17.1, 22.1].map((w) => liczbaZawiasow(700, w))).toEqual([2, 3, 4, 5, null]);
    // Tabela „Reference values for chipboard”, 19 mm: 1000 × 600 waży 7,8 kg.
    expect(wagaFrontu(1000, 600, 19, 680)).toBeCloseTo(7.75, 2);
  });

  it('szczelina: wartości pośrednie z niekorzystnego sąsiada', () => {
    expect(minimalnaSzczelina(18, 5)).toBe(0.8);
    expect(minimalnaSzczelina(22.5, 3.5)).toBe(2.2);
    expect(minimalnaSzczelina(28, 5)).toBeNull();
  });

  it('skrajne zawiasy w podanych odległościach, pozostałe równo', () => {
    expect(osieZawiasow(200000, 10000, 10000, 4)).toEqual([10000, 70000, 130000, 190000]);
  });
});

describe('plan wierceń', () => {
  it('otwory na boku i na froncie', () => {
    const p = plan();
    expect(p.kolizje).toEqual([]);
    expect(p).toMatchObject({ puszka: { md: 0, tb: 5 }, zawiasy: [10000, 61600], polki: [35100], zalecanaLiczba: 2 });
    const [lewy, prawy, front] = p.panele;
    // Oś zawiasu 100 mm od dołu frontu, front 2 mm nad dołem boku, otwory prowadnika co 32 mm.
    expect(lewy?.otwory.filter((o) => o.opis.startsWith('prowadnik')).map((o) => [o.x, o.y])).toEqual([[3700, 8600], [3700, 11800], [3700, 60200], [3700, 63400]]);
    expect(prawy?.otwory.map((o) => [o.x, o.y, o.srednica, o.glebokosc])).toEqual([[3700, 34850, 5, 10], [47300, 34850, 5, 10]]);
    // Środek puszki: TB 5 + 17,5. Kołki 9,5 mm dalej, co 45 mm.
    expect(front?.otwory.slice(0, 3).map((o) => [o.x, o.y, o.srednica])).toEqual([[3200, 7750, 8], [2250, 10000, 35], [3200, 12250, 8]]);
    expect([lewy?.baza, prawy?.baza, front?.baza]).toEqual(['lewa', 'prawa', 'prawa']);
  });

  it('wymiary z dwoma miejscami po przecinku trafiają dokładnie na oś i na rysunek', () => {
    const p = plan({ nalozenie: 16.25, dolFrontu: 2.25, spodyPolek: [351.75] });
    expect(p.puszka).toEqual({ md: 0, tb: 5.25 });
    expect(p.panele[2]?.otwory.find((o) => o.srednica === 35)?.x).toBe(2275);
    expect(p.panele[0]?.otwory[0]?.y).toBe(8625);
    const teksty = stronyWiercen(p, '').flatMap((s) => s.elementy).flatMap((e) => (e.typ === 'tekst' ? [e.tekst] : []));
    expect(teksty).toEqual(expect.arrayContaining(['720', '22,75', '86,25', '349,25']));
  });

  it('średnica otworu na rysunku jest w skali formatki', () => {
    const p = plan();
    const front = stronyWiercen(p, '')[2]?.elementy ?? [];
    const puszka = Math.max(...front.flatMap((e) => (e.typ === 'okrag' ? [e.r] : [])));
    // Front 396 × 716 mieści się w polu 118 × 142 mm, więc skala to 142 / 716.
    expect(puszka).toBeCloseTo((17.5 * 142) / 716, 5);
  });

  it('równe prześwity między półkami', () => {
    const { polki } = plan({ zFrontem: false, ilePolek: 3 });
    const krawedzie = [1800, ...polki.flatMap((y) => [y, y + 1800]), 70200];
    const przeswity = [0, 2, 4, 6].map((i) => (krawedzie[i + 1] ?? 0) - (krawedzie[i] ?? 0));
    expect(Math.max(...przeswity) - Math.min(...przeswity)).toBeLessThanOrEqual(1);
  });

  it('prowadnik frontu wpuszczanego cofa się o grubość frontu i 1,5 mm', () => {
    const p = plan({ zastosowanie: 'wpuszczany', nalozenie: 2, wysokoscFrontu: 680, dolFrontu: 20 });
    expect(p.puszka).toEqual({ md: 0, tb: 5 });
    expect(p.panele[0]?.otwory.find((o) => o.opis.startsWith('prowadnik'))?.x).toBe(5650);
    expect(plan({ zastosowanie: 'wpuszczany', nalozenie: 2, wysokoscFrontu: 680, dolFrontu: 20, cofnieciePolki: 10 }).kolizje.join()).toContain('uderzy w półki');
  });

  it('wykrywa kolizję zawiasu z półką, wieńcem i drugim zawiasem', () => {
    // Oś zawiasu na boku: 100 + 2 mm. Obrys zawiasu z regulacją sięga 30,5 mm w obie strony.
    expect(plan({ spodyPolek: [132.4] }).kolizje.join()).toContain('koliduje z półką 1');
    expect(plan({ spodyPolek: [140] }).kolizje).toEqual([]);
    // Cofnięta półka mija zawias, ale jej podpórka z przodu nadal może w niego trafić.
    expect(plan({ spodyPolek: [100], cofnieciePolki: 70, podporkaPrzod: 100 }).kolizje).toEqual([]);
    expect(plan({ spodyPolek: [130], cofnieciePolki: 60, podporkaPrzod: 65 }).kolizje.join()).toContain('koliduje z półką 1');
    expect(plan({ zPolkami: false, zawiasOdDolu: 40 }).kolizje.join()).toContain('koliduje z wieńcem');
    expect(plan({ zPolkami: false, osie: [100, 150, 616] }).kolizje.join()).toContain('Zawiasy 1 i 2 nachodzą');
  });

  it('wykrywa kolizje samych półek', () => {
    expect(plan({ zFrontem: false, spodyPolek: [300, 310] }).kolizje.join()).toContain('Półki 1 i 2 nachodzą');
    expect(plan({ zFrontem: false, spodyPolek: [20] }).kolizje.join()).toContain('wieniec dolny');
    expect(plan({ zFrontem: false, spodyPolek: [690] }).kolizje.join()).toContain('wieniec górny');
  });

  it('błąd trafia do właściwego pola', () => {
    expect(bledy({ nalozenie: 25 })?.nalozenie).toContain('od 11 do 18 mm');
    expect(bledy({ nalozenie: 25, mocowanie: 'wkrety' })?.nalozenie).toContain('od 5 do 18 mm');
    expect(bledy({ zastosowanie: 'wpuszczany', nalozenie: 8 })?.nalozenie).toContain('od 0 do 7 mm');
    expect(bledy({ gruboscFrontu: 12 })).toHaveProperty('gruboscFrontu');
    expect(bledy({ wysokoscBoku: 2700, wysokoscFrontu: 2600 })).toHaveProperty('wysokoscFrontu');
    expect(bledy({ glebokoscPodporki: 18 })).toHaveProperty('glebokoscPodporki');
    expect(bledy({ zPolkami: false, zFrontem: false })).toHaveProperty('ogolny');
    // Pola wyłączonej części nie blokują wyniku.
    expect(bledy({ zPolkami: false, glebokoscPodporki: Number.NaN })).toBeNull();
    expect(bledy({ zFrontem: false, nalozenie: Number.NaN })).toBeNull();
  });

  it('za mała liczba zawiasów to uwaga na rysunku', () => {
    expect(plan({ zPolkami: false, wysokoscBoku: 2000, wysokoscFrontu: 1996, osie: [100, 1896] }).uwagi.join()).toContain('Blum zaleca dla tego frontu 4');
  });
});

describe('strony rysunku', () => {
  it('każdy otwór jest na rysunku i w tabeli, a wszystko mieści się na stronie', () => {
    const p = plan({ wysokoscBoku: 2400, wysokoscFrontu: 2396, ilePolek: 14, cofnieciePolki: 90, podporkaPrzod: 110, strona: 'obie' });
    expect(p.kolizje).toEqual([]);
    const strony = stronyWiercen(p, 'szafka: próba');
    const otworow = p.panele.reduce((s, x) => s + x.otwory.length, 0);
    const lp = strony.flatMap((s) => s.elementy).filter((e) => e.typ === 'tekst' && e.x === 170 && e.tekst !== 'Lp');
    expect(lp).toHaveLength(otworow);
    for (const e of strony.flatMap((s) => s.elementy)) {
      for (const [x, y] of e.typ === 'linia' ? [[e.x1, e.y1], [e.x2, e.y2]] : [[e.x, e.y]]) {
        expect(x).toBeGreaterThan(5); expect(x).toBeLessThan(STRONA.szerokosc - 5);
        expect(y).toBeGreaterThan(5); expect(y).toBeLessThan(STRONA.wysokosc - 5);
      }
    }
  });

  it('nie rysuje planu z kolizją', () => {
    expect(() => stronyWiercen(plan({ spodyPolek: [100] }), '')).toThrow('kolizje');
  });

  it('rozsuwa podpisy bez zmiany kolejności', () => {
    expect(rozsun([1, 2, 3], 5, 0, 100)).toEqual([1, 6, 11]);
    expect(rozsun([96, 98, 99], 5, 0, 100)).toEqual([90, 95, 100]);
  });
});
