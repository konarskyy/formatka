import type { z } from 'zod';

/** Wynik kalkulatora albo błędy przypisane do pól formularza. Klucz „ogolny” dotyczy całego zestawu danych. */
export type Bledy = Record<string, string>;
export type Wynik<T> = { dane: T; bledy: null } | { dane: null; bledy: Bledy };

export const dobrze = <T>(dane: T): Wynik<T> => ({ dane, bledy: null });
export const zle = (bledy: Bledy): { dane: null; bledy: Bledy } => ({ dane: null, bledy });

/** Sprawdza pola i dopiero poprawne przekazuje do obliczeń. */
export function policz<S extends z.ZodType, T>(schemat: S, wejscie: z.input<S>, oblicz: (dane: z.output<S>) => Wynik<T>): Wynik<T> {
  const w = schemat.safeParse(wejscie);
  if (w.success) return oblicz(w.data);
  const bledy: Bledy = {};
  for (const { path, message } of w.error.issues) bledy[String(path[0] ?? 'ogolny')] ??= message;
  return zle(bledy);
}

/** Liczba w komunikatach i na rysunkach, z polskim przecinkiem. */
export const tekstMm = (mm: number) => String(mm).replace('.', ',');
