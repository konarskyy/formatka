import type { ReactNode } from 'react';
import { usePola } from './pola';
import { PolkiIZawiasy } from './PolkiIZawiasy';
import { PrzekatnaILuk, RownyRozstaw } from './Rozstaw';
import { type CelFormatek, SzufladySkrzynkowe, SzufladySystemowe } from './Szuflady';

const ZAKLADKI: readonly { id: string; nazwa: string; tresc: (cel: CelFormatek) => ReactNode }[] = [
  { id: 'systemowe', nazwa: 'Szuflady systemowe', tresc: (cel) => <SzufladySystemowe cel={cel} /> },
  { id: 'skrzynkowe', nazwa: 'Szuflady skrzynkowe', tresc: (cel) => <SzufladySkrzynkowe cel={cel} /> },
  { id: 'polki', nazwa: 'Półki i zawiasy', tresc: () => <PolkiIZawiasy /> },
  { id: 'rozstaw', nazwa: 'Równy rozstaw', tresc: () => <RownyRozstaw /> },
  { id: 'luk', nazwa: 'Przekątna i łuk', tresc: () => <PrzekatnaILuk /> },
];

export function Kalkulatory({ cel, nazwaZlecenia }: { cel: CelFormatek; nazwaZlecenia?: string }) {
  const [{ zakladka }, ustaw] = usePola('zakladka', { zakladka: 'systemowe' });
  const aktywna = ZAKLADKI.find((z) => z.id === zakladka) ?? ZAKLADKI[0];
  return (
    <main className="mx-auto w-full max-w-7xl px-6 py-6">
      <div className="mb-4 flex flex-wrap items-baseline gap-x-6">
        <h1 className="text-3xl font-bold">Kalkulatory</h1>
        {cel ? <a href={`#/zlecenie/${cel.id}`} className="font-semibold text-okleina underline">Wróć do zlecenia „{nazwaZlecenia}”</a> : null}
      </div>
      <nav aria-label="Kalkulatory" className="mb-6 flex flex-wrap gap-x-6 border-b-2 border-tusz">
        {ZAKLADKI.map((z) => (
          <button key={z.id} type="button" aria-current={z === aktywna ? 'page' : undefined} className={`px-1 py-2 text-lg font-semibold ${z === aktywna ? 'border-b-[6px] border-miarka' : 'border-b-[6px] border-transparent text-szary hover:text-tusz'}`} onClick={() => { ustaw({ zakladka: z.id }); }}>{z.nazwa}</button>
        ))}
      </nav>
      {aktywna?.tresc(cel)}
    </main>
  );
}
