import { mmNaDmm } from '../model/jednostki';
import type { Formatka, Ustawienia } from '../model/schemat';

export interface WymiarDmm {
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
export function wymiarCiecia(f: Formatka, u: Pick<Ustawienia, 'odejmujOkleine'>): WymiarDmm {
  const dlugosc = mmNaDmm(f.dlugosc);
  const szerokosc = mmNaDmm(f.szerokosc);
  if (!u.odejmujOkleine) return { dlugosc, szerokosc };
  const { dluga1, dluga2, krotka1, krotka2 } = f.oklejenie;
  return {
    dlugosc: dlugosc - mmNaDmm(krotka1?.grubosc ?? 0) - mmNaDmm(krotka2?.grubosc ?? 0),
    szerokosc: szerokosc - mmNaDmm(dluga1?.grubosc ?? 0) - mmNaDmm(dluga2?.grubosc ?? 0),
  };
}
