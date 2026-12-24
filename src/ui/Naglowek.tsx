import type { ReactNode } from 'react';

export function Naglowek({ children }: { children?: ReactNode }) {
  return (
    <header className="flex min-h-13 flex-none items-center gap-7 bg-miarka px-6">
      <a href="#/" className="text-[22px] font-bold">Formatka</a>
      <a href="#/" className="font-semibold underline underline-offset-4">Zlecenia</a>
      <span className="ml-auto text-right text-[15px] font-semibold">{children}</span>
    </header>
  );
}
