import { type ChangeEvent, type ClipboardEvent, Fragment, type KeyboardEvent, useRef, useState } from 'react';
import { czyPusty, naFormatke, type Wiersz } from '../core/lista/wiersz';
import type { Material } from '../core/model/schemat';
import { akcje } from '../store/zlecenie';
import { Ikona } from './Ikona';
import { IkonaOkleiny } from './IkonaOkleiny';
import { OknoOkleiny } from './OknoOkleiny';
import { KodPlyty, type NowyKod } from './KodPlyty';

const POLA = [
  { pole: 'opis', nazwa: 'Opis' },
  { pole: 'dlugosc', nazwa: 'Długość' },
  { pole: 'szerokosc', nazwa: 'Szerokość' },
  { pole: 'sztuki', nazwa: 'Sztuk' },
  { pole: 'uwagi', nazwa: 'Cechy' },
] as const;
type Pole = (typeof POLA)[number]['pole'] | 'kod';
const LICZBOWE: readonly Pole[] = ['dlugosc', 'szerokosc', 'sztuki'];
const TH = 'sticky top-0 z-10 h-9 border-b border-ramka bg-tlo px-1.5 text-[12.5px] font-medium text-szary whitespace-nowrap';

interface Props {
  wiersze: Wiersz[];
  zaznaczony: string | null;
  /** Grubość płyty w mm, wspólna dla całej listy. Kody płyt mogą być różne. */
  grubosc: number;
  materialy: readonly Material[];
  niezmieszczone: ReadonlyMap<string, string>;
  onNowyKod: (n: NowyKod) => void;
  onWklejTabele: (tekst: string) => void;
}

