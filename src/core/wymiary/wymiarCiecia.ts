import { mmNaSetne } from '../model/jednostki';
import type { Formatka, Ustawienia } from '../model/schemat';

export interface WymiarWSetnych {
  dlugosc: number;
  szerokosc: number;
}

/**
 * Wymiar, na jaki trzeba uciąć formatkę.
 *
 * Wzór: długość cięcia = długość − okleina na obu krawędziach krótkich,
 * szerokość cięcia = szerokość − okleina na obu krawędziach długich.
 * Źródło: geometria (krawędź krótka zamyka długość, krawędź długa zamyka szerokość).
 * Nie uwzględnia frezowania krawędzi przed oklejaniem: do potwierdzenia w Ergosferze.
 */
export function wymiarCiecia(f: Formatka, u: Pick<Ustawienia, 'odejmujOkleine'>): WymiarWSetnych {
  const dlugosc = mmNaSetne(f.dlugosc);
  const szerokosc = mmNaSetne(f.szerokosc);
  if (!u.odejmujOkleine) return { dlugosc, szerokosc };
  const { dluga1, dluga2, krotka1, krotka2 } = f.oklejenie;
  return {
    dlugosc: dlugosc - mmNaSetne(krotka1?.grubosc ?? 0) - mmNaSetne(krotka2?.grubosc ?? 0),
    szerokosc: szerokosc - mmNaSetne(dluga1?.grubosc ?? 0) - mmNaSetne(dluga2?.grubosc ?? 0),
  };
}
