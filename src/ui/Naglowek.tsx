import type { ReactNode } from 'react';
import { PrzelacznikMotywu } from './PrzelacznikMotywu';

export function Naglowek({ children, kalkulatory = '#/kalkulatory' }: { children?: ReactNode; kalkulatory?: string }) {
  return (
    <header className="flex min-h-13 flex-none flex-wrap items-center gap-x-7 gap-y-1 border-b-4 border-miarka bg-naglowek px-6 py-1">
      <a href="#/" className="text-[22px] font-bold">Formatka</a>
      <a href="#/" className="font-semibold underline underline-offset-4">Zlecenia</a>
      <a href={kalkulatory} className="font-semibold underline underline-offset-4">Kalkulatory</a>
      <span className="ml-auto text-right text-[15px] font-semibold">{children}</span>
      <PrzelacznikMotywu />
    </header>
  );
}
