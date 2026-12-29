# Formatka

Aplikacja do rozkroju płyt meblowych na własny użytek firmy (dwie osoby, MacBook Air).
Plan i postęp: `PLAN.md`.

## Polecenia

- `npm test`: testy (Vitest)
- `npm run lint`: ESLint
- `npm run build`: sprawdzenie typów i budowanie
- `npm run test:e2e`: testy w przeglądarce (Playwright)
- `npm run dev`: podgląd lokalny

Po każdej części uruchom wszystkie cztery pierwsze.

## Zasady

- Interfejs, nazwy domenowe w kodzie i komentarze po polsku (w kodzie bez polskich znaków). Wymiary w mm.
- `src/core` to czyste funkcje bez Reacta, bazy i `Math.random`. Pilnuje tego ESLint.
- W obliczeniach wymiary są liczbami całkowitymi w setnych częściach mm (`model/jednostki.ts`), bo wymiary wpisuje się z dokładnością do dwóch miejsc po przecinku.
- Błędny wymiar to zmarnowana płyta. Nie zgaduj wzorów, luzów ani danych okuć. Każdy wzór ma opis, źródło albo „do potwierdzenia” i test.
- Kolejny etap zaczynaj dopiero po zgodzie właściciela.
- Repozytorium jest publiczne: żadnych danych klientów, telefonów, adresów e-mail ani prawdziwych formularzy.

## Ustalenia

- Długość formatki biegnie wzdłuż usłojenia i może być mniejsza od szerokości. Nie zamieniaj tych wymiarów.
- Na liście są wymiary gotowe, po oklejeniu. Odejmowanie okleiny jest ustawieniem, domyślnie wyłączonym.
- Płyty tnie Ergosfera. Głównym plikiem wyjściowym jest jej formularz Excel, jeden na materiał.
- Lista formatek przychodzi z pliku .xlsx, z zakładki „Lista rozkrojów skumulowany” (`core/import/xlsx.ts`). Bywają w niej różne grubości, więc każda pozycja trafia na płytę o swojej grubości, nigdy na inną. Wyjątek: element 36 mm jest sklejany, więc wchodzi jako dwie sztuki z płyty 18 mm (bez naddatku, potwierdzone przez właściciela 2026-12-24).
- Z tych samych plików zakładka „Wykaz artykułów skumulowany” daje listę okuć. Sumuje się po „Nr ident.” (`core/lista/artykuly.ts`), a numery są tekstem, bo zaczynają się od zera. W bazie każdy mebel to osobne pole `artykuly_<id>` w rekordzie zlecenia.
- Opis formatki z pliku .xlsx zaczyna się od nazwy mebla, czyli nazwy pliku: „szafka nad umywalką: lewa strona korpusu”.
- Zlecenia są wspólne dla obu osób, więc zapis ma działać offline i synchronizować się przez serwer. Dostęp do danych tylko przez `src/db`.
- TypeScript 6.0, bo `typescript-eslint` nie obsługuje jeszcze wersji 7.

## Rozkrój

- `ukladanie.ts` układa sztuki w podanej kolejności i buduje drzewo cięć gilotynowych.
- `szukanie.ts` porównuje strategie i poprawia układ stałą liczbą prób z ustalonym ziarnem, nigdy z limitem czasu. Kryteria: najmniej nieułożonych, najmniej nowych płyt, największa resztka, najkrótsze cięcie.
- `kontrola.ts` sprawdza wynik niezależnie od algorytmu. Nie używaj w niej funkcji układających. Układ z błędem kończy się wyjątkiem, nie rysunkiem.
- Formatka, której nie da się ułożyć, trafia do `niezmieszczone` z powodem. Nigdy jej nie pomijaj.

## Zapis i zamówienie

