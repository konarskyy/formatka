import { useEffect, useMemo, useRef, useState } from 'react';
import { opisPlyty } from '../core/eksport/ergosfera';
import { czyPusty, type Wiersz } from '../core/lista/wiersz';
import { podsumujWiersze } from '../core/lista/zlecenie';
import { metryOkleiny } from '../core/okleina/metry';
import { otworzZlecenie, useZapis } from '../db/zlecenia';
import { akcje, pustyMaterial, useZlecenie } from '../store/zlecenie';
import { czytajPlik, type Import, importTekstu } from './czytajPlik';
import { odmien } from './format';
import { Kalkulatory } from './kalkulatory/Kalkulatory';
import { Ikona } from './Ikona';
import { Naglowek } from './Naglowek';
import { OknoArtykulow } from './OknoArtykulow';
import { OknoImportu } from './OknoImportu';
import { OknoUstawien } from './OknoUstawien';
import { OknoZamowienia } from './OknoZamowienia';
import { PanelRozkroju } from './PanelRozkroju';
import { TabelaFormatek } from './TabelaFormatek';
import { useRozkroj } from './useRozkroj';
import { opisSynchronizacji, useSynchronizacja } from './Wspolne';
import { OknoNowegoWzoru } from './WyborPlyty';
import { Wydruk } from './Wydruk';

export function EkranZlecenia({ id, kalkulatory }: { id: string; kalkulatory: boolean }) {
  useEffect(() => otworzZlecenie(id), [id]);
  const { stan, blad, otwarte } = useZapis();
  const sync = useSynchronizacja();
  if (stan === 'brak') return <><Naglowek /><p className="strona text-[15px]"><span className="block p-8">Tego zlecenia nie ma już na liście. <a href="#/" className="odnosnik">Wróć do zleceń</a></span></p></>;
  if (otwarte !== id) return <><Naglowek />{stan === 'blad' ? <div className="strona"><p role="alert" className="p-8 font-medium text-blad">{blad}</p></div> : null}</>;
  return <Zlecenie id={id} kalkulatory={kalkulatory} niezapisane={stan === 'blad'} zapis={stan === 'zapisane' ? opisSynchronizacji(sync) : stan === 'zapisuje' ? 'Zapisuję…' : `Nie zapisano! ${blad}`} />;
}

