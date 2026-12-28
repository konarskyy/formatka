import { type Motyw, ustawMotyw, useMotyw } from './motyw';

const MOTYWY: { id: Motyw; nazwa: string; ikona: string; przesuniecie: string }[] = [
  { id: 'jasny', nazwa: 'Motyw jasny', ikona: 'M9 5.5a3.5 3.5 0 100 7 3.5 3.5 0 000-7zM9 1v1.5M9 15.5V17M1 9h1.5M15.5 9H17M3.3 3.3l1.1 1.1M13.6 13.6l1.1 1.1M3.3 14.7l1.1-1.1M13.6 4.4l1.1-1.1', przesuniecie: 'translate-x-0' },
  { id: 'systemowy', nazwa: 'Motyw jak w systemie', ikona: 'M3.5 3.5h11v8h-11zM1 14.5h16', przesuniecie: 'translate-x-8' },
  { id: 'ciemny', nazwa: 'Motyw ciemny', ikona: 'M15 11A6.5 6.5 0 017 3a6.5 6.5 0 108 8z', przesuniecie: 'translate-x-16' },
];

/** Suwak z trzema położeniami. Pod spodem są zwykłe pola wyboru, więc działają też strzałki na klawiaturze. */
export function PrzelacznikMotywu() {
  const motyw = useMotyw();
  return (
    <fieldset className="relative flex w-fit flex-none rounded-md border border-ramka has-focus-visible:outline-3 has-focus-visible:outline-offset-1 has-focus-visible:outline-link">
      <legend className="sr-only">Motyw</legend>
      <span aria-hidden="true" className={`absolute inset-y-0 left-0 w-8 rounded-[5px] bg-wybrane transition-transform motion-reduce:transition-none ${MOTYWY.find((m) => m.id === motyw)?.przesuniecie ?? ''}`} />
      {MOTYWY.map(({ id, nazwa, ikona }) => (
        <label key={id} title={nazwa} className={`relative flex h-6.5 w-8 cursor-pointer items-center justify-center ${id === motyw ? 'text-tusz' : 'text-szary'}`}>
          <input type="radio" name="motyw" aria-label={nazwa} checked={id === motyw} onChange={() => { ustawMotyw(id); }} className="absolute inset-0 cursor-pointer appearance-none rounded-full outline-none" />
          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="pointer-events-none"><path d={ikona} /></svg>
        </label>
      ))}
    </fieldset>
  );
}
