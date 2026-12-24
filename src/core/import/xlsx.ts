import { strFromU8, unzipSync } from 'fflate';

/** Zakładka z listą formatek w pliku z programu do projektowania mebli. Końcówka bywa różna. */
const ZAKLADKA = /^lista rozkrojów skumulowan/i;
const ZAKLADKA_ARTYKULOW = /^wykaz artykułów skumulowan/i;
export const NAZWA_ZAKLADKI = 'Lista rozkrojów skumulowany';

export interface PlikMebla {
  lista: string[][];
  bladListy: string | null;
  /** null, gdy w pliku nie ma zakładki „Wykaz artykułów skumulowany”. */
  artykuly: string[][] | null;
}

/** Błąd z opisem dla użytkownika. */
export class BladPliku extends Error {}

const ENCJE: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const odkoduj = (t: string) => t.replace(/&(?:#x([\da-f]+)|#(\d+)|(amp|lt|gt|quot|apos));/gi, (_, hex?: string, dzies?: string, nazwa?: string) =>
  nazwa ? (ENCJE[nazwa.toLowerCase()] ?? '') : String.fromCodePoint(hex ? parseInt(hex, 16) : Number(dzies)));

/** Elementy o danej nazwie, także z przedrostkiem przestrzeni nazw. Wystarcza, bo szukane elementy nie zagnieżdżają się w sobie. */
function elementy(xml: string, nazwa: string): { atrybuty: string; tresc: string }[] {
  const wzor = new RegExp(`<(?:\\w+:)?${nazwa}(\\s(?:"[^"]*"|'[^']*'|[^"'>])*?)?(?:/>|>([\\s\\S]*?)</(?:\\w+:)?${nazwa}>)`, 'g');
  return [...xml.matchAll(wzor)].map((m) => ({ atrybuty: m[1] ?? '', tresc: m[2] ?? '' }));
}

function atrybut(atrybuty: string, nazwa: string): string | undefined {
  const m = new RegExp(`\\s${nazwa}=(?:"([^"]*)"|'([^']*)')`).exec(atrybuty);
  return m ? odkoduj(m[1] ?? m[2] ?? '') : undefined;
}

/** Tekst komórki może być podzielony na fragmenty z różnym formatowaniem. `rPh` to zapis wymowy, nie treść. */
const tekst = (xml: string) => elementy(xml.replace(/<(?:\w+:)?rPh\b[\s\S]*?<\/(?:\w+:)?rPh>/g, ''), 't').map((t) => odkoduj(t.tresc)).join('');

/** Excel pokazuje 15 cyfr znaczących, więc 401.49999999999999 to w arkuszu 401,5. */
function liczba(v: string): string {
  const n = Number(v);
  return v.trim() === '' || Number.isNaN(n) ? v : String(Number(n.toPrecision(15))).replace('.', ',');
}

function numerKolumny(adres: string): number {
  let nr = 0;
  for (const z of adres.replace(/\d+$/, '')) nr = nr * 26 + z.charCodeAt(0) - 64;
  return nr - 1;
}

/** Czyta z pliku .xlsx zakładki z formatkami i z artykułami jako tabele tekstów. Pomija puste wiersze. */
export function czytajPlikMebla(plik: Uint8Array): PlikMebla {
  let pliki: Record<string, Uint8Array>;
  try {
    pliki = unzipSync(plik, { filter: (f) => /^xl\/(?:_rels\/|worksheets\/|workbook|sharedStrings)/i.test(f.name) });
  } catch {
    throw new BladPliku('Tego pliku nie da się odczytać. Zapisz go w Excelu jako .xlsx.');
  }
  const czesc = (nazwa: string) => { const p = pliki[nazwa]; return p ? strFromU8(p) : undefined; };
  const skoroszyt = czesc('xl/workbook.xml');
  const relacje = czesc('xl/_rels/workbook.xml.rels');
  if (skoroszyt === undefined || relacje === undefined) throw new BladPliku('To nie jest plik Excela .xlsx.');

  const zakladki = elementy(skoroszyt, 'sheet').map((s) => ({
    nazwa: atrybut(s.atrybuty, 'name') ?? '',
    relacja: atrybut(s.atrybuty, '\\w+:id'),
  }));
  const znajdz = (wzor: RegExp) => zakladki.find((z) => wzor.test(z.nazwa.normalize('NFC').trim().replace(/\s+/g, ' ')));

  const teksty = elementy(czesc('xl/sharedStrings.xml') ?? '', 'si').map((s) => tekst(s.tresc));
  const czytaj = (zakladka: { nazwa: string; relacja: string | undefined }) => {
    const cel = elementy(relacje, 'Relationship').find((r) => atrybut(r.atrybuty, 'Id') === zakladka.relacja);
    const sciezka = cel ? (atrybut(cel.atrybuty, 'Target') ?? '') : '';
    const arkusz = czesc(sciezka.startsWith('/') ? sciezka.slice(1) : `xl/${sciezka}`);
    if (arkusz === undefined) throw new BladPliku(`Nie da się odczytać zakładki „${zakladka.nazwa}”.`);
    return czytajArkusz(arkusz, teksty);
  };

  const [lista, artykuly] = [znajdz(ZAKLADKA), znajdz(ZAKLADKA_ARTYKULOW)];
  return {
    lista: lista ? czytaj(lista) : [],
    bladListy: lista ? null : `W pliku nie ma zakładki „${NAZWA_ZAKLADKI}”. Zakładki w pliku: ${zakladki.map((z) => `„${z.nazwa}”`).join(', ')}.`,
    artykuly: artykuly ? czytaj(artykuly) : null,
  };
}

function czytajArkusz(arkusz: string, teksty: readonly string[]): string[][] {
  return elementy(arkusz, 'row').map((w) => {
    const komorki: string[] = [];
    for (const k of elementy(w.tresc, 'c')) {
      const adres = atrybut(k.atrybuty, 'r');
      const typ = atrybut(k.atrybuty, 't') ?? 'n';
      const v = odkoduj(elementy(k.tresc, 'v')[0]?.tresc ?? '');
      const wartosc = typ === 's' ? (teksty[Number(v)] ?? '') : typ === 'inlineStr' ? tekst(k.tresc) : typ === 'n' ? liczba(v) : v;
      komorki[adres === undefined ? komorki.length : numerKolumny(adres)] = wartosc.trim();
    }
    return Array.from(komorki, (x: string | undefined) => x ?? '');
  }).filter((w) => w.some((x) => x !== ''));
}
