import { useState } from 'react';
import { dobierzPlyte, importuj, type Mapowanie, opisZMeblem, type PoleImportu, rozwarstwij, warstwy, zgadnijMapowanie } from '../core/import/tabela';
import { opisPlyty } from '../core/eksport/ergosfera';
import { czytajLiczbe } from '../core/lista/wiersz';
import { nazwaTymczasowa } from '../core/model/nazwaPlyty';
import { type Material, MaterialSchemat, PLYTA_DOMYSLNA } from '../core/model/schemat';
import { akcje, pustyMaterial } from '../store/zlecenie';
import type { Import } from './czytajPlik';
import { odmien } from './format';
import { Okno } from './Okno';

const NAZWY: Record<PoleImportu, string> = {
  opis: 'Opis', dlugosc: 'Długość', szerokosc: 'Szerokość', sztuki: 'Sztuk', grubosc: 'Grubość', dluga1: 'Okleina długa 1', dluga2: 'Okleina długa 2',
  krotka1: 'Okleina krótka 1', krotka2: 'Okleina krótka 2', uwagi: 'Cechy elementu',
};

const POMIN = 'pomin';
const NOWA = 'nowa:';

interface Props { zrodla: Import[]; materialy: Material[]; aktywnyId: string; onZamknij: () => void }

/** To, co użytkownik zmienił w podglądzie jednego pliku. */
interface Zmiany {
  mebel: string;
  mapowanie: Partial<Mapowanie>;
  /** Płyty wybrane ręcznie, według numeru wiersza. */
  plyty: Record<number, string>;
}

function przygotuj({ tabela }: Import, zmiany: Zmiany, materialy: Material[], aktywnyId: string) {
  const zgadniete = zgadnijMapowanie(tabela);
  const mapowanie = { ...zgadniete.mapowanie, ...zmiany.mapowanie };
  const wynik = importuj(tabela, mapowanie, zgadniete.poczatek);
  const pozycje = wynik.wiersze.map((w, i) => {
    const plyta = dobierzPlyte(w.grubosc, materialy, aktywnyId);
    const domyslna = plyta.rodzaj === 'plyta' ? plyta.materialId : plyta.rodzaj === 'nowa' ? `${NOWA}${plyta.grubosc}` : '';
    // Do wyboru są tylko płyty o grubości z pliku albo na warstwy do sklejenia. Gdy grubości nie da się odczytać, wszystkie.
    const g = w.grubosc === null ? Number.NaN : czytajLiczbe(w.grubosc);
    const czytelna = MaterialSchemat.shape.grubosc.safeParse(g).success;
    const pasujace = materialy.filter((m) => !czytelna || warstwy(g, m.grubosc) !== null);
    const wybor = zmiany.plyty[i] ?? domyslna;
    const nowa = plyta.rodzaj === 'nowa' ? plyta.grubosc : (materialy.find((m) => m.id === domyslna) ?? pasujace[0])?.grubosc;
    const grubosc = wybor.startsWith(NOWA) ? Number(wybor.slice(NOWA.length)) : materialy.find((m) => m.id === wybor)?.grubosc;
    const opisane = { ...w.dane, opis: opisZMeblem(zmiany.mebel, w.dane.opis) };
    const dane = czytelna && grubosc !== undefined ? rozwarstwij(opisane, g, grubosc) : opisane;
    return { ...w, dane, wybor, nowa: czytelna && nowa !== undefined ? `${NOWA}${nowa}` : null, pasujace };
  });
  const naglowek = zgadniete.poczatek > 0 ? tabela[zgadniete.poczatek - 1] : undefined;
  return { mapowanie, pozycje, naglowek, przyklad: tabela[zgadniete.poczatek], pominiete: wynik.pominiete, ostrzezenia: wynik.ostrzezenia, wymiary: mapowanie.dlugosc !== null && mapowanie.szerokosc !== null };
}

