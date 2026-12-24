import { useMemo, useState } from 'react';
import { dobierzPlyte, importuj, type Mapowanie, opisZMeblem, type PoleImportu, rozwarstwij, warstwy, zgadnijMapowanie } from '../core/import/tabela';
import { opisPlyty } from '../core/eksport/ergosfera';
import { czytajLiczbe } from '../core/lista/wiersz';
import { nazwaTymczasowa } from '../core/model/nazwaPlyty';
import { type Material, MaterialSchemat, PLYTA_DOMYSLNA } from '../core/model/schemat';
import { akcje, pustyMaterial } from '../store/zlecenie';
import { odmien } from './format';
import { Okno } from './Okno';

export interface Import {
  nazwa: string;
  /** Dopisywana przed opisem każdej formatki. */
  mebel: string;
  tabela: string[][]; blad: string | null;
}

const NAZWY: Record<PoleImportu, string> = {
  opis: 'Opis', dlugosc: 'Długość', szerokosc: 'Szerokość', sztuki: 'Sztuk', grubosc: 'Grubość', dluga1: 'Okleina długa 1', dluga2: 'Okleina długa 2',
  krotka1: 'Okleina krótka 1', krotka2: 'Okleina krótka 2', uwagi: 'Uwagi',
};

const POMIN = 'pomin';
const NOWA = 'nowa:';

interface Props { zrodlo: Import; materialy: Material[]; aktywnyId: string; onZamknij: () => void }

