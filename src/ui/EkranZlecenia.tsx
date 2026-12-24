import { useEffect, useMemo, useRef, useState } from 'react';
import { nazwaMebla, podzielTabele } from '../core/import/tabela';
import { BladPliku, czytajListeRozkrojow } from '../core/import/xlsx';
import { opisPlyty } from '../core/eksport/ergosfera';
import { czyPusty } from '../core/lista/wiersz';
import { podsumujWiersze } from '../core/lista/zlecenie';
import { metryOkleiny } from '../core/okleina/metry';
import { otworzZlecenie, useZapis } from '../db/zlecenia';
import { akcje, pustyMaterial, useZlecenie } from '../store/zlecenie';
import { odmien } from './format';
import { Naglowek } from './Naglowek';
import { type Import, OknoImportu } from './OknoImportu';
import { OknoUstawien } from './OknoUstawien';
import { OknoZamowienia } from './OknoZamowienia';
import { PanelRozkroju } from './PanelRozkroju';
import { TabelaFormatek } from './TabelaFormatek';
import { useRozkroj } from './useRozkroj';
import { opisSynchronizacji, useSynchronizacja } from './Wspolne';
import { Wydruk } from './Wydruk';

/** CSV z Excela bywa zapisany w Windows-1250. */
function czytajTekst(bajty: ArrayBuffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bajty);
  } catch {
    return new TextDecoder('windows-1250').decode(bajty);
  }
}

async function czytajPlik(plik: File): Promise<Import> {
  try {
    const bajty = await plik.arrayBuffer();
    const csv = /\.(csv|txt)$/i.test(plik.name);
    const tabela = csv ? podzielTabele(czytajTekst(bajty)) : czytajListeRozkrojow(new Uint8Array(bajty));
    // CSV zapisuje też ta aplikacja i wtedy opisy mają już nazwę mebla.
    return { nazwa: plik.name, mebel: csv ? '' : nazwaMebla(plik.name), tabela, blad: tabela.length === 0 ? 'Lista w pliku jest pusta.' : null };
  } catch (e) {
    if (!(e instanceof BladPliku)) console.error(e);
    return { nazwa: plik.name, mebel: '', tabela: [], blad: e instanceof BladPliku ? e.message : 'Nie udało się odczytać pliku.' };
  }
}

const STRZALKA = { cofnij: 'M7 4L3 8l4 4M3 8h7.500a4 4 0 010 8H8', ponow: 'M11 4l4 4-4 4M15 8H7.500a4 4 0 000 8H10' };

function Ikona({ d }: { d: string }) {
  return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.8"><path d={d} /></svg>;
}

export function EkranZlecenia({ id }: { id: string }) {
  useEffect(() => otworzZlecenie(id), [id]);
  const { stan, blad, otwarte } = useZapis();
  const sync = useSynchronizacja();
  if (stan === 'brak') return <><Naglowek /><p className="p-8 text-xl">Tego zlecenia nie ma już na liście. <a href="#/" className="font-semibold text-okleina underline">Wróć do zleceń</a></p></>;
  if (otwarte !== id) return <><Naglowek />{stan === 'blad' ? <p role="alert" className="p-8 text-xl font-semibold text-blad">{blad}</p> : null}</>;
  return <Zlecenie zapis={stan === 'zapisane' ? opisSynchronizacji(sync) : stan === 'zapisuje' ? 'Zapisuję…' : `Nie zapisano! ${blad}`} />;
}

