import { type ChangeEvent, type ClipboardEvent, Fragment, type KeyboardEvent, useRef, useState } from 'react';
import { czyPusty, naFormatke, type Wiersz } from '../core/lista/wiersz';
import { akcje } from '../store/zlecenie';
import { IkonaOkleiny } from './IkonaOkleiny';
import { OknoOkleiny } from './OknoOkleiny';

const POLA = [
  { pole: 'opis', nazwa: 'Opis' },
  { pole: 'dlugosc', nazwa: 'Długość' },
  { pole: 'szerokosc', nazwa: 'Szerokość' },
  { pole: 'sztuki', nazwa: 'Sztuk' },
  { pole: 'uwagi', nazwa: 'Uwagi dla Ergosfery' },
] as const;
type Pole = (typeof POLA)[number]['pole'];
const LICZBOWE: readonly Pole[] = ['dlugosc', 'szerokosc', 'sztuki'];
const TH = 'sticky top-0 z-10 h-9 border-b-2 border-tusz bg-white px-1.5 text-sm font-semibold';

interface Props {
  wiersze: Wiersz[];
  zaznaczony: string | null;
  uslojenie: boolean;
  /** Grubość płyty w mm, wspólna dla całej listy. */
  grubosc: number;
  niezmieszczone: ReadonlyMap<string, string>;
  onWklejTabele: (tekst: string) => void;
}

export function TabelaFormatek({ wiersze, zaznaczony, uslojenie, grubosc, niezmieszczone, onWklejTabele }: Props) {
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

  const komorka = (w: Wiersz, nr: number, pole: Pole, nazwa: string, blad: string | undefined) => {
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
    const klasy = `w-full rounded-sm border bg-transparent px-1.5 hover:border-linia focus:bg-white ${blad === undefined ? 'border-transparent' : 'border-2 border-blad bg-white'}`;
    // Opis z nazwą mebla bywa długi, a rozróżnia go dopiero końcówka. Pole jest zawsze tym samym elementem, żeby pisanie nie gubiło kursora.
    if (pole === 'opis') return <textarea {...wspolne} title={w.opis} rows={Math.min(3, Math.max(1, Math.ceil(w.opis.length / 31)))} className={`${klasy} block resize-none overflow-hidden py-1 text-[15px] leading-[22px]`} />;
    return <input {...wspolne} inputMode={LICZBOWE.includes(pole) ? 'decimal' : 'text'} className={`${klasy} h-8 text-ellipsis ${LICZBOWE.includes(pole) ? 'text-right text-[17px] font-semibold' : 'text-[15px]'}`} />;
  };

  return (
    <>
      <table ref={tabela} className="w-full min-w-[700px] table-fixed border-separate border-spacing-0">
        <colgroup>
          <col className="w-[5%]" /><col className="w-[31%]" /><col className="w-[9%]" /><col className="w-[10%]" /><col className="w-[9%]" /><col className="w-[7%]" /><col className="w-[8%]" /><col className="w-[13%]" /><col className="w-[8%]" />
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
            <th scope="col" className={`${TH} text-left`}>Uwagi dla Ergosfery</th>
            <th scope="col" className={TH}><span className="sr-only">Działania</span></th>
          </tr>
        </thead>
        <tbody>
          {wiersze.map((w, nr) => {
            const bledy = czyPusty(w) ? {} : (naFormatke(w).bledy ?? {});
            const tekstBledu = [...new Set(Object.values(bledy))].join(' ') || niezmieszczone.get(w.id);
            const td = `${tekstBledu ? '' : 'border-b border-linia'} px-0.5`;
            return [
              <tr key={w.id} className={w.id === zaznaczony ? 'bg-miarka-jasna' : ''}>
                <th scope="row" className={`${td} pr-2 text-right text-sm font-normal text-szary`}>{nr + 1}</th>
                {POLA.slice(0, 4).map(({ pole, nazwa }) => {
                  const zaDuza = niezmieszczone.has(w.id) && (pole === 'dlugosc' || pole === 'szerokosc') ? '' : undefined;
                  return (
                    <Fragment key={pole}>
                      <td className={td}>{komorka(w, nr, pole, nazwa, pole in bledy ? '' : zaDuza)}</td>
                      {pole === 'szerokosc' ? <td className={`${td} pr-2 text-right text-[17px]`} title="Grubość płyty. Zmienisz ją przyciskiem „Zmień”.">{czyPusty(w) ? '' : String(grubosc).replace('.', ',')}</td> : null}
                    </Fragment>
                  );
                })}
                <td className={td}>
                  <button type="button" aria-label={`Okleina i obrót, pozycja ${nr + 1}`} className="flex h-8 w-full items-center justify-center rounded-sm hover:bg-odpad" onClick={() => { akcje.zaznacz(w.id); setOkleinaId(w.id); }}>
                    <IkonaOkleiny krawedzie={w.krawedzie} />
                  </button>
                </td>
                <td className={td}>{komorka(w, nr, 'uwagi', 'Uwagi', undefined)}</td>
                <td className={td}>
                  <div className="flex justify-end">
                    <button type="button" aria-label={`Duplikuj pozycję ${nr + 1}`} title="Duplikuj (⌘D)" className="p-1.5 hover:bg-odpad" onClick={() => { skocz(akcje.duplikuj(w.id), 'dlugosc'); }}>
                      <svg aria-hidden="true" width="17" height="17" viewBox="0 0 17 17" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M5.500 5.500h9v9h-9zM11 3V2H2v9h1" /></svg>
                    </button>
                    <button type="button" aria-label={`Usuń pozycję ${nr + 1}`} title="Usuń" className="p-1.5 hover:bg-odpad" onClick={() => { akcje.usun(w.id); }}>
                      <svg aria-hidden="true" width="17" height="17" viewBox="0 0 17 17" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M3.500 3.500l10 10M13.500 3.500l-10 10" /></svg>
                    </button>
                  </div>
                </td>
              </tr>,
              tekstBledu ? (
                <tr key={`${w.id}-blad`}>
                  <td className="border-b border-linia" />
                  <td colSpan={8} id={`blad-${w.id}`} className="border-b border-linia px-2 pb-1.5 text-[15px] font-semibold text-blad">{tekstBledu}</td>
                </tr>
              ) : null,
            ];
          })}
        </tbody>
      </table>
      {wOkleinie ? <OknoOkleiny wiersz={wOkleinie} uslojenie={uslojenie} onZamknij={() => { setOkleinaId(null); }} /> : null}
    </>
  );
}
