import { useMemo, useState } from 'react';
import { importuj, type Mapowanie, podzielTabele, type PoleImportu, zgadnijMapowanie } from '../core/import/tabela';
import { akcje } from '../store/zlecenie';
import { odmien } from './format';
import { Okno } from './Okno';

const NAZWY: Record<PoleImportu, string> = {
  opis: 'Opis', dlugosc: 'Długość', szerokosc: 'Szerokość', sztuki: 'Sztuk', dluga1: 'Okleina długa 1', dluga2: 'Okleina długa 2',
  krotka1: 'Okleina krótka 1', krotka2: 'Okleina krótka 2', uwagi: 'Uwagi',
};

export function OknoImportu({ tekst: poczatkowy, onZamknij }: { tekst: string; onZamknij: () => void }) {
  const [tekst, setTekst] = useState(poczatkowy);
  const [reczne, setReczne] = useState<Partial<Mapowanie>>({});
  const tabela = useMemo(() => podzielTabele(tekst), [tekst]);
  const zgadniete = useMemo(() => zgadnijMapowanie(tabela), [tabela]);
  const mapowanie = { ...zgadniete.mapowanie, ...reczne };
  const wynik = importuj(tabela, mapowanie, zgadniete.poczatek);
  const kolumny = Math.max(0, ...tabela.map((w) => w.length));
  const naglowek = zgadniete.poczatek > 0 ? tabela[zgadniete.poczatek - 1] : undefined;
  const gotowe = mapowanie.dlugosc !== null && mapowanie.szerokosc !== null && wynik.wiersze.length > 0;

  return (
    <Okno tytul="Wklej z Excela lub CSV" onZamknij={onZamknij}>
      <label className="block font-semibold">Zaznacz komórki w Excelu, skopiuj je i wklej tutaj
        <textarea value={tekst} onChange={(e) => { setTekst(e.target.value); setReczne({}); }} rows={4} className="mt-1 w-full rounded border-[1.5px] border-tusz p-2 font-mono text-sm font-normal whitespace-pre" />
      </label>
      {tabela.length > 0 ? (
        <>
          <h3 className="mt-4 text-lg font-bold">Kolumny</h3>
          <div className="mt-1 grid grid-cols-3 gap-3">
            {(Object.keys(NAZWY) as PoleImportu[]).map((pole) => (
              <label key={pole} className="text-[15px] font-semibold">{NAZWY[pole]}
                <select className="pole mt-0.5 text-base font-normal" value={mapowanie[pole] ?? ''} onChange={(e) => { setReczne({ ...reczne, [pole]: e.target.value === '' ? null : Number(e.target.value) }); }}>
                  <option value="">brak</option>
                  {Array.from({ length: kolumny }, (_, k) => <option key={k} value={k}>{`${k + 1}. ${naglowek?.[k] || tabela[zgadniete.poczatek]?.[k] || 'pusta'}`}</option>)}
                </select>
              </label>
            ))}
          </div>
          <h3 className="mt-4 text-lg font-bold">Podgląd</h3>
          <div className="mt-1 max-h-36 overflow-y-auto border border-linia">
            <table className="w-full text-[15px]">
              <tbody>
                {wynik.wiersze.map((w, i) => (
                  <tr key={i} className="border-b border-linia">
                    <td className="px-2 py-1">{w.opis}</td>
                    <td className="px-2 py-1 text-right font-semibold whitespace-nowrap">{w.dlugosc} × {w.szerokosc}</td>
                    <td className="px-2 py-1 text-right whitespace-nowrap">{w.sztuki} szt.</td>
                    <td className="px-2 py-1">{w.uwagi}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {wynik.pominiete > 0 ? <p className="mt-2 text-[15px]">Pominięte wiersze bez wymiarów: {wynik.pominiete}.</p> : null}
          {wynik.ostrzezenia.map((o) => <p key={o} className="mt-1 text-[15px] font-semibold text-blad">{o}</p>)}
        </>
      ) : null}
      <div className="mt-5 flex gap-2">
        <button type="button" className="przycisk przycisk-glowny" disabled={!gotowe} onClick={() => { akcje.importuj(wynik.wiersze); onZamknij(); }}>
          {gotowe ? `Dodaj ${wynik.wiersze.length} ${odmien(wynik.wiersze.length, 'pozycję', 'pozycje', 'pozycji')}` : 'Dodaj'}
        </button>
        {tabela.length > 0 && !gotowe ? <p className="self-center text-[15px] font-semibold text-blad">Wskaż kolumny z długością i szerokością.</p> : null}
      </div>
    </Okno>
  );
}
