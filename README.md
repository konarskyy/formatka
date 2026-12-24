# formatka

Aplikacja do projektowania mebli i rozkroju płyt na własny użytek: od wymiarów
mebla, przez listę formatek, do planu cięcia i zamówienia u dostawcy.

**Stan:** planowanie. Kodu aplikacji jeszcze nie ma.

## Co ma robić pierwsza wersja

- lista formatek z oklejaniem każdej krawędzi, wklejaniem z Excela i importem CSV,
- rozkrój płyt wyłącznie cięciami od krawędzi do krawędzi, z uwzględnieniem rzazu,
  obrzynania płyty i usłojenia,
- rysunek każdej płyty, liczba płyt, wykorzystanie, metry okleiny i resztki,
- zapis zleceń, wydruk A4, eksport zamówienia do Excela i kopia zapasowa.

Później: kalkulatory szuflad i zawiasów, szafy i skosy, koszty, planer 3D.

## Założenia

- Interfejs po polsku, wymiary w milimetrach.
- Praca głównie na laptopie, także bez internetu.
- Bez kont, płatności i telemetrii.

## Planowane technologie

React, TypeScript, Vite, Tailwind, Zustand, Dexie (IndexedDB), Zod, Vitest, Playwright.
