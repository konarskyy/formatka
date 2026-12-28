import { z } from 'zod';
import { mmNaSetne, setneNaMm } from '../model/jednostki';
import { odstep, sztuki, wymiar } from '../model/schemat';
import { dobrze, policz, tekstMm, type Wynik, zle } from './wynik';

/**
 * Położenia liczymy z dokładnego odstępu i zaokrąglamy każde osobno,
 * żeby błąd zaokrąglenia nie narastał z każdym kolejnym elementem.
 */
export interface Rozstaw {
  /** Dokładny odstęp w setnych mm, zwykle ułamkowy. */
  odstep: number;
  /** Położenia od początku odcinka, w setnych mm. */
  polozenia: number[];
}

/** Wzór: odstęp = (długość - sztuki × szerokość) / liczba odstępów. Czysta geometria. */
export function rownyRozstaw(dlugosc: number, szerokosc: number, ile: number, odstepyPrzyKrawedziach: boolean): Rozstaw {
  const luz = (dlugosc - ile * szerokosc) / (odstepyPrzyKrawedziach ? ile + 1 : ile - 1);
  const start = odstepyPrzyKrawedziach ? luz : 0;
  return { odstep: luz, polozenia: Array.from({ length: ile }, (_, i) => Math.round(start + i * (szerokosc + luz))) };
}

const Elementy = z.object({ dlugosc: wymiar, szerokosc: wymiar, ile: sztuki.max(200, 'Wpisz najwyżej 200 sztuk.'), przyKrawedziach: z.boolean() });

export function rozstawElementow(wejscie: z.input<typeof Elementy>): Wynik<Rozstaw> {
  return policz(Elementy, wejscie, (d) => {
    if (!d.przyKrawedziach && d.ile < 2) return zle({ ile: 'Gdy elementy zaczynają się przy krawędziach, potrzebne są co najmniej 2 sztuki.' });
    const [l, s] = [mmNaSetne(d.dlugosc), mmNaSetne(d.szerokosc)];
    if (d.ile * s > l) return zle({ ile: `Elementy zajmują ${tekstMm(setneNaMm(d.ile * s))} mm i nie mieszczą się na długości ${tekstMm(d.dlugosc)} mm. Zmniejsz ich liczbę albo szerokość.` });
    return dobrze(rownyRozstaw(l, s, d.ile, d.przyKrawedziach));
  });
}

const Otwory = z.object({ dlugosc: wymiar, odPoczatku: odstep, odKonca: odstep, ile: sztuki.max(200, 'Wpisz najwyżej 200 otworów.') });

/** Otwory w równych odstępach między pierwszym a ostatnim. Jeden otwór trafia na środek tego odcinka. */
export function rozstawOtworow(wejscie: z.input<typeof Otwory>): Wynik<Rozstaw> {
  return policz(Otwory, wejscie, (d) => {
    const [l, a, b] = [mmNaSetne(d.dlugosc), mmNaSetne(d.odPoczatku), mmNaSetne(d.odKonca)];
    const odcinek = l - a - b;
    if (odcinek < 0 || (odcinek === 0 && d.ile > 1)) return zle({ odKonca: 'Skrajne otwory zachodzą na siebie. Zmniejsz odległości od końców.' });
    if (d.ile === 1) return dobrze({ odstep: 0, polozenia: [Math.round(a + odcinek / 2)] });
    const krok = odcinek / (d.ile - 1);
    return dobrze({ odstep: krok, polozenia: Array.from({ length: d.ile }, (_, i) => Math.round(a + i * krok)) });
  });
}
