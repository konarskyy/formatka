import type { PocietyArkusz } from '../core/rozkroj/typy';
import { wymiar } from './format';

/** Linia wymiarowa całej płyty. Obwódka napisu w kolorze tła przerywa linię. */
function Wymiar({ x1, y1, x2, y2, t, px }: { x1: number; y1: number; x2: number; y2: number; t: string; px: number }) {
  const pion = x1 === x2;
  const [cx, cy] = [(x1 + x2) / 2, (y1 + y2) / 2];
  const k = 4 * px;
  const konce = [[x1, y1], [x2, y2]].map(([x = 0, y = 0]) => `M${x - k} ${y + k}L${x + k} ${y - k}`).join('');
  return <><path d={`M${x1} ${y1}L${x2} ${y2}${konce}`} strokeWidth={0.8 * px} className="stroke-szary" /><text transform={pion ? `rotate(-90 ${cx} ${cy})` : undefined} x={cx} y={cy + 4 * px} textAnchor="middle" fontSize={11.5 * px} strokeWidth={10 * px} paintOrder="stroke" className="fill-tusz stroke-tlo">{t}</text></>;
}


interface Props {
  arkusz: PocietyArkusz;
  nr: number;
  numery: ReadonlyMap<string, number>;
  zaznaczony: string | null;
  onZaznacz: (id: string) => void;
  className?: string;
}

/** Największe pismo, przy którym tekst mieści się na podanej długości. Znak zajmuje około połowy wysokości pisma. */
const pismo = (najwieksze: number, miejsce: number, znaki: number) => Math.min(najwieksze, miejsce / (znaki * 0.5));

export function RysunekPlyty({ arkusz: { arkusz: a, sztuki, wolne }, nr, numery, zaznaczony, onZaznacz, className = 'block max-h-[calc(100vh-250px)] min-h-60 w-full' }: Props) {
  const { dlugosc: L, szerokosc: S } = a;
  const px = Math.max(L, S * 1.2) / 560;
  const m = 20 * px;
  const najwieksza = wolne.reduce<(typeof wolne)[number] | null>((b, w) => (!b || w.w * w.h > b.w * b.h ? w : b), null);
  const opisResztki = najwieksza ? `${wymiar(najwieksza.w)} × ${wymiar(najwieksza.h)}` : '';
  return (
    <svg role="img" aria-label={`Płyta ${nr}, ${sztuki.length} formatek`} viewBox={`${-m} ${-m} ${L + m + px} ${S + m + px}`} className={className} preserveAspectRatio="xMinYMin meet">
      <Wymiar x1={0} y1={-m * 0.55} x2={L} y2={-m * 0.55} t={wymiar(L)} px={px} />
      <Wymiar x1={-m * 0.55} y1={S} x2={-m * 0.55} y2={0} t={wymiar(S)} px={px} />
      <rect width={L} height={S} className="fill-odpad stroke-kreska" strokeWidth={0.8 * px} />
      {najwieksza && najwieksza.w > 130 * px && najwieksza.h > 40 * px ? (
        <text x={najwieksza.x + najwieksza.w / 2} y={najwieksza.y + najwieksza.h / 2} textAnchor="middle" className="fill-tusz">
          <tspan fontSize={pismo(15 * px, najwieksza.w, opisResztki.length)} fontWeight={600}>{opisResztki}</tspan>
          <tspan x={najwieksza.x + najwieksza.w / 2} dy={14 * px} fontSize={11 * px} className="fill-szary">resztka</tspan>
        </text>
      ) : null}
      {sztuki.map((s, i) => {
        const cx = s.x + s.w / 2;
        const cy = s.y + s.h / 2;
        const opis = `${wymiar(s.w)} × ${wymiar(s.h)}`;
        const pion = s.w < 75 * px && s.h > s.w;
        const [dl, wys] = pion ? [s.h, s.w] : [s.w, s.h];
        const lp = numery.get(s.formatkaId) ?? '?';
        const dwie = wys >= 36 * px && dl >= 62 * px;
        const zOpisem = dl >= 85 * px;
        const fs = Math.min(pismo(11 * px, dl, zOpisem ? opis.length + lp.toString().length + 2 : 1), wys * 0.8);
        return (
          <g key={i} onClick={() => { onZaznacz(s.formatkaId); }} className="cursor-pointer">
            <title>{`Pozycja ${lp}: ${opis}`}</title>
            <rect x={s.x} y={s.y} width={s.w} height={s.h} strokeWidth={0.8 * px} className={`stroke-kreska ${s.formatkaId === zaznaczony ? 'fill-akcent' : 'fill-sosna hover:brightness-95'}`} />
            <text transform={pion ? `rotate(-90 ${cx} ${cy})` : undefined} textAnchor="middle" className={`pointer-events-none ${s.formatkaId === zaznaczony ? 'fill-na-akcencie' : 'fill-tusz'}`}>
              {dwie ? (
                <><tspan x={cx} y={cy - 2 * px} fontSize={14 * px} fontWeight={600}>{lp}</tspan><tspan x={cx} y={cy + 13 * px} fontSize={pismo(11 * px, dl, opis.length)}>{opis}</tspan></>
              ) : (
                <tspan x={cx} y={cy + fs * 0.35} fontSize={fs}><tspan fontWeight={600}>{lp}</tspan>{zOpisem ? `  ${opis}` : ''}</tspan>
              )}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
