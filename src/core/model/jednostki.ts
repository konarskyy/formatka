/**
 * W obliczeniach wymiary są liczbami całkowitymi w dziesiątych częściach milimetra (dmm).
 * Dzięki temu okleina 0,6 mm nie wprowadza błędów zaokrągleń.
 */
export const DMM_W_MM = 10;

export function mmNaDmm(mm: number): number {
  return Math.round(mm * DMM_W_MM);
}

export function dmmNaMm(dmm: number): number {
  return dmm / DMM_W_MM;
}
