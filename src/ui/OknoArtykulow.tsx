import { useRef, useState } from 'react';
import { arkuszArtykulow } from '../core/eksport/arkusz';
import { sumujArtykuly } from '../core/lista/artykuly';
import type { Zlecenie } from '../core/lista/zlecenie';
import { akcje } from '../store/zlecenie';
import { czytajPlik } from './czytajPlik';
import { odmien } from './format';
import { Okno } from './Okno';
import { pobierz } from './pobierz';

const ilosc = (x: number) => x.toLocaleString('pl-PL', { maximumFractionDigits: 3, useGrouping: false });

/** Okucia ze wszystkich wczytanych mebli, zsumowane po numerze identyfikacyjnym. */
export function OknoArtykulow({ zlecenie, onZamknij }: { zlecenie: Zlecenie; onZamknij: () => void }) {
  const [bledy, setBledy] = useState<string[]>([]);
  const plik = useRef<HTMLInputElement>(null);
  const sumy = sumujArtykuly(zlecenie.artykuly);
  const nieczytelne = sumy.filter((s) => s.nieczytelne.length > 0);

  const wczytaj = async (pliki: File[]) => {
    const wyniki = await Promise.all(pliki.map(czytajPlik));
    akcje.dodajArtykuly(wyniki.flatMap((w) => (w.artykuly ? [{ mebel: w.mebel, artykuly: w.artykuly }] : [])));
    setBledy(wyniki.flatMap((w) => (w.artykuly ? [] : [`${w.nazwa}: ${w.bladArtykulow ?? 'nie ma wykazu artykułów.'}`])));
  };

  return (
    <Okno tytul="Artykuły do zamówienia" onZamknij={onZamknij}>
      {bledy.length > 0 ? <div role="alert" className="mb-3 font-semibold text-blad">{bledy.map((b) => <p key={b}>{b}</p>)}</div> : null}
      {nieczytelne.length > 0 ? (
        <div role="alert" className="mb-3 font-semibold text-blad">
          {nieczytelne.map((s) => <p key={s.nrIdent + s.nazwa}>{s.nrIdent} {s.nazwa}: nieczytelna ilość w meblu {s.nieczytelne.join(', ')}. Nie ma jej w sumie.</p>)}
        </div>
      ) : null}
      {sumy.length > 0 ? (
        <table className="w-full border border-linia text-[15px]">
          <thead>
            <tr className="text-left">{['Ilość', 'Nr ident.', 'Nr art.', 'Oznaczenie', 'Kolor'].map((n) => <th key={n} className="border-b-2 border-tusz px-2 py-1 font-semibold">{n}</th>)}</tr>
          </thead>
          <tbody>
            {sumy.map((s) => (
              <tr key={JSON.stringify([s.nrIdent, s.nrArt, s.nazwa, s.kolor])} className="border-b border-linia align-top">
                <td className="px-2 py-1 text-right text-[17px] font-bold">{ilosc(s.ilosc)}</td>
                <td className="px-2 py-1 whitespace-nowrap">{s.nrIdent}</td>
                <td className="px-2 py-1 whitespace-nowrap">{s.nrArt}</td>
                <td className="px-2 py-1">{s.nazwa}{s.meble.length > 1 ? <span className="block text-sm text-szary">{s.meble.map((m) => `${m.mebel}: ${ilosc(m.ilosc)}`).join(', ')}</span> : null}</td>
                <td className="px-2 py-1">{s.kolor}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : <p className="text-lg">Nie ma jeszcze artykułów. Wczytaj pliki mebli, a wykazy z nich zsumują się tutaj.</p>}
      {zlecenie.artykuly.length > 0 ? (
        <>
          <h3 className="mt-5 text-lg font-bold">Z tych mebli</h3>
          <ul className="mt-1 border-t border-linia">
            {zlecenie.artykuly.map((z) => (
              <li key={z.id} className="flex items-center gap-3 border-b border-linia py-1.5">
                <span className="mr-auto">{z.mebel || 'Bez nazwy'}, {z.artykuly.length} {odmien(z.artykuly.length, 'artykuł', 'artykuły', 'artykułów')}</span>
                <button type="button" className="px-2 py-1 font-semibold underline" aria-label={`Usuń artykuły: ${z.mebel}`} onClick={() => { akcje.usunArtykuly(z.id); }}>Usuń</button>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      <div className="mt-5 flex flex-wrap gap-2">
        <button type="button" className="przycisk przycisk-glowny" disabled={sumy.length === 0} onClick={() => { pobierz(`${zlecenie.nazwa} ARTYKUŁY.xlsx`, new Uint8Array(arkuszArtykulow(sumy)), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); }}>Zapisz plik Excel</button>
        <button type="button" className="przycisk" onClick={() => plik.current?.click()}>Wczytaj same artykuły z plików</button>
        <input ref={plik} type="file" multiple accept=".xlsx" hidden data-testid="plik-artykulow" onChange={(e) => { const pliki = [...(e.target.files ?? [])]; e.target.value = ''; void wczytaj(pliki); }} />
      </div>
    </Okno>
  );
}
