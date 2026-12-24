import type { Formatka } from '../model/schemat';

/**
 * Metry okleiny według rodzaju, bez naddatku na oklejarkę.
 * Wzór: suma (długość krawędzi × sztuki) / 1000, liczona z wymiaru gotowego.
 * Źródło: kolumny „Oklejanie [mb]” w formularzu zamówienia Ergosfery.
 */
export function metryOkleiny(formatki: readonly Formatka[]): Map<string, number> {
  const mm = new Map<string, number>();
  for (const f of formatki) {
    const { dluga1, dluga2, krotka1, krotka2 } = f.oklejenie;
    for (const [okleina, bok] of [[dluga1, f.dlugosc], [dluga2, f.dlugosc], [krotka1, f.szerokosc], [krotka2, f.szerokosc]] as const) {
      if (okleina) mm.set(okleina.rodzaj, (mm.get(okleina.rodzaj) ?? 0) + bok * f.sztuki);
    }
  }
  return new Map([...mm].map(([rodzaj, suma]) => [rodzaj, suma / 1000]));
}