export function OknoImportu({ zrodla, materialy, aktywnyId, onZamknij }: Props) {
  const [zmiany, setZmiany] = useState<Zmiany[]>(() => zrodla.map((z) => ({ mebel: z.mebel, mapowanie: {}, plyty: {} })));
  const bledne = zrodla.filter((z) => z.blad !== null);
  const listy = zrodla.flatMap((zrodlo, nr) => {
    const z = zmiany[nr];
    return zrodlo.blad === null && z ? [{ nr, zrodlo, zmiany: z, ...przygotuj(zrodlo, z, materialy, aktywnyId) }] : [];
  });
  const zmien = (nr: number, dane: Partial<Zmiany>) => { setZmiany(zmiany.map((z, i) => (i === nr ? { ...z, ...dane } : z))); };

  const doDodania = listy.flatMap((l) => l.pozycje).filter((p) => p.wybor !== POMIN);
  const bezPlyty = doDodania.some((p) => p.wybor === '');
  const wymiary = listy.every((l) => l.wymiary);
  const gotowe = wymiary && doDodania.length > 0 && !bezPlyty;
  // Ta sama nowa płyta jest wspólna dla wszystkich plików.
  const nowe = [...new Set(doDodania.map((p) => p.wybor).filter((x) => x.startsWith(NOWA)))].map((x) => x.slice(NOWA.length));

  // Plik z samymi pominiętymi formatkami nie dokłada też artykułów.
  const zArtykulami = listy.filter((l) => (l.zrodlo.artykuly?.length ?? 0) > 0 && l.pozycje.some((p) => p.wybor !== POMIN));

  const dodaj = () => {
    const nowePlyty = new Map(nowe.map((g) => [`${NOWA}${g}`, { ...pustyMaterial(), nazwa: nazwaTymczasowa(Number(g), materialy), grubosc: Number(g) }]));
    akcje.importuj(doDodania.map((p) => ({ ...p.dane, materialId: nowePlyty.get(p.wybor)?.id ?? p.wybor })), [...nowePlyty.values()], zArtykulami.map((l) => ({ mebel: l.zmiany.mebel.trim(), artykuly: l.zrodlo.artykuly ?? [] })));
    onZamknij();
  };

  return (
    <Okno tytul={zrodla.length === 1 ? (zrodla[0]?.nazwa ?? '') : `Wczytywanie ${zrodla.length} plików`} onZamknij={onZamknij}>
      {bledne.length > 0 ? (
        <div role="alert" className="mb-4 text-lg font-semibold text-blad">
          {bledne.map((z, i) => <p key={i}>{zrodla.length > 1 ? `Nie wczytam pliku ${z.nazwa}. ` : ''}{z.blad}</p>)}
        </div>
      ) : null}
      {listy.map(({ nr, zrodlo, zmiany: z, mapowanie, pozycje, naglowek, przyklad, pominiete, ostrzezenia, wymiary: saWymiary }) => (
        <section key={nr} aria-label={zrodlo.nazwa} className="mb-6">
          {zrodla.length > 1 ? <h3 className="mb-2 border-t-2 border-tusz pt-3 text-xl font-bold">{zrodlo.nazwa}</h3> : null}
          <label className="mb-3 block font-semibold">Nazwa mebla, dopisywana przed opisem
            <input className="pole mt-1 font-normal" value={z.mebel} onChange={(e) => { zmien(nr, { mebel: e.target.value }); }} />
          </label>
          <table className="w-full border border-linia text-[15px]">
            <thead>
              <tr className="text-left">
                {['Opis', 'Wymiary', 'Sztuk', 'Grubość', 'Płyta'].map((n) => <th key={n} className="border-b-2 border-tusz px-2 py-1 font-semibold">{n}</th>)}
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
                    <select aria-label={`Płyta dla pozycji ${i + 1}`} aria-invalid={wybor === ''} className="pole h-9 min-w-52 text-[15px]" value={wybor} onChange={(e) => { zmien(nr, { plyty: { ...z.plyty, [i]: e.target.value } }); }}>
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
          <p className={`mt-2 text-[15px] ${zrodlo.bladArtykulow ? 'font-semibold text-blad' : ''}`}>
            {zrodlo.bladArtykulow ? `Nie wczytam artykułów: ${zrodlo.bladArtykulow}` : zrodlo.artykuly ? `Artykuły do zamówienia: ${zrodlo.artykuly.length}. Zsumują się z innymi meblami.` : 'W pliku nie ma wykazu artykułów.'}
          </p>
          {pominiete > 0 ? <p className="mt-2 text-[15px]">Pominięte wiersze bez wymiarów: {pominiete}.</p> : null}
          {ostrzezenia.map((o) => <p key={o} className="mt-1 text-[15px] font-semibold text-blad">{o}</p>)}
          <details className="mt-3" open={naglowek === undefined || !saWymiary}>
            <summary className="cursor-pointer font-semibold">Kolumny w pliku</summary>
            <div className="mt-1 grid grid-cols-3 gap-3">
              {(Object.keys(NAZWY) as PoleImportu[]).map((pole) => (
                <label key={pole} className="text-[15px] font-semibold">{NAZWY[pole]}
                  <select className="pole mt-0.5 text-base font-normal" value={mapowanie[pole] ?? ''} onChange={(e) => { zmien(nr, { mapowanie: { ...z.mapowanie, [pole]: e.target.value === '' ? null : Number(e.target.value) }, plyty: {} }); }}>
                    <option value="">brak</option>
                    {Array.from({ length: Math.max(0, ...zrodlo.tabela.map((w) => w.length)) }, (_, k) => <option key={k} value={k}>{`${k + 1}. ${naglowek?.[k] || przyklad?.[k] || 'pusta'}`}</option>)}
                  </select>
                </label>
              ))}
            </div>
          </details>
        </section>
      ))}
      {listy.length > 0 ? (
        <div className="sticky -bottom-6 -mx-6 -mb-6 border-t border-linia bg-white px-6 py-4">
          {nowe.length > 0 ? <p className="mb-2 text-[15px]">{odmien(nowe.length, 'Nowa płyta dostanie', 'Nowe płyty dostaną', 'Nowe płyty dostaną')} format {PLYTA_DOMYSLNA.dlugosc} × {PLYTA_DOMYSLNA.szerokosc}. Kod, nazwę i format zmienisz po wczytaniu.</p> : null}
          <div className="flex gap-3">
            <button type="button" className="przycisk przycisk-glowny" disabled={!gotowe} onClick={dodaj}>
              {gotowe ? `Dodaj ${doDodania.length} ${odmien(doDodania.length, 'pozycję', 'pozycje', 'pozycji')}` : 'Dodaj'}
            </button>
            {!wymiary ? <p className="self-center text-[15px] font-semibold text-blad">Wskaż kolumny z długością i szerokością.</p>
              : bezPlyty ? <p className="self-center text-[15px] font-semibold text-blad">Wybierz płytę dla każdej pozycji.</p> : null}
          </div>
        </div>
      ) : null}
    </Okno>
  );
}
