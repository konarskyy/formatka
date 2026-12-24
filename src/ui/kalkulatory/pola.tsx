import { type ReactNode, useState } from 'react';
import type { Bledy } from '../../core/kalkulatory/wynik';
import { czytajLiczbe } from '../../core/lista/wiersz';

const KLUCZ = 'formatka.kalkulator.';

function odczytaj<T extends Record<string, string>>(nazwa: string, domyslne: T): T {
  try {
    const zapis: unknown = JSON.parse(localStorage.getItem(KLUCZ + nazwa) ?? '{}');
    if (typeof zapis !== 'object' || zapis === null) return domyslne;
    return Object.fromEntries(Object.entries({ ...domyslne, ...zapis }).filter(([k, v]) => k in domyslne && typeof v === 'string')) as T;
  } catch {
    return domyslne;
  }
}

/** Pola kalkulatora jako teksty. Ostatnie wpisy zostają na tym komputerze, żeby stałych danych nie wpisywać co raz. */
export function usePola<T extends Record<string, string>>(nazwa: string, domyslne: T): [T, (zmiany: Partial<T>) => void] {
  const [pola, setPola] = useState(() => odczytaj(nazwa, domyslne));
  return [pola, (zmiany) => {
    const nowe = { ...pola, ...zmiany };
    setPola(nowe);
    try { localStorage.setItem(KLUCZ + nazwa, JSON.stringify(nowe)); } catch { /* Pełna pamięć przeglądarki nie może zatrzymać liczenia. */ }
  }];
}

/** Położenie może być ujemne, np. front niżej niż dół boku. */
export function czytajPolozenie(tekst: string): number {
  const t = tekst.trim();
  return /^[-–−]/.test(t) ? -czytajLiczbe(t.slice(1)) : czytajLiczbe(t);
}

/** Lista wysokości oddzielonych spacją lub średnikiem. Puste pole to null, czyli rozkład równy. */
export function czytajListe(tekst: string): number[] | null {
  const czesci = tekst.split(/[\s;]+/).filter((x) => x !== '');
  return czesci.length === 0 ? null : czesci.map(czytajLiczbe);
}

interface PropsPola<T> { pola: T; ustaw: (z: Partial<T>) => void; bledy: Bledy | null; klucz: keyof T & string; nazwa: string; pomoc?: string; tekstowe?: boolean }

export function Pole<T extends Record<string, string>>({ pola, ustaw, bledy, klucz, nazwa, pomoc, tekstowe = false }: PropsPola<T>) {
  // Puste pole nie jest pomyłką, więc zamiast czerwonego błędu ma tylko podświetlenie.
  const puste = pola[klucz]?.trim() === '';
  const blad = puste ? undefined : bledy?.[klucz];
  return (
    <label className="block font-semibold">{nazwa}
      <input className={`pole mt-1 font-normal ${puste && bledy?.[klucz] ? 'bg-miarka-jasna' : ''}`} inputMode={tekstowe ? 'text' : 'decimal'} autoComplete="off" value={pola[klucz]} aria-invalid={blad !== undefined} onChange={(e) => { ustaw({ [klucz]: e.target.value } as Partial<T>); }} />
      {blad ? <span className="block text-[15px] text-blad">{blad}</span> : pomoc ? <span className="block text-sm font-normal text-szary">{pomoc}</span> : null}
    </label>
  );
}

export function Wybor<T extends Record<string, string>>({ pola, ustaw, bledy, klucz, nazwa, opcje, pomoc }: Omit<PropsPola<T>, 'tekstowe'> & { opcje: readonly (readonly [string, string])[] }) {
  const blad = bledy?.[klucz];
  return (
    <label className="block font-semibold">{nazwa}
      <select className="pole mt-1 font-normal" value={pola[klucz]} aria-invalid={blad !== undefined} onChange={(e) => { ustaw({ [klucz]: e.target.value } as Partial<T>); }}>
        {opcje.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
      </select>
      {blad ? <span className="block text-[15px] text-blad">{blad}</span> : pomoc ? <span className="block text-sm font-normal text-szary">{pomoc}</span> : null}
    </label>
  );
}

export function Zaznacz<T extends Record<string, string>>({ pola, ustaw, klucz, nazwa }: Pick<PropsPola<T>, 'pola' | 'ustaw' | 'klucz' | 'nazwa'>) {
  return (
    <label className="flex items-center gap-3 text-base font-semibold">
      <input type="checkbox" className="size-5 accent-tusz" checked={pola[klucz] === 'tak'} onChange={(e) => { ustaw({ [klucz]: e.target.checked ? 'tak' : '' } as Partial<T>); }} />{nazwa}
    </label>
  );
}

/** Formularz po lewej, wynik po prawej. */
export function Uklad({ formularz, wynik }: { formularz: ReactNode; wynik: ReactNode }) {
  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)]">
      <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); }}>{formularz}</form>
      <section aria-label="Wynik" className="min-w-0">{wynik}</section>
    </div>
  );
}

export const Para = ({ children }: { children: ReactNode }) => <div className="grid grid-cols-2 items-start gap-4">{children}</div>;

export function DuzaLiczba({ nazwa, wartosc }: { nazwa: string; wartosc: string }) {
  return <p className="mb-3"><span className="block text-[15px] text-szary">{nazwa}</span><strong className="text-4xl font-bold">{wartosc}</strong></p>;
}

export function BrakWyniku({ bledy }: { bledy: Bledy }) {
  return bledy.ogolny ? <p role="alert" className="text-lg font-semibold text-blad">{bledy.ogolny}</p> : <p className="text-lg">Uzupełnij żółte pola i popraw czerwone, a wynik pojawi się tutaj.</p>;
}

export function Zrodlo({ href, children }: { href: string; children: ReactNode }) {
  return <p className="mt-4 text-sm text-szary">Źródło wzorów: <a className="font-semibold text-okleina underline" href={href} target="_blank" rel="noreferrer">{children}</a></p>;
}
