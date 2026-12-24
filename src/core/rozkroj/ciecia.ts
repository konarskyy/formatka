import type { PocietyArkusz, Prostokat, Wezel } from './typy';

export interface Ciecie {
  rodzaj: 'obrzynanie' | 'podzial';
  kierunek: 'wzdluz' | 'wpoprzek';
  /** Odległość od górnej (wzdłuż) albo lewej (w poprzek) krawędzi nieobrzynanej płyty. */
  pozycja: number;
  dlugosc: number;
  /** Część płyty, którą trzeba przeciąć. */
  obszar: Prostokat;
}

/** Cięcia w kolejności wykonania: najpierw obrzynanie, potem podział od największych części do najmniejszych. */
export function kolejnoscCiec({ arkusz, drzewo }: PocietyArkusz): Ciecie[] {
  const { dlugosc: L, szerokosc: S, obrzynanie: t } = arkusz;
  const wynik: Ciecie[] = [];
  if (t > 0) {
    wynik.push(
      { rodzaj: 'obrzynanie', kierunek: 'wzdluz', pozycja: t, dlugosc: L, obszar: { x: 0, y: 0, w: L, h: S } },
      { rodzaj: 'obrzynanie', kierunek: 'wzdluz', pozycja: S - t, dlugosc: L, obszar: { x: 0, y: t, w: L, h: S - t } },
      { rodzaj: 'obrzynanie', kierunek: 'wpoprzek', pozycja: t, dlugosc: S - 2 * t, obszar: { x: 0, y: t, w: L, h: S - 2 * t } },
      { rodzaj: 'obrzynanie', kierunek: 'wpoprzek', pozycja: L - t, dlugosc: S - 2 * t, obszar: { x: t, y: t, w: L - t, h: S - 2 * t } },
    );
  }
  const odwiedz = (w: Wezel): void => {
    if (w.typ !== 'ciecie') return;
    wynik.push({
      rodzaj: 'podzial', kierunek: w.kierunek, pozycja: w.pozycja,
      dlugosc: w.kierunek === 'wzdluz' ? w.obszar.w : w.obszar.h, obszar: w.obszar,
    });
    odwiedz(w.a);
    if (w.b) odwiedz(w.b);
  };
  odwiedz(drzewo);
  return wynik;
}

export function dlugoscCiecia(a: PocietyArkusz): number {
  return kolejnoscCiec(a).reduce((suma, c) => suma + c.dlugosc, 0);
}
