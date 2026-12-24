import { useLiveQuery } from 'dexie-react-hooks';
import { useRef, useState } from 'react';
import { podsumujWiersze } from '../core/lista/zlecenie';
import { dodajZlecenie, duplikujZlecenie, kopiaZapasowa, usunZlecenie, wczytajKopie, wszystkieZlecenia } from '../db/zlecenia';
import { odmien } from './format';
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
    <div className="min-h-screen">
      <Naglowek>{opisSynchronizacji(sync)}</Naglowek>
      <main className="mx-auto max-w-5xl px-6 py-7">
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <h1 className="mr-auto text-3xl font-bold">Zlecenia</h1>
          <input type="search" aria-label="Szukaj zlecenia" placeholder="Szukaj" value={szukaj} onChange={(e) => { setSzukaj(e.target.value); }} className="pole max-w-56" />
          <button type="button" className="przycisk przycisk-glowny" onClick={() => { wykonaj(async () => { location.hash = `#/zlecenie/${await dodajZlecenie()}`; return undefined; }); }}>Nowe zlecenie</button>
        </div>
        {komunikat ? <p role="status" className={`mb-4 font-semibold ${komunikat.blad ? 'text-blad' : ''}`}>{komunikat.tekst}</p> : null}
        {widoczne && widoczne.length > 0 ? (
          <ul className="border-t-2 border-tusz">
            {widoczne.map((z) => {
              const { sztuki, bledne } = podsumujWiersze(z.tresc?.wiersze ?? []);
              return (
                <li key={z.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-linia py-3">
                  <div className="mr-auto min-w-0">
                    <a href={`#/zlecenie/${z.id}`} className="text-xl font-bold underline-offset-4 hover:underline">{z.nazwa || 'Bez nazwy'}</a>
                    <p className="text-[15px] text-szary">{z.tresc?.materialy.map((m) => m.nazwa).join(', ')}, {sztuki} {odmien(sztuki, 'sztuka', 'sztuki', 'sztuk')}. Zmienione {kiedy(z.zmieniono)}</p>
                    {z.tresc ? null : <p className="text-[15px] font-semibold text-blad">Zapis jest uszkodzony. Przywróć to zlecenie z kopii.</p>}
                    {bledne > 0 ? <p className="text-[15px] font-semibold text-blad">Pozycje do poprawy: {bledne}</p> : null}
                  </div>
                  <a href={`#/zlecenie/${z.id}`} className="przycisk" aria-label={`Otwórz: ${z.nazwa}`}>Otwórz</a>
                  <button type="button" className="przycisk" aria-label={`Duplikuj: ${z.nazwa}`} onClick={() => { wykonaj(async () => { await duplikujZlecenie(z); return undefined; }); }}>Duplikuj</button>
                  <button type="button" className="przycisk" aria-label={`Usuń: ${z.nazwa}`} onClick={() => { setDoUsuniecia(z); }}>Usuń</button>
                </li>
              );
            })}
          </ul>
        ) : widoczne ? <p className="border-t-2 border-tusz py-10 text-lg">{szukaj ? 'Żadne zlecenie nie ma takiej nazwy.' : 'Nie ma jeszcze żadnego zlecenia.'}</p> : null}

        <Wspolne sync={sync} />

        <section className="mt-6 rounded-md bg-odpad p-5">
          <h2 className="text-xl font-bold">Kopia zapasowa</h2>
          <p className="mt-1 mb-4 max-w-2xl">Przeglądarka może usunąć dane, więc co jakiś czas zapisz kopię na dysku. Wczytanie kopii dopisuje zlecenia i nigdy nie nadpisuje tych z listy.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="przycisk" disabled={!zlecenia?.length} onClick={() => { wykonaj(async () => { const { tekst, uszkodzone } = await kopiaZapasowa(); pobierz(`Formatka kopia ${new Date().toLocaleDateString('sv')}.json`, tekst, 'application/json'); return uszkodzone > 0 ? `Kopia nie zawiera uszkodzonych zleceń: ${uszkodzone}.` : undefined; }); }}>Zapisz kopię</button>
            <button type="button" className="przycisk" onClick={() => plik.current?.click()}>Wczytaj kopię</button>
            <input ref={plik} type="file" accept=".json,application/json" hidden data-testid="plik-kopii" onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) wykonaj(async () => { const n = await wczytajKopie(await f.text()); return n === 0 ? 'Wszystkie zlecenia z kopii są już na liście.' : `Dopisano ${n} ${odmien(n, 'zlecenie', 'zlecenia', 'zleceń')}.`; });
            }} />
          </div>
        </section>
        <p className="mt-4 text-sm text-szary">Wersja aplikacji: {kiedy(__WERSJA__)}</p>
      </main>
      {doUsuniecia ? (
        <Okno tytul="Usunąć zlecenie?" onZamknij={() => { setDoUsuniecia(null); }}>
          <p className="mb-5 text-lg">Zlecenie „{doUsuniecia.nazwa}” zniknie z listy. Jeśli zlecenia są wspólne, zniknie też drugiej osobie. Tego nie można cofnąć.</p>
          <div className="flex gap-2">
            <button type="button" className="przycisk border-blad bg-blad text-white" onClick={() => { const { id } = doUsuniecia; setDoUsuniecia(null); wykonaj(async () => { await usunZlecenie(id); return undefined; }); }}>Usuń zlecenie</button>
            <button type="button" className="przycisk" onClick={() => { setDoUsuniecia(null); }}>Zostaw</button>
          </div>
        </Okno>
      ) : null}
    </div>
  );
}
