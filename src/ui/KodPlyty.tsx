import { useId, useState } from 'react';
import { plytaDlaKodu, znajdzKod } from '../core/lista/kody';
import type { Wiersz } from '../core/lista/wiersz';
import { wzorPlyty } from '../core/model/nazwaPlyty';
import type { Material } from '../core/model/schemat';
import { akcje } from '../store/zlecenie';
import { Okno } from './Okno';

/** Formatka i wpisany przy niej kod, którego nie ma jeszcze w zleceniu. */
export interface NowyKod { wiersz: Wiersz; kod: string }

interface Props {
  wiersz: Wiersz;
  nr: number;
  materialy: readonly Material[];
  onNowy: (n: NowyKod) => void;
  onFocus?: () => void;
  /** Enter po wpisaniu znanego kodu. */
  onDalej?: () => void;
  className: string;
}

/** Kod płyty jednej formatki. Podpowiada kody użyte już przy tej grubości, a nowy można po prostu wpisać. */
export function KodPlyty({ wiersz, nr, materialy, onNowy, onFocus, onDalej, className }: Props) {
  const lista = useId();
  const [wpis, setWpis] = useState<string | null>(null);
  const plyta = materialy.find((m) => m.id === wiersz.materialId);
  if (!plyta) return null;
  const obecny = wzorPlyty(plyta);
  const kody = materialy.filter((m) => m.grubosc === plyta.grubosc).map(wzorPlyty).filter((k) => k !== '');

  /** Zwraca false, gdy trzeba jeszcze zapytać o nowy kod. */
  const zatwierdz = (): boolean => {
    setWpis(null);
    const kod = wpis?.trim() ?? '';
    if (kod === '' || kod === obecny) return true;
    const znana = znajdzKod(materialy, plyta.grubosc, kod);
    if (!znana) { onNowy({ wiersz, kod }); return false; }
    akcje.nadajKod(wiersz.id, znana);
    return true;
  };

  return (
    <>
      <input aria-label={`Kod płyty, pozycja ${nr}`} data-wiersz={wiersz.id} data-pole="kod" title={obecny} placeholder="wpisz kod" autoComplete="off" list={lista} className={className}
        value={wpis ?? obecny} onChange={(e) => { setWpis(e.target.value); }} onFocus={(e) => { e.target.select(); onFocus?.(); }} onBlur={zatwierdz}
        onKeyDown={(e) => {
          if (e.key === 'Enter') { e.preventDefault(); if (zatwierdz()) onDalej?.(); }
          if (e.key === 'Escape' && wpis !== null) { e.preventDefault(); setWpis(null); }
        }} />
      <datalist id={lista}>{kody.map((k) => <option key={k} value={k} />)}</datalist>
    </>
  );
}

/** Pyta o usłojenie nowego kodu. Program go nie zgaduje, bo obrócona formatka z usłojeniem to zmarnowana płyta. */
export function OknoNowegoKodu({ nowy: { wiersz, kod }, materialy, onZamknij }: { nowy: NowyKod; materialy: readonly Material[]; onZamknij: () => void }) {
  const plyta = materialy.find((m) => m.id === wiersz.materialId);
  if (!plyta) return null;
  const dodaj = (uslojenie: boolean) => {
    akcje.nadajKod(wiersz.id, plytaDlaKodu(kod, plyta, uslojenie, materialy));
    onZamknij();
  };
  return (
    <Okno tytul={`Nowy kod płyty: ${kod}`} onZamknij={onZamknij}>
      <p>Czy ta płyta ma usłojenie? Formatek z usłojeniem program nie obraca.</p>
      <p className="mt-1 text-[13.5px] text-szary">Grubość {String(plyta.grubosc).replace('.', ',')} mm, format {plyta.plyta.dlugosc} × {plyta.plyta.szerokosc}. Zmienisz to potem przyciskiem „Zmień”.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className="przycisk" onClick={() => { dodaj(true); }}>Ma usłojenie</button>
        <button type="button" className="przycisk" onClick={() => { dodaj(false); }}>Bez usłojenia</button>
      </div>
    </Okno>
  );
}
