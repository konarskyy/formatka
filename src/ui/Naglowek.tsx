import type { ReactNode } from 'react';
import { Ikona } from './Ikona';
import { PrzelacznikMotywu } from './PrzelacznikMotywu';

interface Props {
  /** Stan zapisu. */
  children?: ReactNode;
  kalkulatory?: string;
  aktywne?: 'zlecenia' | 'kalkulatory';
  /** Płyty otwartego zlecenia. */
  plyty?: ReactNode;
  /** Zapis się nie udał. */
  problem?: boolean;
}

/** Pasek boczny, a na wąskim ekranie pasek u góry. Treść obok niego ma klasę `strona`. */
export function Naglowek({ children, kalkulatory = '#/kalkulatory', aktywne, plyty, problem = false }: Props) {
  return (
    <header className="flex flex-none flex-wrap items-center gap-x-3 gap-y-2 border-b border-linia bg-pasek px-3 py-2.5 text-[13.5px] lg:fixed lg:inset-y-0 lg:left-0 lg:z-20 lg:w-[212px] lg:flex-col lg:flex-nowrap lg:items-stretch lg:gap-y-5 lg:border-r lg:border-b-0 lg:py-3.5 print:hidden">
      <a href="#/" className="flex items-center gap-2.5 px-1.5 text-[15px] font-semibold tracking-[-0.01em]">
        <svg aria-hidden="true" width="22" height="22" viewBox="0 0 22 22"><rect width="22" height="22" rx="5" className="fill-akcent" /><path d="M5 5h7v7H5zM13.500 5H17v12h-3.500zM5 13.500h7V17H5z" className="fill-na-akcencie" /></svg>Formatka
      </a>
      <nav aria-label="Główne" className="order-1 flex w-full gap-0.5 lg:order-none lg:flex-col">
        <a href="#/" aria-current={aktywne === 'zlecenia' ? 'page' : undefined} className="nawigacja"><Ikona nazwa="lista" />Zlecenia</a>
        <a href={kalkulatory} aria-current={aktywne === 'kalkulatory' ? 'page' : undefined} className="nawigacja"><Ikona nazwa="kalkulator" />Kalkulatory</a>
      </nav>
      {plyty ? <div className="order-2 w-full lg:order-none lg:flex lg:min-h-0 lg:flex-col">{plyty}</div> : null}
      <div className="ml-auto flex flex-row-reverse items-center gap-3 max-lg:max-w-60 lg:mt-auto lg:ml-0 lg:flex-col lg:items-start lg:px-1.5">
        <PrzelacznikMotywu />
        {children ? <span className={`flex items-baseline gap-2 text-[12.5px] ${problem ? 'font-medium text-blad' : 'text-szary'}`}><span aria-hidden="true" className={`size-1.5 flex-none -translate-y-px rounded-full ${problem ? 'bg-blad' : 'bg-zapisane'}`} />{children}</span> : null}
      </div>
    </header>
  );
}