function Zlecenie({ id, kalkulatory, zapis, niezapisane }: { id: string; kalkulatory: boolean; zapis: string; niezapisane: boolean }) {
  const { zlecenie, materialId, zaznaczony, przeszlosc, przyszlosc } = useZlecenie();
  const { wynik, blad, liczy } = useRozkroj(zlecenie);
  const [doImportu, setDoImportu] = useState<Import[]>([]);
  const [ustawienia, setUstawienia] = useState<'edycja' | 'nowy' | null>(null);
  const [nowyWzor, setNowyWzor] = useState<Wiersz | null>(null);
  const [artykuly, setArtykuly] = useState(false);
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
  const adresKalkulatorow = `#/zlecenie/${id}/kalkulatory`;
  if (kalkulatory) return <><Naglowek kalkulatory={adresKalkulatorow} aktywne="kalkulatory" problem={niezapisane}>{zapis}</Naglowek><Kalkulatory cel={{ id, materialy: zlecenie.materialy }} nazwaZlecenia={zlecenie.nazwa} /></>;
  const u = zlecenie.ustawienia;
  const plyty = (
    <div role="group" aria-label="Płyty w zleceniu" className="flex w-full gap-0.5 overflow-x-auto lg:min-h-0 lg:flex-col lg:overflow-y-auto">
      <p aria-hidden="true" className="hidden px-2 pb-1 text-[12px] text-szary lg:block">Płyty w zleceniu</p>
      {zlecenie.materialy.map((m) => {
        const ile = wynik.find((r) => r.materialId === m.id)?.liczbaPlyt;
        return (
          <button key={m.id} type="button" aria-label={opisPlyty(m)} title={opisPlyty(m)} aria-current={m.id === materialId ? 'true' : undefined} className="nawigacja flex-none" onClick={() => { akcje.wybierzMaterial(m.id); }}>
            <Ikona nazwa="plyta" />
            <span className="min-w-0 flex-1"><span className="block truncate font-medium">{m.nazwa}</span><span className="block text-[12px] whitespace-nowrap text-szary">{String(m.grubosc).replace('.', ',')} mm{ile ? `, ${ile} ${odmien(ile, 'płyta', 'płyty', 'płyt')}` : ''}</span></span>
          </button>
        );
      })}
      <button type="button" className="nawigacja flex-none" onClick={() => { setUstawienia('nowy'); }}><Ikona nazwa="plus" />Dodaj płytę</button>
    </div>
  );
  return (
    <>
    <div className="strona flex min-h-screen flex-col lg:h-screen print:hidden">
      <Naglowek kalkulatory={adresKalkulatorow} problem={niezapisane} plyty={plyty}>{zapis}</Naglowek>
      <div className="flex flex-none flex-wrap items-center gap-x-3 gap-y-2 border-b border-linia px-5 py-2.5">
        <h1 className="sr-only">{zlecenie.nazwa}</h1>
        <input aria-label="Nazwa zlecenia" value={zlecenie.nazwa} onChange={(e) => { akcje.nazwij(e.target.value); }} onBlur={akcje.zakonczPole} className="-ml-1.5 field-sizing-content min-w-24 max-w-80 rounded border border-transparent px-1.5 text-[18px] font-semibold tracking-[-0.01em] text-ellipsis hover:border-linia" />
        <div className="flex flex-wrap items-center gap-x-3 text-[13.5px] text-szary">
          {zlecenie.materialy.length > 1 ? (
            <select aria-label="Płyta" value={materialId} onChange={(e) => { akcje.wybierzMaterial(e.target.value); }} className="h-8 max-w-52 text-ellipsis rounded-md border border-linia bg-tlo px-2 font-medium text-tusz">
              {zlecenie.materialy.map((m) => <option key={m.id} value={m.id}>{opisPlyty(m)}</option>)}
            </select>
          ) : <span className="font-medium text-tusz">{opisPlyty(material)}</span>}
          <span>{material.plyta.dlugosc} × {material.plyta.szerokosc}</span><span>rzaz {u.rzaz}</span><span>obrzynanie {u.obrzynanie}</span>
          <span>{u.odejmujOkleine ? 'rysunek w wymiarach cięcia' : 'wymiary gotowe'}</span>
          <button type="button" className="przycisk-cichy" onClick={() => { setUstawienia('edycja'); }}><Ikona nazwa="ustawienia" />Zmień</button>
        </div>
        <div className="ml-auto flex gap-2">
          <button type="button" className="przycisk-cichy" disabled={przeszlosc.length === 0} onClick={akcje.cofnij} aria-label="Cofnij" title="Cofnij (⌘Z)"><Ikona nazwa="cofnij" /></button>
          <button type="button" className="przycisk-cichy" disabled={przyszlosc.length === 0} onClick={akcje.ponow} aria-label="Ponów" title="Ponów (⇧⌘Z)"><Ikona nazwa="ponow" /></button>
          <button type="button" className="przycisk" disabled={liczy || wynik.length === 0} onClick={() => { window.print(); }}><Ikona nazwa="drukuj" />Drukuj</button>
          <button type="button" className="przycisk przycisk-glowny" onClick={() => { setZamowienie(true); }}>Zamów w Ergosferze</button>
        </div>
      </div>
      <main className="grid min-h-0 flex-1 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section aria-label="Lista formatek" className="flex min-h-0 min-w-0 flex-col border-r border-linia">
          <div className="min-h-0 flex-1 overflow-auto pr-3 pl-2">
            <TabelaFormatek wiersze={wiersze} zaznaczony={zaznaczony} uslojenie={material.uslojenie} grubosc={material.grubosc} materialy={zlecenie.materialy} onNowaPlyta={setNowyWzor} niezmieszczone={new Map(rozkroj?.niezmieszczone.map((n) => [n.formatkaId, `Nie mieści się: ${n.sztuki} szt. ${n.powod}`]))} onWklejTabele={(tekst) => { setDoImportu([importTekstu('Wklejona lista', tekst)]); }} />
          </div>
          <div className="flex flex-none flex-wrap items-center gap-1 border-t border-linia px-3 py-2">
            <button type="button" className="przycisk-cichy text-tusz" onClick={() => { const id = akcje.dodaj(); requestAnimationFrame(() => { document.querySelector<HTMLInputElement>(`[data-wiersz="${id}"][data-pole="opis"]`)?.focus(); }); }}><Ikona nazwa="plus" />Dodaj formatkę</button>
            <button type="button" className="przycisk-cichy" onClick={() => plik.current?.click()}><Ikona nazwa="plik" />Wczytaj z plików</button>
            <input ref={plik} type="file" multiple accept=".xlsx,.csv,.txt" hidden data-testid="plik-listy" onChange={(e) => { const pliki = [...(e.target.files ?? [])]; e.target.value = ''; void Promise.all(pliki.map(czytajPlik)).then(setDoImportu); }} />
            <button type="button" className="przycisk-cichy" onClick={() => { setArtykuly(true); }}><Ikona nazwa="okucia" />Artykuły do zamówienia</button>
            <span className="ml-auto pr-2 text-[13px] text-szary"><strong>{sztuk} {odmien(sztuk, 'sztuka', 'sztuki', 'sztuk')}</strong> w {pozycje} {odmien(pozycje, 'pozycji', 'pozycjach', 'pozycjach')}</span>
          </div>
        </section>
        <PanelRozkroju key={materialId} rozkroj={rozkroj} okleina={metryOkleiny(formatki)} numery={numery} zaznaczony={zaznaczony} bledneWiersze={bledne} liczy={liczy} blad={blad} />
      </main>
      {doImportu.length > 0 ? <OknoImportu zrodla={doImportu} materialy={zlecenie.materialy} aktywnyId={materialId} onZamknij={() => { setDoImportu([]); }} /> : null}
      {ustawienia ? (
        <OknoUstawien material={ustawienia === 'nowy' ? pustyMaterial() : material} nowy={ustawienia === 'nowy'} ustawienia={u} resztki={ustawienia === 'nowy' ? [] : zlecenie.resztki.filter((r) => r.materialId === materialId)} onZamknij={() => { setUstawienia(null); }} />
      ) : null}
      {nowyWzor ? <OknoNowegoWzoru wiersz={nowyWzor} materialy={zlecenie.materialy} ustawienia={u} onZamknij={() => { setNowyWzor(null); }} /> : null}
      {artykuly ? <OknoArtykulow zlecenie={zlecenie} onZamknij={() => { setArtykuly(false); }} /> : null}
      {zamowienie ? <OknoZamowienia zlecenie={zlecenie} rozkroje={wynik} gotowe={!liczy && blad === null} onZamknij={() => { setZamowienie(false); }} /> : null}
    </div>
    <Wydruk zlecenie={zlecenie} rozkroje={liczy ? [] : wynik} />
    </>
  );
}
