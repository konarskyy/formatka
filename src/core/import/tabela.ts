import { czytajLiczbe, type Wiersz } from '../lista/wiersz';
import { type Material, MaterialSchemat } from '../model/schemat';

export const POLA_IMPORTU = ['opis', 'dlugosc', 'szerokosc', 'sztuki', 'grubosc', 'dluga1', 'dluga2', 'krotka1', 'krotka2', 'uwagi'] as const;
export type PoleImportu = (typeof POLA_IMPORTU)[number];
/** Numer kolumny (od 0) dla każdego pola albo null, gdy pola nie ma w tabeli. */
export type Mapowanie = Record<PoleImportu, number | null>;

export type DaneWiersza = Omit<Wiersz, 'id' | 'materialId'>;

export interface WynikImportu {
  /** `grubosc` to tekst z pliku albo null, gdy tabela nie ma takiej kolumny. */
  wiersze: { dane: DaneWiersza; grubosc: string | null }[];
  /** Wiersze z treścią, ale bez żadnego wymiaru i liczby sztuk. */
  pominiete: number;
  ostrzezenia: string[];
}

/** Dzieli tekst z Excela (tabulatory) albo CSV (średniki lub przecinki) na komórki. Obsługuje cudzysłowy. */
export function podzielTabele(tekst: string): string[][] {
  const t = tekst.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n');
  const sep = t.includes('\t') ? '\t' : t.includes(';') ? ';' : ',';
  const wiersze: string[][] = [];
  let komorki: string[] = [];
  let k = '';
  let wCudzyslowie = false;
  const koniecWiersza = () => { komorki.push(k.trim()); wiersze.push(komorki); komorki = []; k = ''; };
  for (let i = 0; i < t.length; i++) {
    const z = t.charAt(i);
    if (wCudzyslowie) {
      if (z !== '"') k += z;
      else if (t[i + 1] === '"') { k += '"'; i++; }
      else wCudzyslowie = false;
    } else if (z === '"' && k === '') wCudzyslowie = true;
    else if (z === sep) { komorki.push(k.trim()); k = ''; }
    else if (z === '\n') koniecWiersza();
    else k += z;
  }
  if (k !== '' || komorki.length > 0) koniecWiersza();
  return wiersze.filter((w) => w.some((x) => x !== ''));
}

const NAGLOWKI: readonly (readonly [PoleImportu, RegExp])[] = [
  ['dlugosc', /^(długość|dlugosc|dł\.?|length)/i],
  ['szerokosc', /^(szerokość|szerokosc|szer\.?|width)/i],
  ['sztuki', /^(ilość|ilosc|sztuk|szt\.?|liczba|qty)/i],
  ['grubosc', /^(grubość|grubosc|grub\.?|thickness)/i],
  ['opis', /^(opis|nazwa|element|formatka|oznaczenie)/i],
  ['uwagi', /^(cecha|uwagi)/i],
];

const PUSTE: Mapowanie = { opis: null, dlugosc: null, szerokosc: null, sztuki: null, grubosc: null, dluga1: null, dluga2: null, krotka1: null, krotka2: null, uwagi: null };

/** Zgaduje układ kolumn. `poczatek` to pierwszy wiersz z danymi. Użytkownik może poprawić mapowanie. */
export function zgadnijMapowanie(tabela: readonly (readonly string[])[]): { mapowanie: Mapowanie; poczatek: number } {
  for (const [nr, wiersz] of tabela.entries()) {
    const m: Mapowanie = { ...PUSTE };
    for (const [pole, wzor] of NAGLOWKI) {
      const kol = wiersz.findIndex((x) => wzor.test(x));
      if (kol >= 0) m[pole] = kol;
    }
    if (m.dlugosc === null || m.szerokosc === null) continue;
    const oklejanie = wiersz.findIndex((x) => /^(oklejanie|okleina|obrzeże)/i.test(x));
    if (oklejanie >= 0) Object.assign(m, { dluga1: oklejanie, dluga2: oklejanie + 1, krotka1: oklejanie + 2, krotka2: oklejanie + 3 });
    return { mapowanie: m, poczatek: nr + 1 };
  }

  const szerokosc = Math.max(0, ...tabela.map((w) => w.length));
  const kolumna = (k: number) => tabela.map((w) => w[k] ?? '').filter((x) => x !== '');
  const kolumny = Array.from({ length: szerokosc }, (_, k) => k).filter((k) => kolumna(k).length > 0);
  const liczbowe = kolumny.filter((k) => kolumna(k).every((x) => !Number.isNaN(czytajLiczbe(x))));
  const pierwsza = liczbowe[0];
  const lp = liczbowe.length >= 4 && pierwsza !== undefined && kolumna(pierwsza).every((x, i) => czytajLiczbe(x) === i + 1);
  const [dlugosc = null, szer = null, sztuki = null] = lp ? liczbowe.slice(1) : liczbowe;
  const opis = kolumny.find((k) => !liczbowe.includes(k)) ?? null;
  return { mapowanie: { ...PUSTE, opis, dlugosc, szerokosc: szer, sztuki }, poczatek: 0 };
}

