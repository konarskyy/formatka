import { BEZ_OKLEINY, type Formatka, type Material, PLYTA_DOMYSLNA } from '../model/schemat';

export const BIEL: Material = { id: 'biel', nazwa: 'Biel testowa', grubosc: 18, plyta: PLYTA_DOMYSLNA, cena: null, uslojenie: false, obrzeze: '' };

export function formatka(id: string, dlugosc: number, szerokosc: number, sztuki: number, reszta: Partial<Formatka> = {}): Formatka {
  return { id, opis: '', dlugosc, szerokosc, sztuki, materialId: BIEL.id, obrot: true, oklejenie: BEZ_OKLEINY, uwagi: '', ...reszta };
}

/** Wymiary, sztuki i oklejone krawędzie [długa, długa, krótka, krótka] z prawdziwego zamówienia, bez danych klienta. */
const KORPUSY: readonly (readonly [number, number, number, string])[] = [
  [757, 540, 2, '1000'], [414, 540, 2, '1000'], [414, 520, 2, '1000'], [757, 540, 2, '1000'], [764, 80, 2, '1100'],
  [764, 540, 1, '1000'], [701, 330, 2, '1011'], [829, 330, 2, '1000'], [829, 310, 2, '1000'], [700, 330, 2, '1011'],
  [764, 330, 2, '1000'], [764, 310, 1, '1000'], [700, 177, 2, '1000'], [564, 177, 4, '1000'], [664, 426, 1, '1000'],
  [757, 540, 2, '1000'], [809, 540, 2, '1000'],
];

export const ZAMOWIENIE_KORPUSY: Formatka[] = KORPUSY.map(([d, s, n, k], i) => {
  const o = (nr: number) => (k[nr] === '1' ? { rodzaj: '1', grubosc: 1 } : null);
  return formatka(`p${i + 1}`, d, s, n, { oklejenie: { dluga1: o(0), dluga2: o(1), krotka1: o(2), krotka2: o(3) } });
});
