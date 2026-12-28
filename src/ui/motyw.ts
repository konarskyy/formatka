import { useSyncExternalStore } from 'react';

export type Motyw = 'jasny' | 'systemowy' | 'ciemny';

/** Ten sam klucz i te same wartości czyta skrypt w index.html, który ustawia motyw przed pierwszym rysowaniem. */
const KLUCZ = 'motyw';
const ciemnySystem = window.matchMedia('(prefers-color-scheme: dark)');
const sluchacze = new Set<() => void>();

function odczytaj(): Motyw {
  try {
    const zapis = localStorage.getItem(KLUCZ);
    return zapis === 'jasny' || zapis === 'ciemny' ? zapis : 'systemowy';
  } catch {
    return 'systemowy';
  }
}

let motyw = odczytaj();

function zastosuj() {
  document.documentElement.dataset['motyw'] = motyw === 'ciemny' || (motyw === 'systemowy' && ciemnySystem.matches) ? 'ciemny' : 'jasny';
  // Pasek okna zainstalowanej aplikacji ma kolor paska bocznego.
  const naglowek = getComputedStyle(document.documentElement).getPropertyValue('--color-pasek').trim();
  if (naglowek) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', naglowek);
}

function zmien(nowy: Motyw) {
  motyw = nowy;
  zastosuj();
  sluchacze.forEach((f) => { f(); });
}

/** Wybór zostaje na tym komputerze i nie trafia do wspólnych zleceń. */
export function ustawMotyw(nowy: Motyw) {
  try { localStorage.setItem(KLUCZ, nowy); } catch { /* Bez pamięci przeglądarki motyw działa do zamknięcia strony. */ }
  zmien(nowy);
}

/** Ustawia motyw i pilnuje zmian w systemie oraz w drugim oknie aplikacji. */
export function pilnujMotywu() {
  zastosuj();
  ciemnySystem.addEventListener('change', zastosuj);
  window.addEventListener('storage', (e) => { if (e.key === KLUCZ || e.key === null) zmien(odczytaj()); });
}

const sluchaj = (f: () => void) => {
  sluchacze.add(f);
  return () => { sluchacze.delete(f); };
};

export const useMotyw = () => useSyncExternalStore(sluchaj, () => motyw);
