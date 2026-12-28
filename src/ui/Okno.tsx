import { type ReactNode, useEffect, useRef } from 'react';

export function Okno({ tytul, onZamknij, children }: { tytul: string; onZamknij: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} aria-label={tytul} onClose={onZamknij} className="m-auto max-h-[92vh] w-[min(760px,94vw)] overflow-y-auto rounded-md border border-linia bg-tlo p-6 text-tusz">
      <div className="mb-4 flex items-start justify-between gap-4">
        <h2 className="text-2xl font-bold">{tytul}</h2>
        <button type="button" className="px-2 py-1 font-semibold underline" onClick={onZamknij}>Zamknij</button>
      </div>
      {children}
    </dialog>
  );
}
