import { useEffect, useMemo, useRef, useState } from 'react';
import { czyPusty, naFormatke } from '../core/lista/wiersz';
import { metryOkleiny } from '../core/okleina/metry';
import { akcje, pustyMaterial, useZlecenie } from '../store/zlecenie';
import { odmien } from './format';
import { OknoImportu } from './OknoImportu';
import { OknoUstawien } from './OknoUstawien';
import { PanelRozkroju } from './PanelRozkroju';
import { TabelaFormatek } from './TabelaFormatek';
import { useRozkroj } from './useRozkroj';

/** CSV z Excela bywa zapisany w Windows-1250. */
async function czytajPlik(plik: File): Promise<string> {
  const bajty = await plik.arrayBuffer();
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bajty);
  } catch {
    return new TextDecoder('windows-1250').decode(bajty);
  }
}

export function App() {
  const { zlecenie, materialId, zaznaczony, przeszlosc, przyszlosc } = useZlecenie();
  const { wynik, blad, liczy } = useRozkroj(zlecenie);
  const [importTekst, setImportTekst] = useState<string | null>(null);
  const [ustawienia, setUstawienia] = useState<'edycja' | 'nowy' | null>(null);
  const plik = useRef<HTMLInputElement>(null);

  const material = zlecenie.materialy.find((m) => m.id === materialId);
  const wiersze = useMemo(() => zlecenie.wiersze.filter((w) => w.materialId === materialId), [zlecenie.wiersze, materialId]);
  const wypelnione = wiersze.filter((w) => !czyPusty(w));
  const formatki = wypelnione.map((w) => naFormatke(w).formatka).filter((f) => f !== null);
  const sztuk = formatki.reduce((s, f) => s + f.sztuki, 0);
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
    <div className="flex min-h-screen flex-col lg:h-screen">
      <header className="flex h-13 flex-none items-center gap-7 bg-miarka px-6">
        <span className="text-[22px] font-bold">Formatka</span>
        <span className="ml-auto text-[15px] font-semibold">Wersja próbna: zlecenie zniknie po zamknięciu strony</span>
      </header>
      <div className="flex flex-none flex-wrap items-center gap-x-5 gap-y-2 border-b border-linia px-6 py-2.5">
        <h1 className="sr-only">{zlecenie.nazwa}</h1>
        <input aria-label="Nazwa zlecenia" value={zlecenie.nazwa} onChange={(e) => { akcje.nazwij(e.target.value); }} onBlur={akcje.zakonczPole} className="w-60 rounded border border-transparent text-[26px] font-bold text-ellipsis hover:border-linia" />
        <div className="flex flex-wrap items-center gap-x-3.5 text-[15px]">
          {zlecenie.materialy.length > 1 ? (
            <select aria-label="Płyta" value={materialId} onChange={(e) => { akcje.wybierzMaterial(e.target.value); }} className="h-9 rounded border-[1.5px] border-tusz px-2 font-semibold">
              {zlecenie.materialy.map((m) => <option key={m.id} value={m.id}>{m.nazwa}</option>)}
            </select>
          ) : <strong>{material.nazwa}</strong>}
          <span>{material.plyta.dlugosc} × {material.plyta.szerokosc}</span><span>rzaz {u.rzaz}</span><span>obrzynanie {u.obrzynanie}</span>
          <span>{u.odejmujOkleine ? 'rysunek w wymiarach cięcia' : 'wymiary gotowe, po oklejeniu'}</span>
          <button type="button" className="py-1.5 font-semibold text-okleina underline" onClick={() => { setUstawienia('edycja'); }}>Zmień</button>
          <button type="button" className="py-1.5 font-semibold text-okleina underline" onClick={() => { setUstawienia('nowy'); }}>Dodaj płytę</button>
        </div>
        <div className="ml-auto flex gap-2">
          <button type="button" className="przycisk" disabled={przeszlosc.length === 0} onClick={akcje.cofnij} title="⌘Z">Cofnij</button>
          <button type="button" className="przycisk" disabled={przyszlosc.length === 0} onClick={akcje.ponow} title="⇧⌘Z">Ponów</button>
        </div>
      </div>
      <main className="grid min-h-0 flex-1 lg:grid-cols-[minmax(0,1.32fr)_minmax(0,1fr)]">
        <section aria-label="Lista formatek" className="flex min-h-0 min-w-0 flex-col border-r border-linia">
          <div className="min-h-0 flex-1 overflow-auto pr-3 pl-2">
            <TabelaFormatek wiersze={wiersze} zaznaczony={zaznaczony} uslojenie={material.uslojenie} niezmieszczone={new Map(rozkroj?.niezmieszczone.map((n) => [n.formatkaId, `Nie mieści się: ${n.sztuki} szt. ${n.powod}`]))} onWklejTabele={setImportTekst} />
          </div>
          <div className="flex flex-none flex-wrap items-center gap-2 border-t border-linia px-6 py-2.5">
            <button type="button" className="przycisk" onClick={() => { const id = akcje.dodaj(); requestAnimationFrame(() => { document.querySelector<HTMLInputElement>(`[data-wiersz="${id}"][data-pole="opis"]`)?.focus(); }); }}>Dodaj formatkę</button>
            <button type="button" className="przycisk" onClick={() => { setImportTekst(''); }}>Wklej z Excela</button>
            <button type="button" className="przycisk" onClick={() => plik.current?.click()}>Wczytaj CSV</button>
            <input ref={plik} type="file" accept=".csv,.txt,text/csv" hidden data-testid="plik-csv" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void czytajPlik(f).then(setImportTekst); }} />
            <span className="ml-auto text-[15px]"><strong>{sztuk} {odmien(sztuk, 'sztuka', 'sztuki', 'sztuk')}</strong> w {wypelnione.length} {odmien(wypelnione.length, 'pozycji', 'pozycjach', 'pozycjach')}</span>
          </div>
        </section>
        <PanelRozkroju key={materialId} rozkroj={rozkroj} okleina={metryOkleiny(formatki)} numery={numery} zaznaczony={zaznaczony} bledneWiersze={wypelnione.length - formatki.length} liczy={liczy} blad={blad} />
      </main>
      {importTekst !== null ? <OknoImportu tekst={importTekst} onZamknij={() => { setImportTekst(null); }} /> : null}
      {ustawienia ? (
        <OknoUstawien material={ustawienia === 'nowy' ? pustyMaterial() : material} nowy={ustawienia === 'nowy'} ustawienia={u} resztki={ustawienia === 'nowy' ? [] : zlecenie.resztki.filter((r) => r.materialId === materialId)} onZamknij={() => { setUstawienia(null); }} />
      ) : null}
    </div>
  );
}