/** „G” oznacza 42 / 2 w formułach formularza Ergosfery. */
const KODY: Record<string, string> = { '': '', '0': '', '1': '1', '2': '2', g: '42x2', '42x2': '42x2', '42/2': '42x2', '42x1': '42x1', '42/1': '42x1' };

export function importuj(tabela: readonly (readonly string[])[], m: Mapowanie, poczatek: number): WynikImportu {
  const wynik: WynikImportu = { wiersze: [], pominiete: 0, ostrzezenia: [] };
  for (const [i, komorki] of tabela.entries()) {
    if (i < poczatek) continue;
    const pole = (p: PoleImportu) => { const k = m[p]; return k === null ? '' : (komorki[k] ?? ''); };
    if (pole('dlugosc') === '' && pole('szerokosc') === '' && pole('sztuki') === '') { wynik.pominiete++; continue; }
    const krawedz = (p: PoleImportu): string => {
      const v = pole(p);
      const kod = KODY[v.toLowerCase().replace(/\s/g, '')];
      if (kod === undefined) wynik.ostrzezenia.push(`Pozycja ${wynik.wiersze.length + 1}: nieznany rodzaj okleiny „${v}”. Ustaw go ręcznie.`);
      return kod ?? '';
    };
    wynik.wiersze.push({
      dane: {
        opis: pole('opis'), dlugosc: pole('dlugosc'), szerokosc: pole('szerokosc'), sztuki: m.sztuki === null ? '1' : pole('sztuki'),
        obrot: true, krawedzie: [krawedz('dluga1'), krawedz('dluga2'), krawedz('krotka1'), krawedz('krotka2')], uwagi: pole('uwagi'),
      },
      grubosc: m.grubosc === null ? null : pole('grubosc'),
    });
  }
  return wynik;
}

export type WyborPlyty = { rodzaj: 'plyta'; materialId: string } | { rodzaj: 'nowa'; grubosc: number } | { rodzaj: 'brak' };

/** Nazwa mebla to nazwa pliku bez rozszerzenia. macOS zapisuje polskie litery w nazwach jako dwa znaki, stąd NFC. */
export const nazwaMebla = (nazwaPliku: string) => nazwaPliku.normalize('NFC').replace(/\.[a-z]+$/i, '').trim();

/** Np. „szafka nad umywalką: lewa strona korpusu”. Skróty pisane wielkimi literami zostają bez zmian. */
export function opisZMeblem(mebel: string, opis: string): string {
  const m = mebel.trim();
  if (m === '' || opis === '') return m || opis;
  return `${m}: ${opis.replace(/(^|, )(\p{Lu})(?=\p{Ll})/gu, (_, przed: string, litera: string) => przed + litera.toLocaleLowerCase('pl'))}`;
}

/** Element 36 mm firma skleja z dwóch płyt 18 mm (potwierdził właściciel 2026-12-24). Innych grubości nie zgadujemy. */
const SKLEJANE = { grubosc: 36, warstwa: 18, warstwy: 2 };

/** Ile sztuk z płyty o grubości `plyta` daje jeden element. `null`, gdy z tej płyty nie da się go zrobić. */
export function warstwy(element: number, plyta: number): number | null {
  if (element === plyta) return 1;
  return element === SKLEJANE.grubosc && plyta === SKLEJANE.warstwa ? SKLEJANE.warstwy : null;
}

/** Zamienia element sklejany na sztuki do wycięcia. Wymiary zostają bez naddatku (potwierdził właściciel 2026-12-24). */
export function rozwarstwij(dane: DaneWiersza, element: number, plyta: number): DaneWiersza {
  const n = warstwy(element, plyta) ?? 1;
  if (n === 1) return dane;
  const sztuki = czytajLiczbe(dane.sztuki);
  // Nieczytelna liczba sztuk zostaje na liście jako błąd do poprawienia.
  return { ...dane, opis: `${dane.opis} (${element} z ${n} × ${plyta})`.trim(), sztuki: Number.isNaN(sztuki) ? dane.sztuki : String(sztuki * n).replace('.', ',') };
}

/**
 * Dobiera płytę o tej samej grubości, a dla elementu sklejanego płytę na jego warstwy. `brak` oznacza, że musi wybrać użytkownik:
 * grubość jest nieczytelna albo pasuje kilka płyt.
 */
export function dobierzPlyte(grubosc: string | null, materialy: readonly Material[], aktywnyId: string): WyborPlyty {
  if (grubosc === null) return { rodzaj: 'plyta', materialId: aktywnyId };
  const g = czytajLiczbe(grubosc);
  if (!MaterialSchemat.shape.grubosc.safeParse(g).success) return { rodzaj: 'brak' };
  const gotowe = materialy.filter((m) => m.grubosc === g);
  const pasujace = gotowe.length > 0 ? gotowe : materialy.filter((m) => warstwy(g, m.grubosc) !== null);
  const plyta = pasujace.find((m) => m.id === aktywnyId) ?? (pasujace.length === 1 ? pasujace[0] : undefined);
  if (plyta) return { rodzaj: 'plyta', materialId: plyta.id };
  return pasujace.length === 0 ? { rodzaj: 'nowa', grubosc: g === SKLEJANE.grubosc ? SKLEJANE.warstwa : g } : { rodzaj: 'brak' };
}