export function TabelaFormatek({ wiersze, zaznaczony, grubosc, materialy, niezmieszczone, onNowyKod, onWklejTabele }: Props) {
  const tabela = useRef<HTMLTableElement>(null);
  const [okleinaId, setOkleinaId] = useState<string | null>(null);
  const wOkleinie = wiersze.find((w) => w.id === okleinaId);

  const skocz = (id: string, pole: Pole) => {
    // Nowy wiersz pojawia się dopiero po odświeżeniu tabeli.
    requestAnimationFrame(() => {
      const cel = tabela.current?.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[data-wiersz="${id}"][data-pole="${pole}"]`);
      cel?.focus();
      cel?.select();
    });
  };

  const klawisz = (e: KeyboardEvent, nr: number, w: Wiersz, pole: Pole) => {
    if (e.key === 'Enter' || e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const cel = wiersze[nr + (e.key === 'ArrowUp' ? -1 : 1)];
      if (cel) skocz(cel.id, pole);
      else if (e.key === 'Enter') skocz(akcje.dodaj(), 'opis');
    } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd') {
      e.preventDefault();
      skocz(akcje.duplikuj(w.id), pole);
    }
  };

  const wklej = (e: ClipboardEvent) => {
    const tekst = e.clipboardData.getData('text/plain');
    if (!/[\t\n]/.test(tekst.trim())) return;
    e.preventDefault();
    onWklejTabele(tekst);
  };

  const komorka = (w: Wiersz, nr: number, pole: Exclude<Pole, 'kod'>, nazwa: string, blad: string | undefined) => {
    const wspolne = {
      'aria-label': `${nazwa}, pozycja ${nr + 1}`,
      'aria-invalid': blad !== undefined,
      'aria-describedby': blad === undefined ? undefined : `blad-${w.id}`,
      'data-wiersz': w.id,
      'data-pole': pole,
      autoComplete: 'off',
      value: w[pole],
      onChange: (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => { akcje.edytuj(w.id, pole, e.target.value); },
      onFocus: () => { akcje.zaznacz(w.id); },
      onBlur: akcje.zakonczPole,
      onKeyDown: (e: KeyboardEvent) => { klawisz(e, nr, w, pole); },
      onPaste: wklej,
    };
    const klasy = `w-full rounded-sm border bg-transparent hover:border-linia focus:bg-tlo ${blad === undefined ? 'border-transparent' : 'border-2 border-blad bg-tlo'}`;
    // Opis z nazwą mebla bywa długi, a rozróżnia go dopiero końcówka. Pole jest zawsze tym samym elementem, żeby pisanie nie gubiło kursora.
    if (pole === 'opis') return <textarea {...wspolne} title={w.opis} rows={Math.min(3, Math.max(1, Math.ceil(w.opis.length / 28)))} className={`${klasy} block px-1.5 field-sizing-content resize-none overflow-hidden py-1 text-[14px] leading-[22px]`} />;
    return <input {...wspolne} inputMode={LICZBOWE.includes(pole) ? 'decimal' : 'text'} className={`${klasy} h-8 text-ellipsis ${LICZBOWE.includes(pole) ? 'px-1 text-right text-[15px] font-medium' : 'px-1.5 text-[14px] text-szary'}`} />;
  };

  return (
    <>
      <table ref={tabela} className="w-full min-w-[740px] table-fixed border-separate border-spacing-0">
        <colgroup>
          <col className="w-[3.8%]" /><col className="w-[20%]" /><col className="w-[11%]" /><col className="w-[11%]" /><col className="w-[8%]" /><col className="w-[6%]" /><col className="w-[7.2%]" /><col className="w-[14.5%]" /><col className="w-[12%]" /><col className="w-[6.5%]" />
        </colgroup>
        <thead>
          <tr>
            <th scope="col" className={`${TH} text-right`}>Lp</th>
            <th scope="col" className={`${TH} text-left`}>Opis</th>
            <th scope="col" className={`${TH} text-right`}>Długość</th>
            <th scope="col" className={`${TH} text-right`}>Szerokość</th>
            <th scope="col" className={`${TH} text-right`}>Grubość</th>
            <th scope="col" className={`${TH} text-right`}>Sztuk</th>
            <th scope="col" className={TH}>Okleina</th>
            <th scope="col" className={`${TH} text-left`}>Kod płyty</th>
            <th scope="col" className={`${TH} text-left`}>Cechy</th>
            <th scope="col" className={TH}><span className="sr-only">Działania</span></th>
          </tr>
        </thead>
        <tbody>
          {wiersze.map((w, nr) => {
            const bledy = czyPusty(w) ? {} : (naFormatke(w).bledy ?? {});
            const tekstBledu = [...new Set(Object.values(bledy))].join(' ') || niezmieszczone.get(w.id);
            const td = `${tekstBledu ? '' : 'border-b border-linia'} px-0.5`;
            return [
              <tr key={w.id} data-zaznaczony={w.id === zaznaczony ? '' : undefined} className={w.id === zaznaczony ? 'bg-akcent-jasny' : ''}>
                <th scope="row" className={`${td} pr-2 text-right text-[12.5px] font-normal text-szary`}>{nr + 1}</th>
                {POLA.slice(0, 4).map(({ pole, nazwa }) => {
                  const zaDuza = niezmieszczone.has(w.id) && (pole === 'dlugosc' || pole === 'szerokosc') ? '' : undefined;
                  return (
                    <Fragment key={pole}>
                      <td className={td}>{komorka(w, nr, pole, nazwa, pole in bledy ? '' : zaDuza)}</td>
                      {pole === 'szerokosc' ? <td className={`${td} pr-2 text-right text-[14px] text-szary`} title="Grubość płyty. Zmienisz ją przyciskiem „Zmień”.">{czyPusty(w) ? '' : String(grubosc).replace('.', ',')}</td> : null}
                    </Fragment>
                  );
                })}
                <td className={td}>
                  <button type="button" aria-label={`Okleina i obrót, pozycja ${nr + 1}`} className="flex h-8 w-full items-center justify-center rounded-md hover:bg-odpad" onClick={() => { akcje.zaznacz(w.id); setOkleinaId(w.id); }}>
                    <IkonaOkleiny krawedzie={w.krawedzie} />
                  </button>
                </td>
                <td className={td}><KodPlyty plyta={materialy.find((m) => m.id === w.materialId)} wiersz={w} nazwa={`Kod płyty, pozycja ${nr + 1}`} materialy={materialy} onNowy={onNowyKod} onFocus={() => { akcje.zaznacz(w.id); }} onDalej={() => { const cel = wiersze[nr + 1]; if (cel) skocz(cel.id, 'kod'); }} className="h-8 w-full rounded-sm border border-transparent bg-transparent px-1.5 text-[13.5px] text-ellipsis hover:border-linia focus:bg-tlo" /></td>
                <td className={td}>{komorka(w, nr, 'uwagi', 'Cechy', undefined)}</td>
                <td className={td}>
                  <div className="akcje-wiersza flex justify-end text-szary">
                    <button type="button" aria-label={`Duplikuj pozycję ${nr + 1}`} title="Duplikuj (⌘D)" className="rounded-md p-1.5 hover:bg-wybrane hover:text-tusz" onClick={() => { skocz(akcje.duplikuj(w.id), 'dlugosc'); }}>
                      <Ikona nazwa="kopiuj" />
                    </button>
                    <button type="button" aria-label={`Usuń pozycję ${nr + 1}`} title="Usuń" className="rounded-md p-1.5 hover:bg-wybrane hover:text-tusz" onClick={() => { akcje.usun(w.id); }}>
                      <Ikona nazwa="usun" />
                    </button>
                  </div>
                </td>
              </tr>,
              tekstBledu ? (
                <tr key={`${w.id}-blad`}>
                  <td className="border-b border-linia" />
                  <td colSpan={9} id={`blad-${w.id}`} className="border-b border-linia px-2 pb-1.5 text-[13px] font-medium text-blad">{tekstBledu}</td>
                </tr>
              ) : null,
            ];
          })}
        </tbody>
      </table>
      {wOkleinie ? <OknoOkleiny wiersz={wOkleinie} uslojenie={materialy.find((m) => m.id === wOkleinie.materialId)?.uslojenie ?? false} onZamknij={() => { setOkleinaId(null); }} /> : null}
    </>
  );
}
