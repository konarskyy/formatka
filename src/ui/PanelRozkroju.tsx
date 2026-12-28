import { useState } from 'react';
import { kolejnoscCiec } from '../core/rozkroj/ciecia';
import type { RozkrojMaterialu } from '../core/rozkroj/rozkroj';
import { akcje } from '../store/zlecenie';
import { liczba, odmien, wymiar } from './format';
import { Ikona } from './Ikona';
import { RysunekPlyty } from './RysunekPlyty';

function Liczba({ wartosc, opis }: { wartosc: string; opis: string }) {
  return <div className="flex flex-col"><span className="text-[12.5px] text-szary">{opis}</span><strong className="text-[19px] leading-tight font-semibold tracking-[-0.01em] whitespace-nowrap">{wartosc}</strong></div>;
}

interface Props {
  rozkroj: RozkrojMaterialu | undefined;
  okleina: ReadonlyMap<string, number>;
  numery: ReadonlyMap<string, number>;
  zaznaczony: string | null;
  bledneWiersze: number;
  liczy: boolean;
  blad: string | null;
}

export function PanelRozkroju({ rozkroj, okleina, numery, zaznaczony, bledneWiersze, liczy, blad }: Props) {
  const [wybrany, setWybrany] = useState(0);
  const [ciecia, setCiecia] = useState(false);
  const arkusze = rozkroj?.arkusze ?? [];
  const nr = Math.min(wybrany, Math.max(0, arkusze.length - 1));
  const arkusz = arkusze[nr];
  const brak = rozkroj?.niezmieszczone.reduce((s, n) => s + n.sztuki, 0) ?? 0;
  const zakladka = (aktywna: boolean) => `h-7.5 px-2.5 text-[13px] font-medium whitespace-nowrap rounded-md ${aktywna ? 'bg-wybrane text-tusz' : 'text-szary hover:text-tusz'}`;
  return (
    <section aria-label="Rozkrój" aria-busy={liczy} className="flex min-w-0 flex-col gap-3.5 overflow-y-auto px-5 py-3.5">
      {blad ? <p role="alert" className="font-semibold text-blad">Nie pokazuję rozkroju, bo nie przeszedł kontroli. {blad}</p> : null}
      {brak > 0 ? <p role="alert" className="rounded-md border border-blad/30 bg-blad/8 px-3 py-2 font-medium text-blad">Nie mieści się: {brak} {odmien(brak, 'sztuka', 'sztuki', 'sztuk')}. Powód jest przy pozycji na liście.</p> : null}
      {bledneWiersze > 0 ? <p role="alert" className="font-semibold text-blad">Rozkrój nie obejmuje {bledneWiersze} {odmien(bledneWiersze, 'pozycji', 'pozycji', 'pozycji')} z błędem.</p> : null}
      {rozkroj && arkusz ? (
        <>
          <div className="flex flex-wrap gap-x-7 gap-y-2">
            <Liczba wartosc={`${rozkroj.liczbaPlyt} ${odmien(rozkroj.liczbaPlyt, 'płyta', 'płyty', 'płyt')}`} opis="Do kupienia" />
            <Liczba wartosc={`${liczba(rozkroj.wykorzystanie * 100, 1)}%`} opis="Wykorzystanie" />
            <Liczba wartosc={`${liczba(rozkroj.dlugoscCieciaMb, 1)} m`} opis="Cięcie" />
            {[...okleina].map(([rodzaj, m]) => <Liczba key={rodzaj} wartosc={`${liczba(m, 1)} m`} opis={`Okleina ${rodzaj}`} />)}
          </div>
          <div className="flex flex-wrap items-center gap-1">
            {arkusze.map((a, i) => {
              const uzyte = a.sztuki.reduce((s, p) => s + p.w * p.h, 0) / (a.arkusz.dlugosc * a.arkusz.szerokosc);
              return (
                <button key={i} type="button" aria-pressed={i === nr} className={zakladka(i === nr)} onClick={() => { setWybrany(i); }}>
                  {a.arkusz.rodzaj === 'resztka' ? 'Resztka' : 'Płyta'} {i + 1} · {liczba(uzyte * 100, 0)}%
                </button>
              );
            })}
            <button type="button" aria-pressed={ciecia} className={`${zakladka(ciecia)} ml-auto inline-flex items-center gap-1.5`} onClick={() => { setCiecia(!ciecia); }}><Ikona nazwa="lista" />Kolejność cięć</button>
          </div>
          {ciecia ? (
            <ol className="list-decimal columns-2 gap-8 pl-7 text-[15px]">
              {kolejnoscCiec(arkusz).map((c, i) => (
                <li key={i} className="border-b border-linia py-1">
                  {c.rodzaj === 'obrzynanie' ? 'Obrzynanie' : c.kierunek === 'wzdluz' ? 'Wzdłuż' : 'W poprzek'}, <strong>{wymiar(c.pozycja)}</strong> od {c.kierunek === 'wzdluz' ? 'góry' : 'lewej'}, długość {wymiar(c.dlugosc)}
                </li>
              ))}
            </ol>
          ) : (
            <RysunekPlyty arkusz={arkusz} nr={nr + 1} numery={numery} zaznaczony={zaznaczony} onZaznacz={akcje.zaznacz} />
          )}
        </>
      ) : brak === 0 && !blad ? (
        <p className="m-auto max-w-sm py-16 text-center text-[15px] text-szary">{liczy && numery.size > 0 ? 'Liczę rozkrój…' : 'Wpisz pierwszą formatkę albo wczytaj listę z pliku Excel. Rozkrój pojawi się tutaj.'}</p>
      ) : null}
    </section>
  );
}