function Zlecenie({ zapis }: { zapis: string }) {
  const { zlecenie, materialId, zaznaczony, przeszlosc, przyszlosc } = useZlecenie();
  const { wynik, blad, liczy } = useRozkroj(zlecenie);
  const [doImportu, setDoImportu] = useState<Import[]>([]);
  const [ustawienia, setUstawienia] = useState<'edycja' | 'nowy' | null>(null);
  const [zamowienie, setZamowienie] = useState(false);
  const plik = useRef<HTMLInputElement>(null);

  const material = zlecenie.materialy.find((m) => m.id === materialId);
  const wiersze = useMemo(() => zlecenie.wiersze.filter((w) => w.materialId === materialId), [zlecenie.wiersze, materialId]);
  const { formatki, pozycje, bledne, sztuki: sztuk } = podsumujWiersze(wiersze);
  const rozkroj = wynik.find((r) => r.materialId === materialId);
  const numery = new Map(wiersze.flatMap((w, i) => (czyPusty(w) ? [] : [[w.id, i + 1] as const])));

  useEffect(() => {
    const klawisz = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'z' || document.querySelector('dialog[open]')) return;
      e.preventDefault();
      if (e.shiftKey) akcje.ponow(); else akcje.cofnij();
    };
    window.addEventListener('keydown', klawisz);
    return () => { window.removeEventListener('keydown', klawisz); };
  }, []);

  if (!material) return null;
  const u = zlecenie.ustawienia;
  return (
    <>
    <div className="flex min-h-screen flex-col lg:h-screen print:hidden">
      <Naglowek>{zapis}</Naglowek>
      <div className="flex flex-none flex-wrap items-center gap-x-5 gap-y-2 border-b border-linia px-6 py-2.5">
        <h1 className="sr-only">{zlecenie.nazwa}</h1>
        <input aria-label="Nazwa zlecenia" value={zlecenie.nazwa} onChange={(e) => { akcje.nazwij(e.target.value); }} onBlur={akcje.zakonczPole} className="w-60 rounded border border-transparent text-[26px] font-bold text-ellipsis hover:border-linia" />
        <div className="flex flex-wrap items-center gap-x-3.5 text-[15px]">
          {zlecenie.materialy.length > 1 ? (
            <select aria-label="Płyta" value={materialId} onChange={(e) => { akcje.wybierzMaterial(e.target.value); }} className="h-9 max-w-56 rounded border-[1.5px] border-tusz px-2 font-semibold">
              {zlecenie.materialy.map((m) => <option key={m.id} value={m.id}>{opisPlyty(m)}</option>)}
            </select>
          ) : <strong>{opisPlyty(material)}</strong>}
          <span>{material.plyta.dlugosc} × {material.plyta.szerokosc}</span><span>rzaz {u.rzaz}</span><span>obrzynanie {u.obrzynanie}</span>
          <span>{u.odejmujOkleine ? 'rysunek w wymiarach cięcia' : 'wymiary gotowe'}</span>
          <button type="button" className="py-1.5 font-semibold text-okleina underline" onClick={() => { setUstawienia('edycja'); }}>Zmień</button>
          <button type="button" className="py-1.5 font-semibold text-okleina underline" onClick={() => { setUstawienia('nowy'); }}>Dodaj płytę</button>
        </div>
        <div className="ml-auto flex gap-2">
          <button type="button" className="przycisk px-2.5" disabled={przeszlosc.length === 0} onClick={akcje.cofnij} aria-label="Cofnij" title="Cofnij (⌘Z)"><Ikona d={STRZALKA.cofnij} /></button>
          <button type="button" className="przycisk px-2.5" disabled={przyszlosc.length === 0} onClick={akcje.ponow} aria-label="Ponów" title="Ponów (⇧⌘Z)"><Ikona d={STRZALKA.ponow} /></button>
          <button type="button" className="przycisk" disabled={liczy || wynik.length === 0} onClick={() => { window.print(); }}>Drukuj</button>
          <button type="button" className="przycisk przycisk-glowny" onClick={() => { setZamowienie(true); }}>Zamów w Ergosferze</button>
        </div>
      </div>
      <main className="grid min-h-0 flex-1 lg:grid-cols-[minmax(0,1.32fr)_minmax(0,1fr)]">
        <section aria-label="Lista formatek" className="flex min-h-0 min-w-0 flex-col border-r border-linia">
          <div className="min-h-0 flex-1 overflow-auto pr-3 pl-2">
            <TabelaFormatek wiersze={wiersze} zaznaczony={zaznaczony} uslojenie={material.uslojenie} grubosc={material.grubosc} niezmieszczone={new Map(rozkroj?.niezmieszczone.map((n) => [n.formatkaId, `Nie mieści się: ${n.sztuki} szt. ${n.powod}`]))} onWklejTabele={(tekst) => { setDoImportu([{ nazwa: 'Wklejona lista', mebel: '', tabela: podzielTabele(tekst), blad: null }]); }} />
          </div>
          <div className="flex flex-none flex-wrap items-center gap-2 border-t border-linia px-6 py-2.5">
            <button type="button" className="przycisk" onClick={() => { const id = akcje.dodaj(); requestAnimationFrame(() => { document.querySelector<HTMLInputElement>(`[data-wiersz="${id}"][data-pole="opis"]`)?.focus(); }); }}>Dodaj formatkę</button>
            <button type="button" className="przycisk" onClick={() => plik.current?.click()}>Wczytaj z plików</button>
            <input ref={plik} type="file" multiple accept=".xlsx,.csv,.txt" hidden data-testid="plik-listy" onChange={(e) => { const pliki = [...(e.target.files ?? [])]; e.target.value = ''; void Promise.all(pliki.map(czytajPlik)).then(setDoImportu); }} />
            <span className="ml-auto text-[15px]"><strong>{sztuk} {odmien(sztuk, 'sztuka', 'sztuki', 'sztuk')}</strong> w {pozycje} {odmien(pozycje, 'pozycji', 'pozycjach', 'pozycjach')}</span>
          </div>
        </section>
        <PanelRozkroju key={materialId} rozkroj={rozkroj} okleina={metryOkleiny(formatki)} numery={numery} zaznaczony={zaznaczony} bledneWiersze={bledne} liczy={liczy} blad={blad} />
      </main>
      {doImportu.length > 0 ? <OknoImportu zrodla={doImportu} materialy={zlecenie.materialy} aktywnyId={materialId} onZamknij={() => { setDoImportu([]); }} /> : null}
      {ustawienia ? (
        <OknoUstawien material={ustawienia === 'nowy' ? pustyMaterial() : material} nowy={ustawienia === 'nowy'} ustawienia={u} resztki={ustawienia === 'nowy' ? [] : zlecenie.resztki.filter((r) => r.materialId === materialId)} onZamknij={() => { setUstawienia(null); }} />
      ) : null}
      {zamowienie ? <OknoZamowienia zlecenie={zlecenie} rozkroje={wynik} gotowe={!liczy && blad === null} onZamknij={() => { setZamowienie(false); }} /> : null}
    </div>
    <Wydruk zlecenie={zlecenie} rozkroje={liczy ? [] : wynik} />
    </>
  );
}
