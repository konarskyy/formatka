import { useState } from 'react';
import { brakWCechach, type Cechy, czytajCechy, LISTA_CECH, SRODEK, zapiszCechy } from '../core/lista/cechy';
import type { Wiersz } from '../core/lista/wiersz';
import type { Material } from '../core/model/schemat';
import { akcje } from '../store/zlecenie';
import { KodPlyty, type NowyKod } from './KodPlyty';

/** Jedna pozycja zamówienia z kodem płyty. Po kliknięciu rozwija się lista cech do zaznaczenia. */
export function CechyElementu({ wiersz, nr, materialy, onNowyKod }: { wiersz: Wiersz; nr: number; materialy: readonly Material[]; onNowyKod: (n: NowyKod) => void }) {
  const [otwarte, setOtwarte] = useState(false);
  const brak = brakWCechach(wiersz.uwagi);
  return (
    <li className="border-b border-linia">
      <div className="flex items-start gap-2">
        <button type="button" aria-expanded={otwarte} className="grid min-w-0 flex-1 grid-cols-[2rem_1fr_1fr_auto] items-start gap-2 px-1 py-2 text-left text-[13.5px] hover:bg-odpad" onClick={() => { setOtwarte(!otwarte); }}>
          <span className="text-right text-szary">{nr}</span>
          <span>{wiersz.opis || 'Formatka'} <strong className="whitespace-nowrap">{wiersz.dlugosc} × {wiersz.szerokosc}</strong></span>
          <span className={brak ? 'font-medium text-blad' : ''}>{brak ?? wiersz.uwagi}</span>
          <span className="odnosnik">{otwarte ? 'Zwiń' : wiersz.uwagi === '' ? 'Dodaj cechy' : 'Zmień cechy'}</span>
        </button>
        <KodPlyty plyta={materialy.find((m) => m.id === wiersz.materialId)} wiersz={wiersz} nazwa={`Kod płyty, pozycja ${nr}`} materialy={materialy} onNowy={onNowyKod} className="pole mt-1 h-8 w-32 flex-none py-0 text-[13.5px] text-ellipsis" />
      </div>
      {otwarte ? <Wybor wiersz={wiersz} nr={nr} /> : null}
    </li>
  );
}

function Wybor({ wiersz, nr }: { wiersz: Wiersz; nr: number }) {
  // Osobny stan pozwala zaznaczyć „Inne” przed wpisaniem treści i nie ucina spacji podczas pisania.
  const [cechy, setCechy] = useState<Cechy>(() => czytajCechy(wiersz.uwagi));
  const ustaw = (nowe: Cechy) => {
    setCechy(nowe);
    akcje.edytuj(wiersz.id, 'uwagi', zapiszCechy(nowe));
  };
  return (
    <fieldset className="flex flex-col gap-2 pb-3 pl-11">
      <legend className="sr-only">Cechy elementu, pozycja {nr}</legend>
      {LISTA_CECH.map(({ klucz, nazwa, pole }) => (
        <div key={klucz} className="flex min-h-9 flex-wrap items-center gap-x-3 gap-y-1">
          <label className="flex items-center gap-3">
            <input type="checkbox" className="size-4" checked={cechy[klucz] !== undefined} onChange={(e) => {
              const reszta: Cechy = Object.fromEntries(Object.entries(cechy).filter(([k]) => k !== klucz));
              ustaw(e.target.checked ? { ...reszta, [klucz]: '' } : reszta);
              akcje.zakonczPole();
            }} />
            {nazwa}
          </label>
          {klucz === 'led' && cechy.led !== undefined ? <PolozenieLed id={wiersz.id} wartosc={cechy.led} onZmien={(led) => { ustaw({ ...cechy, led }); }} /> : null}
          {pole && cechy[klucz] !== undefined ? (
            <span className={`flex items-center gap-2 ${klucz === 'inne' ? 'min-w-60 flex-1' : ''}`}>
              {pole.przed}
              <input autoFocus={cechy[klucz] === ''} aria-label={pole.opis} placeholder={klucz === 'inne' ? '' : '…'} inputMode={klucz === 'inne' ? 'text' : klucz === 'puszki' ? 'numeric' : 'decimal'} className={`pole ${klucz === 'inne' ? '' : 'w-24'}`} value={cechy[klucz]}
                onChange={(e) => { ustaw({ ...cechy, [klucz]: klucz === 'puszki' ? e.target.value.replace(/\D/g, '') : e.target.value }); }} onBlur={akcje.zakonczPole} />
              {pole.po}
            </span>
          ) : null}
        </div>
      ))}
    </fieldset>
  );
}

function PolozenieLed({ id, wartosc, onZmien }: { id: string; wartosc: string; onZmien: (v: string) => void }) {
  const naSrodku = wartosc === SRODEK;
  return (
    <span className="flex flex-wrap items-center gap-x-5 gap-y-1">
      <span className="flex items-center gap-2">
        <label className="flex items-center gap-2">
          <input type="radio" name={`led-${id}`} className="size-4" checked={!naSrodku} onChange={() => { onZmien(''); akcje.zakonczPole(); }} />od przodu
        </label>
        <input autoFocus={wartosc === ''} disabled={naSrodku} aria-label="Frez na listwę LED, mm od przodu do osi" placeholder={naSrodku ? '' : '…'} inputMode="decimal" className="pole w-24 disabled:opacity-40" value={naSrodku ? '' : wartosc}
          onChange={(e) => { onZmien(e.target.value.replace(/[^\d.,]/g, '')); }} onBlur={akcje.zakonczPole} />
        mm do osi frezu
      </span>
      <label className="flex items-center gap-2">
        <input type="radio" name={`led-${id}`} className="size-4" checked={naSrodku} onChange={() => { onZmien(SRODEK); akcje.zakonczPole(); }} />środek formatki
      </label>
    </span>
  );
}
