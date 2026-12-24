import { losowanie } from './losowanie';
import { dlugoscCiecia } from './ciecia';
import type { Arkusz, Sztuka, Uklad } from './typy';
import { DOPASOWANIA, PODZIALY, type Strategia, uloz } from './ukladanie';

/** Kryteria od najważniejszego; mniejsza wartość jest lepsza. */
type Ocena = readonly number[];

const pole = (p: { w: number; h: number }) => p.w * p.h;

export function najwiekszaResztka(u: Uklad): number {
  const nowe = u.arkusze.filter((a) => a.arkusz.rodzaj === 'plyta');
  return Math.max(0, ...(nowe.length > 0 ? nowe : u.arkusze).flatMap((a) => a.wolne.map(pole)));
}

function ocen(u: Uklad): Ocena {
  return [
    u.nieulozone.length,
    u.arkusze.filter((a) => a.arkusz.rodzaj === 'plyta').length,
    -najwiekszaResztka(u),
    u.arkusze.reduce((s, a) => s + dlugoscCiecia(a), 0),
  ];
}

function porownaj(a: Ocena, b: Ocena): number {
  for (const [i, x] of a.entries()) {
    const r = x - (b[i] ?? 0);
    if (r !== 0) return r;
  }
  return 0;
}

const SORTOWANIA: readonly ((s: Sztuka) => readonly [number, number])[] = [
  (s) => [s.dlugosc * s.szerokosc, Math.max(s.dlugosc, s.szerokosc)],
  (s) => [Math.max(s.dlugosc, s.szerokosc), Math.min(s.dlugosc, s.szerokosc)],
  (s) => [Math.min(s.dlugosc, s.szerokosc), Math.max(s.dlugosc, s.szerokosc)],
  (s) => [s.szerokosc, s.dlugosc],
  (s) => [s.dlugosc, s.szerokosc],
];

const ZIARNO = 20261224;

/**
 * Porównuje wszystkie sortowania i strategie, a potem poprawia kilka najlepszych,
 * przestawiając kolejność sztuk. Liczba prób jest stała (nie zależy od czasu),
 * więc te same dane dają zawsze ten sam układ.
 */
export function szukajUkladu(sztuki: readonly Sztuka[], resztki: readonly Arkusz[], plyta: Arkusz, rzaz: number, proby: number): Uklad {
  interface Kandydat { kolejnosc: Sztuka[]; strategia: Strategia; uklad: Uklad; ocena: Ocena }
  const licz = (kolejnosc: Sztuka[], strategia: Strategia): Kandydat => {
    const uklad = uloz(kolejnosc, resztki, plyta, rzaz, strategia);
    return { kolejnosc, strategia, uklad, ocena: ocen(uklad) };
  };

  // Kolejność wpisywania na liście nie wpływa na wynik.
  const baza = [...sztuki].sort((a, b) => (a.formatkaId < b.formatkaId ? -1 : a.formatkaId > b.formatkaId ? 1 : 0));
  const kandydaci: Kandydat[] = [];
  for (const klucz of SORTOWANIA) {
    const kolejnosc = [...baza].sort((a, b) => klucz(b)[0] - klucz(a)[0] || klucz(b)[1] - klucz(a)[1]);
    for (const dopasowanie of DOPASOWANIA) for (const podzial of PODZIALY) kandydaci.push(licz(kolejnosc, { dopasowanie, podzial }));
  }
  kandydaci.sort((a, b) => porownaj(a.ocena, b.ocena));

  const los = losowanie(ZIARNO);
  const czolowka = kandydaci.slice(0, 12);
  if (sztuki.length > 1) {
    for (let i = 0; i < proby; i++) {
      const nr = i % czolowka.length;
      const obecny = czolowka[nr];
      if (!obecny) break;
      const kolejnosc = [...obecny.kolejnosc];
      const zmian = 1 + Math.floor(los() * 3);
      for (let z = 0; z < zmian; z++) {
        const [wyjeta] = kolejnosc.splice(Math.floor(los() * kolejnosc.length), 1);
        if (wyjeta) kolejnosc.splice(Math.floor(los() * (kolejnosc.length + 1)), 0, wyjeta);
      }
      const nowy = licz(kolejnosc, obecny.strategia);
      if (porownaj(nowy.ocena, obecny.ocena) <= 0) czolowka[nr] = nowy;
    }
  }
  const najlepszy = czolowka.reduce((a, b) => (porownaj(b.ocena, a.ocena) < 0 ? b : a));
  return najlepszy.uklad;
}
