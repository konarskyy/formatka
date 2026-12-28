import { mmNaSetne, SETNE_W_MM } from '../model/jednostki';
import { rownyRozstaw } from './rozstaw';

/**
 * Zawias CLIP top BLUMOTION 110° z prowadnikiem krzyżowym 37/32. Wymiary w mm.
 * Źródła: karta techniczna Blum TD-032/1EN oraz katalog Bluma EN-V3 2027/2028, strony 71, 146, 732 i 734,
 * https://publications.blum.com/2026/catalogue/en/<strona>/, odczytane 2026-12-24.
 */
export type Zastosowanie = 'nakladany' | 'blizniaczy' | 'wpuszczany';
export type Mocowanie = 'expando' | 'wkrety';

export const ZASTOSOWANIA: Record<Zastosowanie, { nazwa: string; stala: number; podniesienia: readonly number[] }> = {
  // Tabele „Drilling distance TB”: nałożenie FA = TB + stała - podniesienie prowadnika MD.
  nakladany: { nazwa: 'Front nakładany', stala: 11, podniesienia: [0, 3, 6, 9] },
  blizniaczy: { nazwa: 'Dwa fronty na jednym boku', stala: 1.5, podniesienia: [0, 3, 6, 9] },
  wpuszczany: { nazwa: 'Front wpuszczany', stala: -7, podniesienia: [0, 3] },
};

export const ZAWIAS = {
  /** Odległość puszki od krawędzi frontu, TB. */
  tb: { min: 3, max: 7 },
  puszka: { srednica: 35, glebokosc: 13 },
  /** Dodatkowe otwory przy puszkach INSERTA i wbijanych. */
  kolki: { srednica: 8, glebokosc: 13, rozstaw: 45, zaPuszka: 9.5 },
  /** Obrys puszki na froncie wzdłuż krawędzi. */
  obrysPuszki: 57,
  prowadnik: { odPrzodu: 37, rozstaw: 32, wysokosc: 56, zasieg: 57, regulacja: 2 },
  /** Otwory pod prowadnik EXPANDO lub INSERTA. Przy dwóch frontach na jednym boku prowadniki są naprzeciw siebie, więc otwory są płytsze. */
  otwor: { srednica: 5, glebokosc: 11.5, glebokoscBlizniaczy: 7.5 },
  /** Prowadnik frontu wpuszczanego cofa się o grubość frontu i ten zapas. */
  cofniecieWpuszczanego: 1.5,
  /** Jak głęboko w korpus sięga zawias, liczone od wewnętrznej strony frontu. */
  ramie: { nakladany: 66.5, blizniaczy: 66.5, wpuszczany: 68 },
} as const;

/** Gęstości ze strony 732 w kg/m³. */
export const GESTOSCI = { wiorowa: 680, mdf: 760 } as const;

/** Wykres „Number of hinges”, strona 734, dla frontu o szerokości 600 mm. */
const PROGI = [
  { ile: 2, wysokosc: 750, waga: 6 },
  { ile: 3, wysokosc: 1500, waga: 12 },
  { ile: 4, wysokosc: 2100, waga: 17 },
  { ile: 5, wysokosc: 2500, waga: 22 },
] as const;
export const SZEROKOSC_Z_WYKRESU = 600;

/** Waga = wysokość × szerokość × grubość × gęstość, strona 732. Wymiary w mm, wynik w kg. */
export const wagaFrontu = (wysokosc: number, szerokosc: number, grubosc: number, gestosc: number) => (wysokosc * szerokosc * grubosc * gestosc) / 1e9;

/** Liczba zawiasów, albo null, gdy front wychodzi poza wykres Bluma. */
export function liczbaZawiasow(wysokosc: number, waga: number): number | null {
  return PROGI.find((p) => wysokosc <= p.wysokosc && waga <= p.waga)?.ile ?? null;
}

/** Możliwe pary podniesienie prowadnika i odległość puszki, od najniższego prowadnika. Wymiary w mm. */
export function dobierzPuszke(zastosowanie: Zastosowanie, nalozenie: number, mocowanie: Mocowanie): { md: number; tb: number }[] {
  const { stala, podniesienia } = ZASTOSOWANIA[zastosowanie];
  return podniesienia
    // Prowadniki EXPANDO i INSERTA z tej grupy mają tylko podniesienie 0 i 3 (strona 146).
    .filter((md) => mocowanie === 'wkrety' || md <= 3)
    .map((md) => ({ md, tb: Math.round((nalozenie - stala + md) * SETNE_W_MM) / SETNE_W_MM }))
    .filter(({ tb }) => tb >= ZAWIAS.tb.min && tb <= ZAWIAS.tb.max);
}

const GRUBOSCI = [16, 18, 19, 20, 21, 22, 23, 24, 25, 26];
/** Najmniejsza szczelina przy froncie zaokrąglonym promieniem 1 mm. Wiersze: TB od 3 do 7. */
const SZCZELINY = [
  [0.5, 0.8, 1.0, 1.2, 1.5, 1.8, 2.2, 2.7, 3.5, 4.3],
  [0.5, 0.8, 1.0, 1.2, 1.4, 1.7, 2.0, 2.5, 3.1, 3.8],
  [0.5, 0.8, 0.9, 1.2, 1.4, 1.7, 2.0, 2.4, 2.9, 3.4],
  [0.5, 0.8, 0.9, 1.2, 1.3, 1.6, 1.9, 2.3, 2.7, 3.2],
  [0.5, 0.8, 0.9, 1.1, 1.3, 1.6, 1.9, 2.2, 2.6, 3.0],
];
export const FRONT_MIN = 16;

/** Wartości pośrednie bierzemy z niekorzystnego sąsiada, bez interpolacji. Null: front grubszy niż w tabeli, Blum zaleca próbę. */
export function minimalnaSzczelina(grubosc: number, tb: number): number | null {
  const k = GRUBOSCI.findIndex((g) => g >= grubosc);
  return SZCZELINY[Math.floor(tb) - ZAWIAS.tb.min]?.[k] ?? null;
}

/** Równo rozłożone osie zawiasów od dołu frontu, w setnych mm, zaokrąglone do pełnych milimetrów. */
export function osieZawiasow(wysokosc: number, odDolu: number, odGory: number, ile: number): number[] {
  const odcinek = wysokosc - odDolu - odGory;
  return rownyRozstaw(odcinek, 0, ile, false).polozenia.map((y) => Math.round((odDolu + y) / SETNE_W_MM) * SETNE_W_MM);
}

export const setneZawiasu = { polPuszki: mmNaSetne(ZAWIAS.obrysPuszki / 2), polProwadnika: mmNaSetne(ZAWIAS.prowadnik.wysokosc / 2) };
