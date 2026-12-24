import type { Krawedzie } from '../core/lista/wiersz';

const LINIE = ['M2 3H30', 'M2 17H30', 'M3 2V18', 'M29 2V18'];

/** Formatka z długością w poziomie. Gruba niebieska linia to krawędź z okleiną. */
export function IkonaOkleiny({ krawedzie }: { krawedzie: Krawedzie }) {
  return (
    <svg aria-hidden="true" width="32" height="20" viewBox="0 0 32 20">
      {LINIE.map((d, i) => (
        <path key={d} d={d} strokeWidth={krawedzie[i] ? 4 : 1} className={krawedzie[i] ? 'stroke-okleina' : 'stroke-[#a9abae]'} />
      ))}
    </svg>
  );
}
