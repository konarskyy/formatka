import { opisPlyty } from '../core/eksport/ergosfera';
import { numeryPozycji } from '../core/lista/kody';
import { czyPusty } from '../core/lista/wiersz';
import type { Zlecenie } from '../core/lista/zlecenie';
import type { RozkrojMaterialu } from '../core/rozkroj/rozkroj';
import { liczba, odmien } from './format';
import { IkonaOkleiny } from './IkonaOkleiny';
import { RysunekPlyty } from './RysunekPlyty';

/** Kartki A4 w poziomie, widoczne tylko na wydruku: lista każdej płyty, a potem po jednym rysunku na stronę. */
export function Wydruk({ zlecenie, rozkroje }: { zlecenie: Zlecenie; rozkroje: RozkrojMaterialu[] }) {
  const numery = numeryPozycji(zlecenie);
  return (
    <div className="hidden print:block" data-testid="wydruk">
      {zlecenie.materialy.map((m) => {
        const wiersze = zlecenie.wiersze.filter((w) => w.materialId === m.id);
        const rozkroj = rozkroje.find((r) => r.materialId === m.id);
        if (wiersze.every(czyPusty) || !rozkroj) return null;
        const tytul = `${zlecenie.nazwa}, ${opisPlyty(m)}`;
        const brak = rozkroj.niezmieszczone.reduce((s, n) => s + n.sztuki, 0);
        return [
          <section key={m.id} className="break-after-page last:break-after-auto">
            <h1 className="text-xl font-bold">{tytul}</h1>
            <p className="mb-2 text-sm">{rozkroj.liczbaPlyt} {odmien(rozkroj.liczbaPlyt, 'płyta', 'płyty', 'płyt')} {m.plyta.dlugosc} × {m.plyta.szerokosc}, wykorzystanie {liczba(rozkroj.wykorzystanie * 100, 1)}%, rzaz {zlecenie.ustawienia.rzaz}, obrzynanie {zlecenie.ustawienia.obrzynanie}</p>
            {brak > 0 ? <p className="mb-2 font-bold">Nie mieści się: {brak} {odmien(brak, 'sztuka', 'sztuki', 'sztuk')}</p> : null}
            <table className="w-full text-sm">
              <thead><tr className="border-b-2 border-tusz text-left"><th className="w-8">Lp</th><th>Opis</th><th className="text-right">Długość</th><th className="text-right">Szerokość</th><th className="text-right">Grubość</th><th className="pr-4 text-right">Sztuk</th><th>Okleina</th><th>Cechy elementu</th></tr></thead>
              <tbody>
                {wiersze.map((w) => (czyPusty(w) ? null : (
                  <tr key={w.id} className="break-inside-avoid border-b border-linia"><td>{numery.get(w.id)}</td><td>{w.opis}</td><td className="text-right font-semibold">{w.dlugosc}</td><td className="text-right font-semibold">{w.szerokosc}</td><td className="text-right">{String(m.grubosc).replace('.', ',')}</td><td className="pr-4 text-right font-semibold">{w.sztuki}</td><td><span className="flex items-center gap-2"><IkonaOkleiny krawedzie={w.krawedzie} />{[...new Set(w.krawedzie.filter(Boolean))].join(', ')}</span></td><td>{w.uwagi}</td></tr>
                )))}
              </tbody>
            </table>
          </section>,
          ...rozkroj.arkusze.map((a, i) => (
            <section key={`${m.id}-${i}`} className="break-after-page last:break-after-auto">
              <h2 className="mb-2 text-lg font-bold">{tytul}: {a.arkusz.rodzaj === 'resztka' ? 'resztka' : 'płyta'} {i + 1} z {rozkroj.arkusze.length}</h2>
              <RysunekPlyty arkusz={a} nr={i + 1} numery={numery} zaznaczony={null} onZaznacz={() => undefined} className="block h-[165mm] w-full" />
            </section>
          )),
        ];
      })}
    </div>
  );
}
