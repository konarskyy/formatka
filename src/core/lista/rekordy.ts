import { z } from 'zod';
import { type Zlecenie, TrescSchemat } from './zlecenie';
import type { Zestaw } from './artykuly';
import { uzupelnijPlyty } from './kody';
import type { Wiersz } from './wiersz';

/**
 * Zapis zlecenia w bazie: nagłówek i osobny rekord na każdą pozycję. Dzięki temu zmiany dwóch osób w różnych
 * pozycjach łączą się, a nie nadpisują. Pola nie mogą być tablicami, bo serwer Dexie Cloud uznaje tablicę
 * za zmienioną przy każdej zmianie rekordu i odrzuca wtedy starszą zmianę drugiej osoby.
 */
export interface Naglowek {
  id: string;
  nazwa: string;
  /** JSON. */
  materialy: string;
  /** JSON. */
  resztki: string;
  /** JSON. */
  ustawienia: string;
  utworzono: string;
  zmieniono: string;
  /**
   * Artykuły jednego mebla, JSON. Każdy mebel ma osobne pole, więc meble dodane jednocześnie przez dwie osoby się łączą.
   * Osobna tabela zatrzymałaby synchronizację na komputerze ze starszą wersją aplikacji. Pusty tekst to mebel usunięty.
   */
  [artykuly: `artykuly_${string}`]: string;
}

export interface Pozycja {
  id: string;
  zlecenieId: string;
  /** Kolejność na liście. Ułamki pozwalają wstawić pozycję bez zmiany sąsiednich. */
  lp: number;
  materialId: string;
  opis: string;
  dlugosc: string;
  szerokosc: string;
  sztuki: string;
  obrot: boolean;
  /** Cztery rodzaje okleiny rozdzielone znakiem „|”. */
  krawedzie: string;
  uwagi: string;
}

type PoleArtykulow = `artykuly_${string}`;
export type TrescNaglowka = Pick<Naglowek, 'nazwa' | 'materialy' | 'resztki' | 'ustawienia' | PoleArtykulow>;
const POLA_NAGLOWKA = ['nazwa', 'materialy', 'resztki', 'ustawienia'] as const;
const POLA_WIERSZA = ['materialId', 'opis', 'dlugosc', 'szerokosc', 'sztuki', 'obrot', 'krawedzie', 'uwagi'] as const;

const kolejno = (a: Pozycja, b: Pozycja) => a.lp - b.lp || (a.id < b.id ? -1 : 1);

export function trescNaglowka(z: Zlecenie): TrescNaglowka {
  return {
    nazwa: z.nazwa, materialy: JSON.stringify(z.materialy), resztki: JSON.stringify(z.resztki), ustawienia: JSON.stringify(z.ustawienia),
    // Stała kolejność pól: inny tekst wyglądałby jak zmiana drugiej osoby i kasował historię cofania.
    ...Object.fromEntries(z.artykuly.map(({ id, mebel, artykuly }) => [`artykuly_${id}`, JSON.stringify({ id, mebel, artykuly })])),
  };
}

const polaWiersza = (w: Wiersz) => ({
  materialId: w.materialId, opis: w.opis, dlugosc: w.dlugosc, szerokosc: w.szerokosc, sztuki: w.sztuki, obrot: w.obrot, krawedzie: w.krawedzie.join('|'), uwagi: w.uwagi,
});

/** Zamienia wiersze na rekordy. Pozycje już zapisane zachowują swoje `lp`, nowe trafiają pomiędzy sąsiadów. */
export function naPozycje(zlecenieId: string, wiersze: readonly Wiersz[], zapisane: readonly Pozycja[]): Pozycja[] {
  const stareLp = new Map(zapisane.map((p) => [p.id, p.lp]));
  const lp: (number | undefined)[] = [];
  let ostatnie = 0;
  for (const w of wiersze) {
    const l = stareLp.get(w.id);
    if (l !== undefined && l > ostatnie) { lp.push(l); ostatnie = l; } else lp.push(undefined);
  }
  let poprzednie = 0;
  return wiersze.map((w, i) => {
    let wartosc = lp[i];
    if (wartosc === undefined) {
      const doNastepnego = lp.slice(i).findIndex((x) => x !== undefined);
      const nastepne = doNastepnego < 0 ? undefined : lp[i + doNastepnego];
      wartosc = nastepne === undefined ? Math.floor(poprzednie) + 1 : poprzednie + (nastepne - poprzednie) / (doNastepnego + 1);
    }
    poprzednie = wartosc;
    return { id: w.id, zlecenieId, lp: wartosc, ...polaWiersza(w) };
  });
}

const zJson = z.string().transform((t, ctx): unknown => {
  try { return JSON.parse(t); } catch { ctx.addIssue('Uszkodzony zapis.'); return z.NEVER; }
});
const NaglowekSchemat = z.object({ nazwa: z.string(), materialy: zJson, resztki: zJson, ustawienia: zJson });

const polaArtykulow = (n: TrescNaglowka) => Object.keys(n).filter((p): p is PoleArtykulow => p.startsWith('artykuly_'));
const wedlugMebla = (a: Zestaw, b: Zestaw) => String(a.mebel).localeCompare(String(b.mebel), 'pl') || (a.id < b.id ? -1 : 1);

