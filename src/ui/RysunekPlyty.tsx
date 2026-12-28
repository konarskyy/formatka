import { SETNE_W_MM } from '../core/model/jednostki';
import type { PocietyArkusz } from '../core/rozkroj/typy';
import { wymiar } from './format';

const CO_100_MM = 100 * SETNE_W_MM;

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

export function RysunekPlyty({ arkusz: { arkusz: a, sztuki, wolne }, nr, numery, zaznaczony, onZaznacz, className = 'block max-h-[calc(100vh-330px)] min-h-60 w-full' }: Props) {
  const { dlugosc: L, szerokosc: S } = a;
  const px = Math.max(L, S * 1.2) / 560;
  const m = 20 * px;
  const najwieksza = wolne.reduce<(typeof wolne)[number] | null>((b, w) => (!b || w.w * w.h > b.w * b.h ? w : b), null);
  const opisResztki = najwieksza ? `${wymiar(najwieksza.w)} × ${wymiar(najwieksza.h)}` : '';
  const podzialka = (dl: number) => Array.from({ length: Math.ceil(dl / CO_100_MM) - 1 }, (_, i) => (i + 1) * CO_100_MM);
  const kreska = (i: number) => (i % 5 === 4 ? 9 : 5) * px;
  return (
    <svg role="img" aria-label={`Płyta ${nr}, ${sztuki.length} formatek`} viewBox={`${-m} ${-m} ${L + m + px} ${S + m + px}`} className={className} preserveAspectRatio="xMinYMin meet">
      <rect x={0} y={-m} width={L} height={14 * px} className="fill-miarka" />
      <rect x={-m} y={0} width={14 * px} height={S} className="fill-miarka" />
      <path
        className="stroke-na-miarce" strokeWidth={px} fill="none"
        d={podzialka(L).map((x, i) => `M${x} ${-m + 14 * px}v${-kreska(i)}`).join('') + podzialka(S).map((y, i) => `M${-m + 14 * px} ${y}h${-kreska(i)}`).join('')}
      />
      <rect width={L} height={S} className="fill-odpad stroke-tusz" strokeWidth={1.5 * px} />
      {najwieksza && najwieksza.w > 130 * px && najwieksza.h > 40 * px ? (
        <text x={najwieksza.x + najwieksza.w / 2} y={najwieksza.y + najwieksza.h / 2} textAnchor="middle" className="fill-tusz">
          <tspan fontSize={pismo(19 * px, najwieksza.w, opisResztki.length)} fontWeight={700}>{opisResztki}</tspan>
          <tspan x={najwieksza.x + najwieksza.w / 2} dy={17 * px} fontSize={14 * px}>resztka</tspan>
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
        const fs = Math.min(pismo(13 * px, dl, zOpisem ? opis.length + lp.toString().length + 2 : 1), wys * 0.8);
        return (
          <g key={i} onClick={() => { onZaznacz(s.formatkaId); }} className="cursor-pointer">
            <title>{`Pozycja ${lp}: ${opis}`}</title>
            <rect x={s.x} y={s.y} width={s.w} height={s.h} strokeWidth={px} className={`stroke-tusz ${s.formatkaId === zaznaczony ? 'fill-miarka' : 'fill-sosna'}`} />
            <text transform={pion ? `rotate(-90 ${cx} ${cy})` : undefined} textAnchor="middle" className={`pointer-events-none ${s.formatkaId === zaznaczony ? 'fill-na-miarce' : 'fill-tusz'}`}>
              {dwie ? (
                <><tspan x={cx} y={cy - 2 * px} fontSize={17 * px} fontWeight={700}>{lp}</tspan><tspan x={cx} y={cy + 13 * px} fontSize={pismo(13 * px, dl, opis.length)}>{opis}</tspan></>
              ) : (
                <tspan x={cx} y={cy + fs * 0.35} fontSize={fs}><tspan fontWeight={700}>{lp}</tspan>{zOpisem ? `  ${opis}` : ''}</tspan>
              )}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
