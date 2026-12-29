import { useId, useState } from 'react';
import { plytaDlaKodu, znajdzKod } from '../core/lista/kody';
import type { Wiersz } from '../core/lista/wiersz';
import { wzorPlyty } from '../core/model/nazwaPlyty';
import type { Material } from '../core/model/schemat';
import { akcje } from '../store/zlecenie';
import { Okno } from './Okno';

/** Wpisany kod, którego nie ma jeszcze przy tej grubości. Bez formatki dotyczy całej płyty. */
export interface NowyKod { plyta: Material; wiersz: Wiersz | null; kod: string }

interface Props {
  plyta: Material | undefined;
  /** Bez formatki kod dostają wszystkie formatki płyty. */
  wiersz: Wiersz | null;
  nazwa: string;
  materialy: readonly Material[];
  onNowy: (n: NowyKod) => void;
  onFocus?: () => void;
  /** Enter po wpisaniu znanego kodu. */
  onDalej?: () => void;
  className: string;
}

/** Kod płyty jednej formatki albo całej płyty. Podpowiada kody użyte w zleceniu, a nowy można po prostu wpisać. */
export function KodPlyty({ plyta, wiersz, nazwa, materialy, onNowy, onFocus, onDalej, className }: Props) {
  const lista = useId();
  const [wpis, setWpis] = useState<string | null>(null);
  if (!plyta) return null;
  const obecny = wzorPlyty(plyta);
  const kody = [...new Set(materialy.map(wzorPlyty).filter((k) => k !== ''))];

  /** Zwraca false, gdy trzeba jeszcze zapytać o nowy kod. */
  const zatwierdz = (): boolean => {
    setWpis(null);
    const kod = wpis?.trim() ?? '';
    if (kod === '' || kod === obecny) return true;
    const znana = znajdzKod(materialy, plyta.grubosc, kod);
    if (!znana) { onNowy({ plyta, wiersz, kod }); return false; }
    if (wiersz) akcje.nadajKod(wiersz.id, znana); else akcje.nadajKodPlycie(plyta.id, kod, znana.uslojenie);
    return true;
  };

  return (
    <>
      <input aria-label={nazwa} data-wiersz={wiersz?.id} data-pole="kod" title={obecny} placeholder="wpisz kod" autoComplete="off" list={lista} className={className}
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
export function OknoNowegoKodu({ nowy: { plyta, wiersz, kod }, materialy, onZamknij }: { nowy: NowyKod; materialy: readonly Material[]; onZamknij: () => void }) {
  const dodaj = (uslojenie: boolean) => {
    if (wiersz) akcje.nadajKod(wiersz.id, plytaDlaKodu(kod, plyta, uslojenie, materialy)); else akcje.nadajKodPlycie(plyta.id, kod, uslojenie);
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
