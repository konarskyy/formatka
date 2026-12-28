/**
 * Wymiary z katalogu Bluma „Catalogue and technical manual (EN-V3)”, Catalogue 2027/2028,
 * https://publications.blum.com/2026/catalogue/en/<strona>/, odczytane 2026-12-24. Wszystko w mm.
 * LW: szerokość wewnętrzna korpusu. NL: długość nominalna prowadnicy.
 */
export const KATALOG = 'https://publications.blum.com/2026/catalogue/en/';

export interface WysokoscSzuflady {
  nazwa: string;
  /** Wysokość ścianki tylnej z płyty. */
  tyl: number;
  nl: readonly number[];
  strona: number;
}

export interface SystemSzuflad {
  id: string;
  nazwa: string;
  /** Szerokość dna = LW - dnoSzerokosc. */
  dnoSzerokosc: number;
  /** Długość dna w głąb = NL - dnoGlebokosc, przy ściance tylnej z płyty. */
  dnoGlebokosc: number;
  /** Szerokość ścianki tylnej = LW - tylSzerokosc. */
  tylSzerokosc: number;
  /** Najmniejsza głębokość wnętrza korpusu = NL + zapas. */
  zapas: number;
  /** Obróbka dna, która trafia do cech elementu. */
  uwagiDna: string;
  wysokosci: readonly WysokoscSzuflady[];
}

/** Dno i ścianka tylna w tych systemach są z płyty 16 mm („Cutting – 16 mm chipboard”). */
export const GRUBOSC_PLYTY_SZUFLADY = 16;

const DLUGIE = [270, 300, 350, 400, 450, 500, 550, 600, 650];
const DO_600 = DLUGIE.slice(0, -1);
const NISKIE = [400, 450, 500, 550];

export const SYSTEMY: readonly SystemSzuflad[] = [
  {
    id: 'legrabox', nazwa: 'LEGRABOX', dnoSzerokosc: 35, dnoGlebokosc: 10, tylSzerokosc: 38, zapas: 3,
    // „Rebate dimensions” na tych samych stronach: pas 38 mm przy obu bokach, zostaje 8 mm grubości.
    uwagiDna: 'felc 38 mm wzdłuż obu boków szuflady, zostaje 8 mm grubości',
    wysokosci: [
      { nazwa: 'N', tyl: 39, nl: NISKIE, strona: 197 },
      { nazwa: 'M', tyl: 63, nl: DLUGIE, strona: 199 },
      { nazwa: 'K', tyl: 101, nl: DO_600.slice(1), strona: 203 },
      { nazwa: 'C (pure)', tyl: 148, nl: DLUGIE, strona: 207 },
      { nazwa: 'C (free)', tyl: 148, nl: DLUGIE.slice(2), strona: 215 },
      { nazwa: 'F (pure)', tyl: 212, nl: DLUGIE.slice(3), strona: 213 },
    ],
  },
  {
    id: 'merivobox', nazwa: 'MERIVOBOX', dnoSzerokosc: 51, dnoGlebokosc: 26, tylSzerokosc: 51, zapas: 3, uwagiDna: '',
    wysokosci: [
      { nazwa: 'N', tyl: 60.5, nl: NISKIE, strona: 255 },
      { nazwa: 'M', tyl: 83, nl: DO_600, strona: 257 },
      { nazwa: 'K', tyl: 121, nl: DO_600.slice(1), strona: 261 },
      { nazwa: 'E', tyl: 184, nl: DO_600, strona: 265 },
    ],
  },
  {
    id: 'tandembox', nazwa: 'TANDEMBOX', dnoSzerokosc: 75, dnoGlebokosc: 24, tylSzerokosc: 87, zapas: 3, uwagiDna: '',
    wysokosci: [
      { nazwa: 'N', tyl: 69, nl: NISKIE, strona: 299 },
      { nazwa: 'M', tyl: 84, nl: DLUGIE, strona: 301 },
      { nazwa: 'K', tyl: 116, nl: DLUGIE, strona: 305 },
      { nazwa: 'C', tyl: 167, nl: DLUGIE, strona: 309 },
      { nazwa: 'D', tyl: 199, nl: DLUGIE, strona: 313 },
    ],
  },
  {
    id: 'metabox', nazwa: 'METABOX', dnoSzerokosc: 31, dnoGlebokosc: 2, tylSzerokosc: 31, zapas: 3, uwagiDna: '',
    wysokosci: [
      { nazwa: 'N', tyl: 39, nl: [270, 350, 400, 450, 500, 550], strona: 351 },
      { nazwa: 'M', tyl: 71, nl: [270, 350, 400, 450, 500, 550], strona: 353 },
      { nazwa: 'K', tyl: 103, nl: [350, 400, 450, 500, 550], strona: 355 },
      { nazwa: 'H', tyl: 135, nl: [350, 400, 450, 500, 550], strona: 357 },
    ],
  },
];

/** Prowadnice pod szufladę skrzynkową z płyty lub drewna. */
export interface Prowadnica {
  id: string;
  nazwa: string;
  /** Szerokość wewnętrzna szuflady SKW = LW - odejmij (tolerancja +0 / -1,5). */
  odejmij: number;
  /** Dopuszczalna grubość boku szuflady. */
  bok: { min: number; max: number };
  /** Długość szuflady SKL = NL - skrot. */
  skrot: number;
  zapas: number;
  nl: readonly number[];
  strona: number;
}

const CO_20 = [250, 270, 300, 320, 350, 380, 400, 420, 450, 480, 500, 520, 550, 600];

export const PROWADNICE: readonly Prowadnica[] = [
  { id: 'movento760', nazwa: 'MOVENTO 760H (40 kg)', odejmij: 42, bok: { min: 0, max: 16 }, skrot: 10, zapas: 3, nl: CO_20, strona: 421 },
  { id: 'movento766', nazwa: 'MOVENTO 766H (60 i 70 kg)', odejmij: 42, bok: { min: 0, max: 16 }, skrot: 10, zapas: 3, nl: [450, 500, 520, 550, 580, 600, 650, 700, 750], strona: 421 },
  { id: 'tandem560h', nazwa: 'TANDEM 560H, pełny wysuw', odejmij: 42, bok: { min: 11, max: 16 }, skrot: 10, zapas: 3, nl: CO_20, strona: 447 },
  { id: 'tandem550h', nazwa: 'TANDEM 550H, częściowy wysuw', odejmij: 42, bok: { min: 11, max: 16 }, skrot: 10, zapas: 3, nl: DLUGIE, strona: 449 },
  { id: 'tandem560f', nazwa: 'TANDEM 560F, bok 17–19 mm, pełny wysuw', odejmij: 49, bok: { min: 17, max: 19 }, skrot: 10, zapas: 3, nl: [250, ...DO_600], strona: 455 },
  { id: 'tandem550f', nazwa: 'TANDEM 550F, bok 17–19 mm, częściowy wysuw', odejmij: 49, bok: { min: 17, max: 19 }, skrot: 10, zapas: 3, nl: DLUGIE, strona: 457 },
];