/** Składa zlecenie z rekordów. Zwraca null, gdy zapis jest uszkodzony. */
export function zRekordow(n: TrescNaglowka, pozycje: readonly Pozycja[]): Zlecenie | null {
  const naglowek = NaglowekSchemat.safeParse(n);
  if (!naglowek.success) return null;
  const artykuly = z.array(zJson).safeParse(polaArtykulow(n).filter((p) => n[p] !== '').map((p) => n[p]));
  if (!artykuly.success) return null;
  const wynik = TrescSchemat.safeParse({ ...naglowek.data, artykuly: (artykuly.data as Zestaw[]).sort(wedlugMebla), wiersze: [...pozycje].sort(kolejno).map((p) => ({ ...p, krawedzie: p.krawedzie.split('|') })) });
  return wynik.success ? uzupelnijPlyty(wynik.data) : null;
}

/**
 * Łączy zmiany z ekranu ze zmianami z bazy. `wspolne` to stan, od którego zaczęły się obie zmiany.
 * Gdy obie osoby zmieniły to samo pole, zostaje wartość z ekranu. Pozycja zmieniona na ekranie wraca, nawet jeśli
 * druga osoba ją usunęła, bo zgubiona formatka jest gorsza niż zbędna.
 */
export function polacz(wspolne: Zlecenie, ekran: Zlecenie, baza: Zlecenie): Zlecenie {
  const rozne = (a: unknown, b: unknown) => JSON.stringify(a) !== JSON.stringify(b);
  const pole = <K extends keyof Zlecenie>(k: K): Zlecenie[K] => (rozne(wspolne[k], ekran[k]) ? ekran[k] : baza[k]);
  const po = (l: readonly Wiersz[]) => new Map(l.map((w) => [w.id, w]));
  const [stare, moje, cudze] = [po(wspolne.wiersze), po(ekran.wiersze), po(baza.wiersze)];

  const polaczWiersz = (s: Wiersz | undefined, m: Wiersz, c: Wiersz): Wiersz => {
    if (!s) return m;
    const w = { ...c };
    for (const p of POLA_WIERSZA) if (rozne(s[p], m[p])) Object.assign(w, { [p]: m[p] });
    return w;
  };
  // Kolejność z ekranu, a nowe pozycje drugiej osoby za tą samą pozycją, za którą stoją w bazie.
  const wiersze = ekran.wiersze.flatMap((m) => {
    const c = cudze.get(m.id);
    if (c) return [polaczWiersz(stare.get(m.id), m, c)];
    const s = stare.get(m.id);
    return !s || POLA_WIERSZA.some((p) => rozne(s[p], m[p])) ? [m] : [];
  });
  for (const [i, c] of baza.wiersze.entries()) {
    if (stare.has(c.id) || moje.has(c.id)) continue;
    const poprzedni = baza.wiersze[i - 1];
    const nr = poprzedni ? wiersze.findIndex((w) => w.id === poprzedni.id) : -1;
    wiersze.splice(poprzedni && nr < 0 ? wiersze.length : nr + 1, 0, c);
  }
  // Zestaw artykułów się nie zmienia, można go tylko dodać albo usunąć.
  const maja = (l: readonly Zestaw[]) => new Set(l.map((a) => a.id));
  const [byly, naEkranie, wBazie] = [maja(wspolne.artykuly), maja(ekran.artykuly), maja(baza.artykuly)];
  const artykuly = [
    ...baza.artykuly.filter((a) => naEkranie.has(a.id) || !byly.has(a.id)),
    ...ekran.artykuly.filter((a) => !wBazie.has(a.id) && !byly.has(a.id)),
  ].sort(wedlugMebla);
  // Płyta usunięta przez jedną osobę wraca, jeśli druga ma na niej formatki.
  const materialy = pole('materialy');
  const uzyte = new Set(wiersze.map((w) => w.materialId));
  const zgubione = [...new Map([...baza.materialy, ...ekran.materialy].map((m) => [m.id, m])).values()].filter((m) => uzyte.has(m.id) && !materialy.some((x) => x.id === m.id));
  return { nazwa: pole('nazwa'), materialy: [...materialy, ...zgubione], resztki: pole('resztki'), ustawienia: pole('ustawienia'), artykuly, wiersze };
}

/** Pola, które trzeba zmienić w istniejącym rekordzie. */
export function roznicaPozycji(stara: Pozycja, nowa: Pozycja): Partial<Pozycja> {
  return Object.fromEntries((['lp', ...POLA_WIERSZA] as const).filter((p) => stara[p] !== nowa[p]).map((p) => [p, nowa[p]]));
}
export function roznicaNaglowka(stary: TrescNaglowka, nowy: TrescNaglowka): Partial<TrescNaglowka> {
  const pola = new Set([...POLA_NAGLOWKA, ...polaArtykulow(stary), ...polaArtykulow(nowy)]);
  return Object.fromEntries([...pola].filter((p) => stary[p] !== nowy[p]).map((p) => [p, nowy[p] ?? '']));
}
