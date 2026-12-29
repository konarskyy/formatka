import { nazwaTymczasowa, wzorPlyty } from '../model/nazwaPlyty';
import { type Material, MaterialSchemat, PLYTA_DOMYSLNA } from '../model/schemat';
import { czyPusty, type Wiersz } from './wiersz';
import type { Zlecenie } from './zlecenie';

/**
 * Formatki jednej grubości są na wspólnej liście, a każda ma kod swojej płyty, np. „W960” albo „W1100PM”.
 * Kod i grubość to osobna płyta w zleceniu, więc rozkrój i formularz powstają osobno dla każdego kodu.
 */
export function listaGrubosci(z: Pick<Zlecenie, 'materialy' | 'wiersze'>, grubosc: number): Wiersz[] {
  const plyty = new Set(z.materialy.filter((m) => m.grubosc === grubosc).map((m) => m.id));
  return z.wiersze.filter((w) => plyty.has(w.materialId));
}

/** Numer pozycji na liście jej grubości. Ten sam jest na rysunku, wydruku i w oknie zamówienia. */
export function numeryPozycji(z: Pick<Zlecenie, 'materialy' | 'wiersze'>): Map<string, number> {
  return new Map([...new Set(z.materialy.map((m) => m.grubosc))].flatMap((g) => listaGrubosci(z, g).map((w, i) => [w.id, i + 1] as const)));
}

const klucz = (kod: string) => kod.trim().replace(/\s+/g, ' ').toLocaleUpperCase('pl');

/** Płyta o tej grubości i tym kodzie. Wielkość liter nie ma znaczenia. */
export function znajdzKod(materialy: readonly Material[], grubosc: number, kod: string): Material | undefined {
  return materialy.find((m) => m.grubosc === grubosc && klucz(wzorPlyty(m)) === klucz(kod));
}

const PRZEDROSTEK = 'kod';

/**
 * Nowa płyta dla kodu. Format przejmuje z płyty, na której formatka była dotąd.
 * Identyfikator zawiera wszystkie dane płyty: lista płyt jest w bazie jednym polem, więc gdy dwie osoby dodadzą kody
 * jednocześnie, jedna płyta z niej wypada. `uzupelnijPlyty` odtwarza ją wtedy z formatek.
 */
export function plytaDlaKodu(kod: string, wzor: Material, uslojenie: boolean, inne: readonly Material[]): Material {
  const nazwa = kod.trim().replace(/\s+/g, ' ');
  const { dlugosc, szerokosc } = wzor.plyta;
  let id = [PRZEDROSTEK, wzor.grubosc, dlugosc, szerokosc, uslojenie ? 1 : 0, encodeURIComponent(nazwa)].join('|');
  while (inne.some((m) => m.id === id)) id += '|2';
  return { id, nazwa, grubosc: wzor.grubosc, plyta: { dlugosc, szerokosc }, cena: null, uslojenie, obrzeze: '' };
}

function plytaZId(id: string): Material | null {
  const [przedrostek, grubosc, dlugosc, szerokosc, uslojenie, nazwa] = id.split('|');
  if (przedrostek !== PRZEDROSTEK || nazwa === undefined) return null;
  const wynik = MaterialSchemat.safeParse({
    id, nazwa: decodeURIComponent(nazwa), grubosc: Number(grubosc), plyta: { dlugosc: Number(dlugosc), szerokosc: Number(szerokosc) }, cena: null, uslojenie: uslojenie === '1', obrzeze: '',
  });
  return wynik.success ? wynik.data : null;
}

/** Przywraca płyty, do których należą formatki, a których brakuje na liście płyt. Bez nich formatki zniknęłyby z ekranu. */
export function uzupelnijPlyty(z: Zlecenie): Zlecenie {
  const sa = new Set(z.materialy.map((m) => m.id));
  const brakujace = [...new Set(z.wiersze.map((w) => w.materialId))].filter((id) => !sa.has(id)).map(plytaZId).filter((m) => m !== null);
  return brakujace.length > 0 ? { ...z, materialy: [...z.materialy, ...brakujace] } : z;
}

/** Czy płytę można usunąć bez utraty ustawień wpisanych przez użytkownika. */
const bezUstawien = (z: Zlecenie, m: Material) => m.plyta.dlugosc === PLYTA_DOMYSLNA.dlugosc && m.plyta.szerokosc === PLYTA_DOMYSLNA.szerokosc
  && !m.uslojenie && m.cena === null && m.obrzeze === '' && !z.resztki.some((r) => r.materialId === m.id);

/** Usuwa płytę bez formatek, gdy nic w niej nie ustawiono. Puste wiersze przechodzą na płytę `naId`. */
function sprzatnij(z: Zlecenie, id: string, naId: string): Zlecenie {
  const m = z.materialy.find((x) => x.id === id);
  if (!m || id === naId || !bezUstawien(z, m) || z.wiersze.some((w) => w.materialId === id && !czyPusty(w))) return z;
  return { ...z, materialy: z.materialy.filter((x) => x.id !== id), wiersze: z.wiersze.map((w) => (w.materialId === id ? { ...w, materialId: naId } : w)) };
}

/** Nadaje formatce kod, czyli przypisuje ją do płyty `cel`, w razie potrzeby nowej. Płyty o innej grubości nie przyjmuje. */
export function nadajKod(z: Zlecenie, wierszId: string, cel: Material): Zlecenie {
  const w = z.wiersze.find((x) => x.id === wierszId);
  const stara = z.materialy.find((m) => m.id === w?.materialId);
  if (!w || !stara || stara.id === cel.id || stara.grubosc !== cel.grubosc) return z;
  return sprzatnij({
    ...z,
    materialy: z.materialy.some((m) => m.id === cel.id) ? z.materialy : [...z.materialy, cel],
    wiersze: z.wiersze.map((x) => (x.id === wierszId ? { ...x, materialId: cel.id } : x)),
  }, stara.id, cel.id);
}

/** Zmienia kod całej płyty. Pusty kod przywraca nazwę tymczasową, bo płyta zawsze musi mieć nazwę. */
export function zmienKodPlyty(z: Zlecenie, materialId: string, kod: string): Zlecenie {
  return { ...z, materialy: z.materialy.map((m) => (m.id === materialId ? { ...m, nazwa: kod.trim() === '' ? nazwaTymczasowa(m.grubosc, z.materialy.filter((x) => x.id !== m.id)) : kod } : m)) };
}

/** Łączy płytę z inną o tym samym kodzie i grubości, żeby dla jednego kodu nie powstały dwa rozkroje i dwa pliki. */
export function polaczTeSameKody(z: Zlecenie, materialId: string): Zlecenie {
  const m = z.materialy.find((x) => x.id === materialId);
  if (!m || wzorPlyty(m) === '' || !bezUstawien(z, m)) return z;
  const inna = znajdzKod(z.materialy.filter((x) => x.id !== m.id), m.grubosc, m.nazwa);
  return inna ? { ...z, materialy: z.materialy.filter((x) => x.id !== m.id), wiersze: z.wiersze.map((w) => (w.materialId === m.id ? { ...w, materialId: inna.id } : w)) } : z;
}
