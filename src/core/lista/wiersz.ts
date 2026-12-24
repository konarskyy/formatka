import { okleinaPoRodzaju } from '../model/rodzajeOkleiny';
import { type Formatka, FormatkaSchemat } from '../model/schemat';

/** Kolejność krawędzi jak w formularzu Ergosfery: długa, długa, krótka, krótka. Pusty tekst to brak okleiny. */
export type Krawedzie = readonly [string, string, string, string];

/** Wiersz tabeli. Wymiary są tekstem, żeby błędny wpis został na ekranie razem z podpowiedzią. */
export interface Wiersz {
  id: string;
  materialId: string;
  opis: string;
  dlugosc: string;
  szerokosc: string;
  sztuki: string;
  obrot: boolean;
  krawedzie: Krawedzie;
  uwagi: string;
}

export type PoleLiczbowe = 'dlugosc' | 'szerokosc' | 'sztuki';
export type BledyWiersza = Partial<Record<PoleLiczbowe, string>>;

export function nowyWiersz(id: string, materialId: string, dane: Partial<Wiersz> = {}): Wiersz {
  return { opis: '', dlugosc: '', szerokosc: '', sztuki: '', obrot: true, krawedzie: ['', '', '', ''], uwagi: '', ...dane, id, materialId };
}

/** Czyta liczbę zapisaną po polsku, np. „720,5” albo „1 200 mm”. Zapis „1.200” odrzuca, bo jest dwuznaczny. */
export function czytajLiczbe(tekst: string): number {
  const t = tekst.replace(/[\s\u00a0\u202f]/g, '').replace(/mm$/i, '');
  if (!/^\d+([.,]\d+)?$/.test(t) || /^\d{1,3}\.\d{3}$/.test(t)) return Number.NaN;
  return Number(t.replace(',', '.'));
}

export function czyPusty(w: Wiersz): boolean {
  return [w.opis, w.dlugosc, w.szerokosc, w.sztuki, w.uwagi].every((x) => x.trim() === '');
}

export function naFormatke(w: Wiersz): { formatka: Formatka; bledy: null } | { formatka: null; bledy: BledyWiersza } {
  const [dluga1, dluga2, krotka1, krotka2] = w.krawedzie.map(okleinaPoRodzaju);
  const wynik = FormatkaSchemat.safeParse({
    id: w.id, materialId: w.materialId, opis: w.opis, uwagi: w.uwagi, obrot: w.obrot,
    dlugosc: czytajLiczbe(w.dlugosc), szerokosc: czytajLiczbe(w.szerokosc), sztuki: czytajLiczbe(w.sztuki),
    oklejenie: { dluga1, dluga2, krotka1, krotka2 },
  });
  if (wynik.success) return { formatka: wynik.data, bledy: null };
  const bledy: BledyWiersza = {};
  for (const { path, message } of wynik.error.issues) {
    const pole = path[0];
    if (pole === 'dlugosc' || pole === 'szerokosc' || pole === 'sztuki') bledy[pole] ??= message;
    else throw new Error(`Nieoczekiwany błąd w polu ${path.join('.')}: ${message}`);
  }
  return { formatka: null, bledy };
}
