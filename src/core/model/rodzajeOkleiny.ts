import type { Okleina } from './schemat';

/**
 * Rodzaje obrzeży z formularza Ergosfery (komórki G14:J14).
 * „42x2” to taśma o wysokości 42 mm i grubości 2 mm. Znaczenie zapisu do potwierdzenia w Ergosferze.
 */
export const RODZAJE_OKLEINY: readonly (Okleina & { opis: string })[] = [
  { rodzaj: '1', grubosc: 1, opis: '1 mm' },
  { rodzaj: '2', grubosc: 2, opis: '2 mm' },
  { rodzaj: '42x2', grubosc: 2, opis: '42 × 2 mm' },
  { rodzaj: '42x1', grubosc: 1, opis: '42 × 1 mm' },
];

export function okleinaPoRodzaju(rodzaj: string): Okleina | null {
  const o = RODZAJE_OKLEINY.find((x) => x.rodzaj === rodzaj);
  return o ? { rodzaj: o.rodzaj, grubosc: o.grubosc } : null;
}