- Synchronizacja idzie przez Dexie Cloud. Klucz `dexie-cloud.key` jest tajny i nie trafia do repozytorium. Testy blokują połączenia z bazą.
- W bazie każda pozycja listy jest osobnym rekordem (`core/lista/rekordy.ts`), a pola rekordów nie mogą być tablicami. Serwer uznaje tablicę za zmienioną przy każdej zmianie rekordu i odrzuca wtedy zmianę zrobioną offline na drugim komputerze (sprawdzone 2026-12-24).
- `src/db/zlecenia.ts` zapisuje automatycznie tylko zmienione pola, a zmiany z bazy łączy z ekranem przez `polacz`. Kopia zapasowa nigdy nie nadpisuje zleceń z listy.
- `src/szablony/ergosfera.xlsx` to pusty formularz bez danych firmy: 120 pozycji, poprawione formuły, wymiary w formacie `General` (format `0` ukrywał ułamki). `eksport/ergosfera.ts` wpisuje wartości prosto do XML, a testy czytają plik przez ExcelJS.
- W formularzu wzór płyty (np. „Egger W960 SM”) trafia do C13 i, gdy pole obrzeża jest puste, także do C14. Zamówienie bierze go z kodów na liście formatek, a pyta tylko o formatki bez kodu (właściciel, 2026-12-29). Bez wzoru płyty zamówienia nie da się zapisać (`core/model/nazwaPlyty.ts`).
- Cechy elementu (frez na plecy, nawierty na puszki, rząd otworów, frez na listwę LED, inne) wybiera się w oknie zamówienia. Są zapisane jako tekst w `uwagi` i trafiają do kolumny K (`core/lista/cechy.ts`). Tekst nierozpoznany zostaje jako „inne”.
- Formatki jednej grubości są na wspólnej liście, a każda ma w wierszu kod płyty, np. W960 albo W1100PM (właściciel, 2026-12-29). Kod i grubość to osobna płyta w zleceniu, więc każdy kod ma własny rozkrój i własny plik Excel (`core/lista/kody.ts`, `ui/KodPlyty.tsx`). O usłojenie nowego kodu program pyta, nigdy go nie zakłada.
- Lista płyt jest w bazie jednym polem. Id płyty dodanej kodem zawiera jej dane, żeby `uzupelnijPlyty` mogło ją odtworzyć, gdy zginie przy jednoczesnej zmianie dwóch osób. Nie zmieniaj tego formatu.
- Zamówienia z błędem, za dużą formatką albo bez potwierdzenia wymiarów nie da się zapisać.

## Kalkulatory

- `core/kalkulatory`: wzory okuć są z katalogu i kart Bluma, numer strony jest przy danych (`systemySzuflad.ts`, `zawiasy.ts`). LEGRABOX sprawdzony z rysunkiem produkcyjnym właściciela.
- Wartości zależnych od warsztatu lub okucia (luz dna, głębokość rowka, otwór podpórki, miejsce na prowadnicę boczną) nie podpowiadaj jako gotowych. Pole zostaje puste, a wpis pamięta przeglądarka.
- Usłojenie dna i ścianki tylnej szuflady biegnie od lewej do prawej, a felc 38 mm w dnie LEGRABOX wykonuje Ergosfera (potwierdzone przez właściciela 2026-12-28).
- Tył szuflady systemowej i dno są tylko z płyty 16 mm. Dla innej grubości Blum nie podaje wymiarów.
- `wiercenia.ts` układa otwory i szuka kolizji. Plan z kolizją nie ma rysunku ani PDF. Podgląd i PDF powstają z tych samych elementów (`rysunekWiercen.ts`).
- Adres `#/zlecenie/<id>/kalkulatory` pozwala dodać szuflady do zlecenia, `#/kalkulatory` tylko liczy.
- `src/szablony/barlow-*.ttf` to czcionka Barlow (licencja OFL) okrojona do polskich znaków, na potrzeby PDF.

## Strona

- Push na `main` uruchamia testy i publikuje aplikację na https://konarskyy.github.io/formatka/ (`.github/workflows/strona.yml`).
- Nowy adres aplikacji trzeba dopuścić w bazie: `npx dexie-cloud whitelist <adres>`.
- Aplikacja działa offline przez service workera. Nowa wersja włącza się sama na liście zleceń, a w otwartym zleceniu czeka na kliknięcie „Odśwież” (`ui/NowaWersja.tsx`). Datę wersji widać na dole listy zleceń.

## Motyw

- Wygląd wybrał właściciel 2026-12-28: jasny pasek boczny, jeden zielony akcent, cienkie linie, czcionka Inter. Bez grubych czarnych ramek, podkreślonych linków i dużych kolorowych pól. Kolor ma coś znaczyć: akcent to główny przycisk, zaznaczenie i okleina, czerwony to błąd.
- Kolory są tylko w zmiennych w `src/index.css`: jasne w `@theme`, ciemne w bloku `data-motyw='ciemny'`. W komponentach nie używaj `white`, `black` ani kolorów wpisanych na stałe. Napis na `akcent` ma kolor `na-akcencie`.
- Przyciski mają klasy `przycisk`, `przycisk-glowny` (jeden na widok) i `przycisk-cichy`, linki `odnosnik`, podpisy pól `etykieta`, a ikony są w `ui/Ikona.tsx`. Treść obok paska bocznego ma klasę `strona`. Poniżej 1024 px pasek jest u góry.
- W pasku bocznym wybiera się płytę do rysunku. Kliknięcie formatki przełącza rysunek na jej kod. Pola wymiarów muszą zmieścić „2170,25” bez ucięcia, pilnuje tego test.
- Podgląd wierceń ma czcionkę Barlow, tę samą co PDF.
- Wybór (jasny, jak w systemie, ciemny) pamięta przeglądarka, domyślnie idzie za systemem (`ui/motyw.ts`). Skrypt w `index.html` ustawia motyw przed pierwszym rysowaniem.
- Wydruk i PDF są zawsze jasne.
