import { useLiveQuery } from 'dexie-react-hooks';
import { useRef, useState } from 'react';
import { podsumujWiersze } from '../core/lista/zlecenie';
import { dodajZlecenie, duplikujZlecenie, kopiaZapasowa, usunZlecenie, wczytajKopie, wszystkieZlecenia } from '../db/zlecenia';
import { odmien } from './format';
import { Ikona } from './Ikona';
import { Naglowek } from './Naglowek';
import { Okno } from './Okno';
import { pobierz } from './pobierz';
import { opisSynchronizacji, useSynchronizacja, Wspolne } from './Wspolne';

const kiedy = (iso: string) => new Date(iso).toLocaleString('pl-PL', { dateStyle: 'medium', timeStyle: 'short' });

export function ListaZlecen() {
  const sync = useSynchronizacja();
  const zlecenia = useLiveQuery(wszystkieZlecenia);
  const [szukaj, setSzukaj] = useState('');
  const [komunikat, setKomunikat] = useState<{ tekst: string; blad: boolean } | null>(null);
  const [doUsuniecia, setDoUsuniecia] = useState<{ id: string; nazwa: string } | null>(null);
  const plik = useRef<HTMLInputElement>(null);
  const widoczne = zlecenia?.filter((z) => z.nazwa.toLocaleLowerCase('pl').includes(szukaj.trim().toLocaleLowerCase('pl')));

  const wykonaj = (f: () => Promise<string | undefined>) => {
    f().then(
      (tekst) => { setKomunikat(tekst === undefined ? null : { tekst, blad: false }); },
      (e: unknown) => { setKomunikat({ tekst: e instanceof Error ? e.message : String(e), blad: true }); },
    );
  };

  return (
    <div className="strona min-h-screen">
      <Naglowek aktywne="zlecenia">{opisSynchronizacji(sync)}</Naglowek>
      <main className="max-w-6xl px-5 py-5 sm:px-8">
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <h1 className="mr-auto text-[20px] font-semibold tracking-[-0.01em]">Zlecenia</h1>
          <input type="search" aria-label="Szukaj zlecenia" placeholder="Szukaj" value={szukaj} onChange={(e) => { setSzukaj(e.target.value); }} className="pole h-8 max-w-60 text-[13.5px]" />
          <button type="button" className="przycisk przycisk-glowny" onClick={() => { wykonaj(async () => { location.hash = `#/zlecenie/${await dodajZlecenie()}`; return undefined; }); }}><Ikona nazwa="plus" />Nowe zlecenie</button>
        </div>
        {komunikat ? <p role="status" className={`mb-4 font-semibold ${komunikat.blad ? 'text-blad' : ''}`}>{komunikat.tekst}</p> : null}
        {widoczne && widoczne.length > 0 ? (
          <table className="w-full table-fixed border-separate border-spacing-0">
            <thead><tr className="text-left text-[12.5px] text-szary *:h-8 *:border-b *:border-ramka *:px-2 *:font-medium"><th>Nazwa</th><th className="w-[28%] max-md:hidden">Płyty</th><th className="w-16 text-right">Sztuk</th><th className="w-48 max-md:hidden">Zmienione</th><th className="w-24"><span className="sr-only">Działania</span></th></tr></thead>
            <tbody>
            {widoczne.map((z) => {
              const { sztuki, bledne } = podsumujWiersze(z.tresc?.wiersze ?? []);
              return (
                <tr key={z.id} className="hover:bg-odpad *:h-11 *:border-b *:border-linia *:px-2">
                  <td><a href={`#/zlecenie/${z.id}`} className="block truncate text-[14.5px] font-medium">{z.nazwa || 'Bez nazwy'}</a>{z.tresc ? null : <p className="py-1 text-[12.5px] text-blad">Zapis jest uszkodzony. Przywróć to zlecenie z kopii.</p>}{bledne > 0 ? <p className="text-[12.5px] text-blad">Pozycje do poprawy: {bledne}</p> : null}</td>
                  <td className="truncate text-szary max-md:hidden">{z.tresc?.materialy.map((m) => m.nazwa).join(', ')}</td>
                  <td className="text-right">{sztuki}</td><td className="truncate text-szary max-md:hidden">{kiedy(z.zmieniono)}</td>
                  <td><div className="flex justify-end text-szary">
                    <button type="button" className="przycisk-cichy" title="Duplikuj" aria-label={`Duplikuj: ${z.nazwa}`} onClick={() => { wykonaj(async () => { await duplikujZlecenie(z); return undefined; }); }}><Ikona nazwa="kopiuj" /></button>
                    <button type="button" className="przycisk-cichy" title="Usuń" aria-label={`Usuń: ${z.nazwa}`} onClick={() => { setDoUsuniecia(z); }}><Ikona nazwa="kosz" /></button></div></td>
                </tr>
              );
            })}
            </tbody>
          </table>
        ) : widoczne ? <p className="border-t border-linia py-10 text-[15px] text-szary">{szukaj ? 'Żadne zlecenie nie ma takiej nazwy.' : 'Nie ma jeszcze żadnego zlecenia.'}</p> : null}

        <div className="mt-10 grid gap-10 md:grid-cols-2">
        <Wspolne sync={sync} />

        <section className="border-t border-linia pt-4">
          <h2 className="text-[14px] font-semibold">Kopia zapasowa</h2>
          <p className="mt-1 mb-3 max-w-2xl text-szary">Przeglądarka może usunąć dane, więc co jakiś czas zapisz kopię na dysku. Wczytanie kopii dopisuje zlecenia i nigdy nie nadpisuje tych z listy.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="przycisk" disabled={!zlecenia?.length} onClick={() => { wykonaj(async () => { const { tekst, uszkodzone } = await kopiaZapasowa(); pobierz(`Formatka kopia ${new Date().toLocaleDateString('sv')}.json`, tekst, 'application/json'); return uszkodzone > 0 ? `Kopia nie zawiera uszkodzonych zleceń: ${uszkodzone}.` : undefined; }); }}>Zapisz kopię</button>
            <button type="button" className="przycisk" onClick={() => plik.current?.click()}>Wczytaj kopię</button>
            <input ref={plik} type="file" accept=".json,application/json" hidden data-testid="plik-kopii" onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) wykonaj(async () => { const n = await wczytajKopie(await f.text()); return n === 0 ? 'Wszystkie zlecenia z kopii są już na liście.' : `Dopisano ${n} ${odmien(n, 'zlecenie', 'zlecenia', 'zleceń')}.`; });
            }} />
          </div>
        </section></div>
        <p className="mt-4 text-[12.5px] text-szary">Wersja aplikacji: {kiedy(__WERSJA__)}</p>
      </main>
      {doUsuniecia ? (
        <Okno tytul="Usunąć zlecenie?" onZamknij={() => { setDoUsuniecia(null); }}>
          <p className="mb-5">Zlecenie „{doUsuniecia.nazwa}” zniknie z listy. Jeśli zlecenia są wspólne, zniknie też drugiej osobie. Tego nie można cofnąć.</p>
          <div className="flex gap-2">
            <button type="button" className="przycisk border-blad bg-blad text-tlo enabled:hover:bg-blad" onClick={() => { const { id } = doUsuniecia; setDoUsuniecia(null); wykonaj(async () => { await usunZlecenie(id); return undefined; }); }}>Usuń zlecenie</button>
            <button type="button" className="przycisk" onClick={() => { setDoUsuniecia(null); }}>Zostaw</button>
          </div>
        </Okno>
      ) : null}
    </div>
  );
}
