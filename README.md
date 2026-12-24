# formatka

Aplikacja do projektowania mebli i rozkroju płyt na własny użytek: od wymiarów
mebla, przez listę formatek, do planu cięcia i zamówienia u dostawcy.

**Stan:** działa lista zleceń, rozkrój, wydruk i formularz dla Ergosfery. Po zalogowaniu zlecenia są wspólne dla dwóch osób. Postęp jest w [PLAN.md](PLAN.md).

## Co ma robić pierwsza wersja

- lista formatek z oklejaniem każdej krawędzi, wczytywaniem z wielu plików Excel i CSV naraz,
- rozkrój płyt wyłącznie cięciami od krawędzi do krawędzi, z uwzględnieniem rzazu,
  obrzynania płyty i usłojenia,
- rysunek każdej płyty, liczba płyt, wykorzystanie, metry okleiny i resztki,
- zapis zleceń, wydruk A4, eksport zamówienia do Excela i kopia zapasowa.

Później: kalkulatory szuflad i zawiasów, szafy i skosy, koszty, planer 3D.

## Założenia

- Interfejs po polsku, wymiary w milimetrach.
- Praca głównie na laptopie, także bez internetu.
- Wspólne zlecenia dla dwóch osób, bez płatności i telemetrii.

## Planowane technologie

React, TypeScript, Vite, Tailwind, Zustand, Dexie (IndexedDB), Zod, Vitest, Playwright.

## Aplikacja

https://konarskyy.github.io/formatka/. W Safari wybierz Plik, Dodaj do Docka.

## Uruchomienie lokalne

Potrzebny jest Node.js 22 lub nowszy.

```
npm install
npm test
npm run test:e2e
npm run dev
```
