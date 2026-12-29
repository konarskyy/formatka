import type { Material } from './schemat';

/** Tymczasowa nazwa płyty, dopóki użytkownik nie wpisze wzoru. Płyty tej samej grubości dostają kolejne numery. */
export function nazwaTymczasowa(grubosc: number, inne: readonly Material[]): string {
  const nazwa = `Płyta ${String(grubosc).replace('.', ',')} mm`;
  let wynik = nazwa;
  for (let nr = 2; inne.some((m) => m.nazwa === wynik); nr++) wynik = `${nazwa} (${nr})`;
  return wynik;
}

/** Wzór płyty, np. „Egger W960 SM”, albo pusty tekst, gdy go jeszcze nie wpisano. */
export function wzorPlyty(m: Material): string {
  return /^Płyta \d+(,\d+)? mm( \(\d+\))?$/.test(m.nazwa) ? '' : m.nazwa;
}

/** Płyty, z których można wyciąć formatkę z płyty `materialId`: inny wzór, ale zawsze ta sama grubość. */
export function plytyDoZamiany(materialy: readonly Material[], materialId: string): Material[] {
  const grubosc = materialy.find((m) => m.id === materialId)?.grubosc;
  return materialy.filter((m) => m.grubosc === grubosc);
}

/** Obrzeże ma zwykle ten sam wzór co płyta, więc puste pole przejmuje wzór płyty. */
export function wzorObrzeza(m: Material): string {
  return m.obrzeze.trim() || wzorPlyty(m).trim();
}
