import { z } from 'zod';
import { mmNaSetne } from '../model/jednostki';
import { wymiar } from '../model/schemat';
import { dobrze, policz, type Wynik, zle } from './wynik';

const Prostokat = z.object({ dlugosc: wymiar, szerokosc: wymiar });

/** Twierdzenie Pitagorasa. Wynik w setnych mm. */
export function przekatna(wejscie: z.input<typeof Prostokat>): Wynik<number> {
  return policz(Prostokat, wejscie, (d) => dobrze(Math.round(Math.hypot(mmNaSetne(d.dlugosc), mmNaSetne(d.szerokosc)))));
}

const Luk = z.object({ cieciwa: wymiar, znane: z.enum(['wysokosc', 'promien']), wartosc: wymiar, punkty: z.number().int().min(2).max(40).default(10) });

export interface DaneLuku {
  /** Wszystkie długości w setnych mm. */
  promien: number;
  wysokosc: number;
  dlugoscLuku: number;
  /** Punkty do trasowania: odległość wzdłuż cięciwy i wysokość łuku nad cięciwą. */
  punkty: { x: number; y: number }[];
}

/**
 * Łuk nie większy od półokręgu. c: cięciwa, h: wysokość (strzałka), r: promień.
 * r = c² / 8h + h / 2, h = r - √(r² - c² / 4), długość łuku = 2r · asin(c / 2r).
 */
export function luk(wejscie: z.input<typeof Luk>): Wynik<DaneLuku> {
  return policz(Luk, wejscie, (d) => {
    const c = mmNaSetne(d.cieciwa);
    const w = mmNaSetne(d.wartosc);
    if (d.znane === 'wysokosc' && w > c / 2) return zle({ wartosc: 'Wysokość łuku nie może być większa niż połowa szerokości.' });
    if (d.znane === 'promien' && w < c / 2) return zle({ wartosc: 'Promień nie może być mniejszy niż połowa szerokości.' });
    const r = d.znane === 'promien' ? w : (c * c) / (8 * w) + w / 2;
    const h = d.znane === 'wysokosc' ? w : r - Math.sqrt(r * r - (c * c) / 4);
    const punkty = Array.from({ length: d.punkty + 1 }, (_, i) => {
      const x = (c * i) / d.punkty;
      return { x: Math.round(x), y: Math.round(Math.sqrt(Math.max(0, r * r - (x - c / 2) ** 2)) - (r - h)) };
    });
    return dobrze({ promien: Math.round(r), wysokosc: Math.round(h), dlugoscLuku: Math.round(2 * r * Math.asin(Math.min(1, c / (2 * r)))), punkty });
  });
}
