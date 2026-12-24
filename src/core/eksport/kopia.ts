import { z } from 'zod';
import { type ZapisaneZlecenie, ZapisaneZlecenieSchemat } from '../lista/zlecenie';

const KopiaSchemat = z.object({
  format: z.literal('formatka-kopia'),
  wersja: z.literal(1),
  zapisano: z.iso.datetime(),
  zlecenia: z.array(ZapisaneZlecenieSchemat),
});

export function utworzKopie(zlecenia: readonly ZapisaneZlecenie[], zapisano: string): string {
  return JSON.stringify({ format: 'formatka-kopia', wersja: 1, zapisano, zlecenia }, null, 1);
}

export function czytajKopie(tekst: string): ZapisaneZlecenie[] {
  let dane: unknown;
  try {
    dane = JSON.parse(tekst);
  } catch {
    throw new Error('Ten plik nie jest kopią zapasową Formatki.');
  }
  const wynik = KopiaSchemat.safeParse(dane);
  if (!wynik.success) throw new Error('Ten plik nie jest kopią zapasową Formatki albo jest uszkodzony.');
  return wynik.data.zlecenia;
}

/**
 * Wybiera z kopii zlecenia do dopisania. Niczego nie nadpisuje: gdy zlecenie na liście różni się od tego z kopii,
 * wersja z kopii trafia obok jako osobne zlecenie.
 */
export function zleceniaDoDopisania(istniejace: readonly ZapisaneZlecenie[], zKopii: readonly ZapisaneZlecenie[], noweId: () => string): ZapisaneZlecenie[] {
  const obecne = new Map(istniejace.map((z) => [z.id, z]));
  return zKopii.flatMap((z) => {
    const obecne1 = obecne.get(z.id);
    if (!obecne1) return [z];
    return obecne1.zmieniono === z.zmieniono ? [] : [{ ...z, id: noweId(), nazwa: `${z.nazwa} (z kopii)` }];
  });
}
