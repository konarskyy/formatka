import { z } from 'zod';
import { mmNaSetne, setneNaMm } from '../model/jednostki';
import { odstep, sztuki, wymiar } from '../model/schemat';
import { GRUBOSC_PLYTY_SZUFLADY, PROWADNICE, SYSTEMY } from './systemySzuflad';
import { dobrze, policz, type Wynik, zle } from './wynik';

/** Formatka z kalkulatora, wymiary w mm. Długość to szerokość szuflady od lewej do prawej, z wyjątkiem boków. */
export interface FormatkaSzuflady { opis: string; dlugosc: number; szerokosc: number; grubosc: number; sztuki: number; uwagi: string }

export interface WynikSzuflad {
  /** Szerokość wewnętrzna korpusu LW w mm. */
  lw: number;
  /** Długość nominalna prowadnicy albo długość szuflady przy prowadnicach bocznych, w mm. */
  nl: number;
  formatki: FormatkaSzuflady[];
  /** Strona katalogu, z której pochodzą wzory. Przy prowadnicach bocznych brak. */
  strona: number | null;
}

const korpus = { szerokosc: wymiar, bok: wymiar, glebokosc: wymiar, ile: sztuki };

/** Najdłuższa prowadnica, która mieści się w korpusie, albo wybrana ręcznie. */
function dobierzNL(dostepne: readonly number[], glebokosc: number, zapas: number, wybrana: number | null): Wynik<number> {
  const pasujace = dostepne.filter((nl) => nl + zapas <= glebokosc);
  const najdluzsza = pasujace.at(-1);
  if (najdluzsza === undefined) return zle({ glebokosc: `Najkrótsza prowadnica ma ${dostepne[0] ?? 0} mm i potrzebuje ${(dostepne[0] ?? 0) + zapas} mm głębokości.` });
  if (wybrana === null) return dobrze(najdluzsza);
  if (!dostepne.includes(wybrana)) return zle({ nl: 'Tej długości nie ma w wybranym systemie.' });
  if (!pasujace.includes(wybrana)) return zle({ nl: `Prowadnica ${wybrana} mm potrzebuje ${wybrana + zapas} mm głębokości. Wybierz krótszą.` });
  return dobrze(wybrana);
}

/** Formatki o wymiarze zerowym lub ujemnym oznaczają, że korpus jest za wąski. */
function sprawdz(w: WynikSzuflad): Wynik<WynikSzuflad> {
  return w.formatki.some((f) => f.dlugosc <= 0 || f.szerokosc <= 0) ? zle({ szerokosc: 'Korpus jest za wąski na tę szufladę.' }) : dobrze(w);
}

const minus = (a: number, ...b: number[]) => setneNaMm(b.reduce((s, x) => s - mmNaSetne(x), mmNaSetne(a)));

const Systemowe = z.object({ ...korpus, system: z.string(), wysokosc: z.string(), nl: z.number().nullable() });

export function szufladySystemowe(wejscie: z.input<typeof Systemowe>): Wynik<WynikSzuflad> {
  return policz(Systemowe, wejscie, (d) => {
    const system = SYSTEMY.find((s) => s.id === d.system);
    const wys = system?.wysokosci.find((w) => w.nazwa === d.wysokosc);
    if (!system || !wys) return zle({ wysokosc: 'Wybierz wysokość szuflady.' });
    const lw = minus(d.szerokosc, d.bok, d.bok);
    const nl = dobierzNL(wys.nl, d.glebokosc, system.zapas, d.nl);
    if (nl.bledy) return nl;
    const nazwa = `${system.nazwa} ${wys.nazwa}`;
    return sprawdz({
      lw, nl: nl.dane, strona: wys.strona,
      formatki: [
        { opis: `Dno szuflady ${nazwa}`, dlugosc: minus(lw, system.dnoSzerokosc), szerokosc: minus(nl.dane, system.dnoGlebokosc), grubosc: GRUBOSC_PLYTY_SZUFLADY, sztuki: d.ile, uwagi: system.uwagiDna },
        { opis: `Ścianka tylna szuflady ${nazwa}`, dlugosc: minus(lw, system.tylSzerokosc), szerokosc: wys.tyl, grubosc: GRUBOSC_PLYTY_SZUFLADY, sztuki: d.ile, uwagi: '' },
      ],
    });
  });
}

