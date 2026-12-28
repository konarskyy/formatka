/**
 * W obliczeniach wymiary są liczbami całkowitymi w setnych częściach milimetra.
 * Dzięki temu okleina 0,6 mm ani wymiar 396,25 mm nie wprowadzają błędów zaokrągleń.
 */
export const SETNE_W_MM = 100;

export function mmNaSetne(mm: number): number {
  return Math.round(mm * SETNE_W_MM);
}

export function setneNaMm(setne: number): number {
  return setne / SETNE_W_MM;
}