export function OknoImportu({ zrodlo: { nazwa, mebel: zPliku, tabela, blad }, materialy, aktywnyId, onZamknij }: Props) {
  const [mebel, setMebel] = useState(zPliku);
  const [reczne, setReczne] = useState<Partial<Mapowanie>>({});
  /** Płyty wybrane ręcznie, według numeru wiersza w podglądzie. */
  const [wybrane, setWybrane] = useState<Record<number, string>>({});
  const zgadniete = useMemo(() => zgadnijMapowanie(tabela), [tabela]);
  const mapowanie = { ...zgadniete.mapowanie, ...reczne };
  const wynik = importuj(tabela, mapowanie, zgadniete.poczatek);
  const kolumny = Math.max(0, ...tabela.map((w) => w.length));
  const naglowek = zgadniete.poczatek > 0 ? tabela[zgadniete.poczatek - 1] : undefined;

  const pozycje = wynik.wiersze.map((w, i) => {
    const plyta = dobierzPlyte(w.grubosc, materialy, aktywnyId);
    const domyslna = plyta.rodzaj === 'plyta' ? plyta.materialId : plyta.rodzaj === 'nowa' ? `${NOWA}${plyta.grubosc}` : '';
    // Do wyboru są tylko płyty o grubości z pliku albo na warstwy do sklejenia. Gdy grubości nie da się odczytać, wszystkie.
    const g = w.grubosc === null ? Number.NaN : czytajLiczbe(w.grubosc);
    const czytelna = MaterialSchemat.shape.grubosc.safeParse(g).success;
    const pasujace = materialy.filter((m) => !czytelna || warstwy(g, m.grubosc) !== null);
    const wybor = wybrane[i] ?? domyslna;
    const nowa = plyta.rodzaj === 'nowa' ? plyta.grubosc : (materialy.find((m) => m.id === domyslna) ?? pasujace[0])?.grubosc;
    const grubosc = wybor.startsWith(NOWA) ? Number(wybor.slice(NOWA.length)) : materialy.find((m) => m.id === wybor)?.grubosc;
    const opisane = { ...w.dane, opis: opisZMeblem(mebel, w.dane.opis) };
    const dane = czytelna && grubosc !== undefined ? rozwarstwij(opisane, g, grubosc) : opisane;
    return { ...w, dane, wybor, nowa: czytelna && nowa !== undefined ? `${NOWA}${nowa}` : null, pasujace };
  });
  const doDodania = pozycje.filter((p) => p.wybor !== POMIN);
  const bezPlyty = pozycje.filter((p) => p.wybor === '').length;
  const wymiary = mapowanie.dlugosc !== null && mapowanie.szerokosc !== null;
  const gotowe = wymiary && doDodania.length > 0 && bezPlyty === 0;
  const nowe = [...new Set(doDodania.map((p) => p.wybor).filter((x) => x.startsWith(NOWA)))].map((x) => x.slice(NOWA.length));

  const dodaj = () => {
    const nowePlyty = new Map(nowe.map((g) => [`${NOWA}${g}`, { ...pustyMaterial(), nazwa: nazwaTymczasowa(Number(g), materialy), grubosc: Number(g) }]));
    akcje.importuj(doDodania.map((p) => ({ ...p.dane, materialId: nowePlyty.get(p.wybor)?.id ?? p.wybor })), [...nowePlyty.values()]);
    onZamknij();
  };

  if (blad !== null) return <Okno tytul={nazwa} onZamknij={onZamknij}><p role="alert" className="text-lg font-semibold text-blad">{blad}</p></Okno>;
  return (
    <Okno tytul={nazwa} onZamknij={onZamknij}>
      <label className="mb-4 block font-semibold">Nazwa mebla, dopisywana przed opisem
        <input className="pole mt-1 font-normal" value={mebel} onChange={(e) => { setMebel(e.target.value); }} />
      </label>
      <div className="max-h-[42vh] overflow-y-auto border border-linia">
        <table className="w-full text-[15px]">
          <thead>
            <tr className="text-left">
              {['Opis', 'Wymiary', 'Sztuk', 'Grubość', 'Płyta'].map((n) => <th key={n} className="sticky top-0 border-b-2 border-tusz bg-white px-2 py-1 font-semibold">{n}</th>)}
            </tr>
          </thead>
          <tbody>
            {pozycje.map(({ dane, grubosc, wybor, nowa, pasujace }, i) => (
              <tr key={i} className={`border-b border-linia ${wybor === POMIN ? 'line-through opacity-60' : ''}`}>
                <td className="px-2 py-1">{dane.opis}</td>
                <td className="px-2 py-1 font-semibold whitespace-nowrap">{dane.dlugosc} × {dane.szerokosc}</td>
                <td className="px-2 py-1">{dane.sztuki}</td>
                <td className="px-2 py-1">{grubosc}</td>
                <td className="px-2 py-1">
                  <select aria-label={`Płyta dla pozycji ${i + 1}`} aria-invalid={wybor === ''} className="pole h-9 min-w-52 text-[15px]" value={wybor} onChange={(e) => { setWybrane({ ...wybrane, [i]: e.target.value }); }}>
                    {wybor === '' ? <option value="">Wybierz płytę</option> : null}
                    {pasujace.map((m) => <option key={m.id} value={m.id}>{opisPlyty(m)}</option>)}
                    {nowa !== null ? <option value={nowa}>{`Nowa: ${nazwaTymczasowa(Number(nowa.slice(NOWA.length)), materialy)}`}</option> : null}
                    <option value={POMIN}>Pomiń</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {nowe.length > 0 ? <p className="mt-2 text-[15px]">{odmien(nowe.length, 'Nowa płyta dostanie', 'Nowe płyty dostaną', 'Nowe płyty dostaną')} format {PLYTA_DOMYSLNA.dlugosc} × {PLYTA_DOMYSLNA.szerokosc}. Kod, nazwę i format zmienisz po wczytaniu.</p> : null}
      {wynik.pominiete > 0 ? <p className="mt-2 text-[15px]">Pominięte wiersze bez wymiarów: {wynik.pominiete}.</p> : null}
      {wynik.ostrzezenia.map((o) => <p key={o} className="mt-1 text-[15px] font-semibold text-blad">{o}</p>)}
      <details className="mt-3" open={naglowek === undefined || !wymiary}>
        <summary className="cursor-pointer font-semibold">Kolumny w pliku</summary>
        <div className="mt-1 grid grid-cols-3 gap-3">
          {(Object.keys(NAZWY) as PoleImportu[]).map((pole) => (
            <label key={pole} className="text-[15px] font-semibold">{NAZWY[pole]}
              <select className="pole mt-0.5 text-base font-normal" value={mapowanie[pole] ?? ''} onChange={(e) => { setReczne({ ...reczne, [pole]: e.target.value === '' ? null : Number(e.target.value) }); setWybrane({}); }}>
                <option value="">brak</option>
                {Array.from({ length: kolumny }, (_, k) => <option key={k} value={k}>{`${k + 1}. ${naglowek?.[k] || tabela[zgadniete.poczatek]?.[k] || 'pusta'}`}</option>)}
              </select>
            </label>
          ))}
        </div>
      </details>
      <div className="mt-5 flex gap-2">
        <button type="button" className="przycisk przycisk-glowny" disabled={!gotowe} onClick={dodaj}>
          {gotowe ? `Dodaj ${doDodania.length} ${odmien(doDodania.length, 'pozycję', 'pozycje', 'pozycji')}` : 'Dodaj'}
        </button>
        {!wymiary ? <p className="self-center text-[15px] font-semibold text-blad">Wskaż kolumny z długością i szerokością.</p>
          : bezPlyty > 0 ? <p className="self-center text-[15px] font-semibold text-blad">Wybierz płytę dla każdej pozycji.</p> : null}
      </div>
    </Okno>
  );
}