const Skrzynkowe = z.object({
  ...korpus,
  prowadnica: z.string(),
  nl: z.number().nullable(),
  /** Tylko przy prowadnicach bocznych: miejsce na jedną prowadnicę i długość szuflady. */
  miejsce: wymiar.nullable(),
  dlugoscSzuflady: wymiar.nullable(),
  wysokosc: wymiar,
  grubosc: wymiar,
  gruboscDna: wymiar,
  rowek: wymiar,
  luzDna: odstep,
});

export const BOCZNE = 'boczne';

/**
 * Skrzynka: dwa boki na całą długość, przód i tył między bokami, dno w rowku na czterech ściankach.
 * Dno = wnętrze + 2 × głębokość rowka - luz. Miejsce na prowadnicę boczną, rowek i luz podaje użytkownik, bo zależą od okucia i warsztatu.
 */
export function szufladySkrzynkowe(wejscie: z.input<typeof Skrzynkowe>): Wynik<WynikSzuflad> {
  return policz(Skrzynkowe, wejscie, (d) => {
    const lw = minus(d.szerokosc, d.bok, d.bok);
    if (d.rowek >= d.grubosc) return zle({ rowek: 'Rowek musi być płytszy niż grubość ścianki.' });
    if (d.gruboscDna >= d.wysokosc) return zle({ wysokosc: 'Wysokość szuflady musi być większa niż grubość dna.' });
    if (d.luzDna >= 2 * d.rowek) return zle({ luzDna: 'Przy takim luzie dno wypadnie z rowka.' });
    let wewnatrz: number;
    let dlugosc: number;
    let nl: number;
    let strona: number | null = null;
    if (d.prowadnica === BOCZNE) {
      if (d.miejsce === null) return zle({ miejsce: 'Wpisz grubość prowadnicy z jej karty technicznej.' });
      if (d.dlugoscSzuflady === null) return zle({ dlugoscSzuflady: 'Wpisz długość szuflady.' });
      if (d.dlugoscSzuflady > d.glebokosc) return zle({ dlugoscSzuflady: 'Szuflada jest dłuższa niż wnętrze korpusu.' });
      wewnatrz = minus(lw, d.miejsce, d.miejsce, d.grubosc, d.grubosc);
      dlugosc = nl = d.dlugoscSzuflady;
    } else {
      const p = PROWADNICE.find((x) => x.id === d.prowadnica);
      if (!p) return zle({ prowadnica: 'Wybierz prowadnicę.' });
      if (d.grubosc < p.bok.min || d.grubosc > p.bok.max) return zle({ grubosc: `Ta prowadnica wymaga boku ${p.bok.min > 0 ? `${p.bok.min}–${p.bok.max}` : `do ${p.bok.max}`} mm.` });
      const w = dobierzNL(p.nl, d.glebokosc, p.zapas, d.nl);
      if (w.bledy) return w;
      nl = w.dane;
      wewnatrz = minus(lw, p.odejmij);
      dlugosc = minus(nl, p.skrot);
      strona = p.strona;
    }
    const dno = (x: number) => minus(x, d.luzDna, -d.rowek, -d.rowek);
    if (wewnatrz <= 0) return zle({ szerokosc: 'Korpus jest za wąski na tę szufladę.' });
    return sprawdz({
      lw, nl, strona,
      formatki: [
        { opis: 'Bok szuflady', dlugosc, szerokosc: d.wysokosc, grubosc: d.grubosc, sztuki: 2 * d.ile, uwagi: '' },
        { opis: 'Przód i tył skrzynki szuflady', dlugosc: wewnatrz, szerokosc: d.wysokosc, grubosc: d.grubosc, sztuki: 2 * d.ile, uwagi: '' },
        { opis: 'Dno szuflady', dlugosc: dno(wewnatrz), szerokosc: dno(minus(dlugosc, d.grubosc, d.grubosc)), grubosc: d.gruboscDna, sztuki: d.ile, uwagi: '' },
      ],
    });
  });
}
