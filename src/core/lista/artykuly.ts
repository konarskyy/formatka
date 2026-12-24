import { z } from 'zod';
import { czytajLiczbe } from './wiersz';

export const ArtykulSchemat = z.object({
  /** Tekst z pliku, żeby nieczytelna ilość nie zginęła. */
  ilosc: z.string(),
  /** Numer identyfikacyjny jest tekstem, bo zaczyna się od zera. */
  nrIdent: z.string(),
  nrArt: z.string(),
  nazwa: z.string(),
  kolor: z.string(),
});
export type Artykul = z.infer<typeof ArtykulSchemat>;

/** Artykuły (okucia) jednego mebla, czyli jednego wczytanego pliku. */
export const ZestawSchemat = z.object({
  // Identyfikator jest częścią nazwy pola w bazie (`rekordy.ts`), a kropka oznaczałaby tam pole zagnieżdżone.
  id: z.string().regex(/^[\w-]+$/),
  mebel: z.string(),
  artykuly: z.array(ArtykulSchemat),
});
export type Zestaw = z.infer<typeof ZestawSchemat>;

export interface SumaArtykulu extends Omit<Artykul, 'ilosc'> {
  ilosc: number;
  meble: { mebel: string; ilosc: number }[];
  /** Meble, w których ilości nie da się odczytać. Nie ma ich w sumie. */
  nieczytelne: string[];
}

/** Sumuje ilości po numerze identyfikacyjnym. Artykuły bez numeru łączy tylko wtedy, gdy zgadza się cała reszta opisu. */
export function sumujArtykuly(zestawy: readonly Zestaw[]): SumaArtykulu[] {
  const sumy = new Map<string, SumaArtykulu>();
  for (const { mebel, artykuly } of zestawy) {
    for (const a of artykuly) {
      const nr = a.nrIdent.replace(/\s/g, '');
      const klucz = nr === '' ? JSON.stringify([a.nrArt, a.nazwa, a.kolor]) : nr;
      const s = sumy.get(klucz) ?? { nrIdent: a.nrIdent, nrArt: a.nrArt, nazwa: a.nazwa, kolor: a.kolor, ilosc: 0, meble: [], nieczytelne: [] };
      sumy.set(klucz, s);
      const ilosc = czytajLiczbe(a.ilosc);
      if (Number.isNaN(ilosc)) { s.nieczytelne.push(mebel); continue; }
      // Tysięczne części, bo ilość bywa ułamkiem, np. metry.
      s.ilosc = (Math.round(s.ilosc * 1000) + Math.round(ilosc * 1000)) / 1000;
      s.meble.push({ mebel, ilosc });
    }
  }
  return [...sumy.values()].sort((a, b) => a.nazwa.localeCompare(b.nazwa, 'pl') || (a.nrIdent < b.nrIdent ? -1 : 1));
}
