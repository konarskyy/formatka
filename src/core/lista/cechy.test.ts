import { describe, expect, it } from 'vitest';
import { brakWCechach, czytajCechy, SRODEK, zapiszCechy } from './cechy';

describe('cechy elementu', () => {
  it('zapisuje wszystkie zaznaczone cechy i czyta je z powrotem', () => {
    const cechy = { plecy: '520,5', puszki: '3', otwory: '', led: '32,5', inne: 'zaokrąglić róg, R 20' };
    const tekst = 'frez na plecy na 520,5, nawierty na puszki zawiasów: 3 szt. na element, rząd otworów, frez na listwę LED 32,5 mm od przodu do osi frezu, zaokrąglić róg, R 20';
    expect(zapiszCechy(cechy)).toBe(tekst);
    expect(czytajCechy(tekst)).toEqual(cechy);
    expect(czytajCechy('')).toEqual({});
    expect(zapiszCechy({})).toBe('');
  });

  it.each(['frez na plecy na 520', 'Frez na plecy', 'frez 8 mm', 'rząd otworów', 'frez na plecy 520, rząd otworów', 'nawierty na puszki zawiasów'])('nie gubi treści wpisu „%s”', (t) => {
    const slowa = (x: string) => x.toLowerCase().split(/[\s,]+/).sort();
    expect(slowa(zapiszCechy(czytajCechy(t)))).toEqual(slowa(t));
  });

  it('frez na listwę LED ma odległość od przodu albo środek', () => {
    expect(zapiszCechy({ led: SRODEK })).toBe('frez na listwę LED na środku formatki');
    expect(czytajCechy('frez na listwę LED na środku formatki')).toEqual({ led: SRODEK });
    expect(zapiszCechy({ plecy: '520,', led: '3,' })).toBe('frez na plecy na 520, frez na listwę LED 3 mm od przodu do osi frezu');
    expect(brakWCechach('frez na listwę LED na środku formatki')).toBeNull();
    // Zapis z pierwszej wersji, bez osi.
    expect(czytajCechy('frez na listwę LED 30 mm od przodu')).toEqual({ led: '30' });
    expect(brakWCechach('frez na listwę LED 30 mm od przodu')).toBeNull();
    for (const t of ['frez na listwę LED', 'frez na listwę LED 0 mm od przodu', 'frez na listwę LED 3,,5 mm od przodu']) expect(brakWCechach(t)).toContain('LED');
  });

  it('powtórzoną cechę zostawia w „inne”', () => {
    expect(czytajCechy('frez na plecy na 520, frez na plecy na 300')).toEqual({ plecy: '520', inne: 'frez na plecy na 300' });
  });

  it('wymaga wymiaru frezu i liczby nawiertów', () => {
    expect(brakWCechach('frez na plecy')).toContain('frez na plecy');
    expect(brakWCechach('nawierty na puszki zawiasów')).toContain('nawiertów');
    expect(brakWCechach('nawierty na puszki zawiasów: 0 szt. na element')).toContain('nawiertów');
    for (const t of ['', 'rząd otworów', 'frez na plecy na 520, nawierty na puszki zawiasów: 3 szt. na element']) expect(brakWCechach(t)).toBeNull();
  });
});
