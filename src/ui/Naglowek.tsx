import type { ReactNode } from 'react';

export function Naglowek({ children, kalkulatory = '#/kalkulatory' }: { children?: ReactNode; kalkulatory?: string }) {
  return (
    <header className="flex min-h-13 flex-none flex-wrap items-center gap-x-7 bg-miarka px-6">
      <a href="#/" className="text-[22px] font-bold">Formatka</a>
      <a href="#/" className="font-semibold underline underline-offset-4">Zlecenia</a>
      <a href={kalkulatory} className="font-semibold underline underline-offset-4">Kalkulatory</a>
      <span className="ml-auto text-right text-[15px] font-semibold">{children}</span>
    </header>
  );
}
