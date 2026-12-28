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
    <main className="strona"><div className="max-w-6xl px-5 py-5 sm:px-8">
      <div className="mb-4 flex flex-wrap items-baseline gap-x-6">
        <h1 className="text-[20px] font-semibold tracking-[-0.01em]">Kalkulatory</h1>
        {cel ? <a href={`#/zlecenie/${cel.id}`} className="odnosnik">Wróć do zlecenia „{nazwaZlecenia}”</a> : null}
      </div>
      <nav aria-label="Kalkulatory" className="mb-6 flex flex-wrap gap-x-5 border-b border-linia">
        {ZAKLADKI.map((z) => (
          <button key={z.id} type="button" aria-current={z === aktywna ? 'page' : undefined} className={`-mb-px py-2 text-[14px] font-medium ${z === aktywna ? 'border-b-2 border-akcent' : 'border-b-2 border-transparent text-szary hover:text-tusz'}`} onClick={() => { ustaw({ zakladka: z.id }); }}>{z.nazwa}</button>
        ))}
      </nav>
      {aktywna?.tresc(cel)}
      </div>
    </main>
  );
}
