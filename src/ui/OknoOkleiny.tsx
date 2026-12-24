import type { Krawedzie, Wiersz } from '../core/lista/wiersz';
import { RODZAJE_OKLEINY } from '../core/model/rodzajeOkleiny';
import { akcje } from '../store/zlecenie';
import { IkonaOkleiny } from './IkonaOkleiny';
import { Okno } from './Okno';

const NAZWY = ['Długa, górna', 'Długa, dolna', 'Krótka, lewa', 'Krótka, prawa'];

export function OknoOkleiny({ wiersz, uslojenie, onZamknij }: { wiersz: Wiersz; uslojenie: boolean; onZamknij: () => void }) {
  const ustaw = (nr: number, v: string) => {
    akcje.ustaw(wiersz.id, { krawedzie: wiersz.krawedzie.map((k, i) => (i === nr ? v : k)) as unknown as Krawedzie });
  };
  return (
    <Okno tytul="Okleina i obrót" onZamknij={onZamknij}>
      <div className="mb-4 flex items-center gap-4 text-base">
        <IkonaOkleiny krawedzie={wiersz.krawedzie} />
        <span>{wiersz.opis || 'Formatka'} {wiersz.dlugosc} × {wiersz.szerokosc}. Krawędzie długie biegną wzdłuż długości.</span>
      </div>
      <div className="grid grid-cols-2 gap-4">
        {NAZWY.map((nazwa, i) => (
          <label key={nazwa} className="font-semibold">{nazwa}
            <select className="pole mt-1 font-normal" value={wiersz.krawedzie[i]} onChange={(e) => { ustaw(i, e.target.value); }}>
              <option value="">bez okleiny</option>
              {RODZAJE_OKLEINY.map((r) => <option key={r.rodzaj} value={r.rodzaj}>{r.opis}</option>)}
            </select>
          </label>
        ))}
      </div>
      <label className="mt-5 flex items-center gap-3 text-base">
        <input type="checkbox" className="size-5 accent-tusz" checked={wiersz.obrot && !uslojenie} disabled={uslojenie} onChange={(e) => { akcje.ustaw(wiersz.id, { obrot: e.target.checked }); }} />
        {uslojenie ? 'Materiał ma usłojenie, więc formatki nie są obracane.' : 'Można obrócić przy rozkroju'}
      </label>
    </Okno>
  );
}
