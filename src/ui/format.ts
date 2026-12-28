import { setneNaMm } from '../core/model/jednostki';

export const liczba = (x: number, miejsca: number) => x.toLocaleString('pl-PL', { minimumFractionDigits: miejsca, maximumFractionDigits: miejsca, useGrouping: false });
export const wymiar = (setne: number) => setneNaMm(setne).toLocaleString('pl-PL', { useGrouping: false });

/** 1 płyta, 2 płyty, 5 płyt, 12 płyt, 22 płyty. */
export function odmien(n: number, jedna: string, kilka: string, wiele: string): string {
  if (n === 1) return jedna;
  return n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? kilka : wiele;
}
