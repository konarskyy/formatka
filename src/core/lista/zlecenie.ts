import { z } from 'zod';
import { MaterialSchemat, ResztkaSchemat, UstawieniaSchemat } from '../model/schemat';
import { ZestawSchemat } from './artykuly';
import { czyPusty, naFormatke, type Wiersz } from './wiersz';

const Krawedz = z.string();

export const WierszSchemat = z.object({
  id: z.string().min(1),
  materialId: z.string().min(1),
  opis: z.string(),
  dlugosc: z.string(),
  szerokosc: z.string(),
  sztuki: z.string(),
  obrot: z.boolean(),
  krawedzie: z.tuple([Krawedz, Krawedz, Krawedz, Krawedz]).readonly(),
  uwagi: z.string(),
});

export const TrescSchemat = z.object({
  nazwa: z.string(),
  materialy: z.array(MaterialSchemat).min(1),
  wiersze: z.array(WierszSchemat),
  resztki: z.array(ResztkaSchemat),
  ustawienia: UstawieniaSchemat,
  /** Artykuły (okucia) z wczytanych plików. Starsze zapisy ich nie mają. */
  artykuly: z.array(ZestawSchemat).default([]),
});

/** Treść zlecenia, którą użytkownik edytuje i może cofać. */
export type Zlecenie = z.infer<typeof TrescSchemat>;

/** Zlecenie w bazie i w kopii zapasowej. Daty w ISO 8601. */
export const ZapisaneZlecenieSchemat = TrescSchemat.extend({
  id: z.string().min(1),
  utworzono: z.iso.datetime(),
  zmieniono: z.iso.datetime(),
});
export type ZapisaneZlecenie = z.infer<typeof ZapisaneZlecenieSchemat>;

export function podsumujWiersze(wiersze: readonly Wiersz[]) {
  const wypelnione = wiersze.filter((w) => !czyPusty(w));
  const formatki = wypelnione.map((w) => naFormatke(w).formatka).filter((f) => f !== null);
  return { formatki, pozycje: wypelnione.length, bledne: wypelnione.length - formatki.length, sztuki: formatki.reduce((s, f) => s + f.sztuki, 0) };
}
