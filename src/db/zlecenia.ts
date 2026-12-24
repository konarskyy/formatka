import Dexie, { liveQuery } from 'dexie';
import { create } from 'zustand';
import { czytajKopie, utworzKopie, zleceniaDoDopisania } from '../core/eksport/kopia';
import { type Naglowek, naPozycje, polacz, type Pozycja, roznicaNaglowka, roznicaPozycji, trescNaglowka, zRekordow } from '../core/lista/rekordy';
import { type ZapisaneZlecenie, ZapisaneZlecenieSchemat, type Zlecenie } from '../core/lista/zlecenie';
import { akcje, noweZlecenie, useZlecenie } from '../store/zlecenie';
import { baza, type Kontakt } from './baza';
import { gdzieZapisac } from './wspolne';

const teraz = () => new Date().toISOString();

/** Zlecenie na liście. `tresc` jest pusta, gdy zapis jest uszkodzony. */
export interface PozycjaListy {
  id: string;
  nazwa: string;
  zmieniono: string;
  tresc: Zlecenie | null;
}

async function odczytaj() {
  const [naglowki, pozycje] = await Promise.all([baza.zlecenia.orderBy('zmieniono').reverse().toArray(), baza.pozycje.toArray()]);
  const wedlugZlecen = Map.groupBy(pozycje, (p) => p.zlecenieId);
  return naglowki.map((n) => ({ n, tresc: zRekordow(n, wedlugZlecen.get(n.id) ?? []) }));
}

export async function wszystkieZlecenia(): Promise<PozycjaListy[]> {
  return (await odczytaj()).map(({ n, tresc }) => ({ id: n.id, nazwa: n.nazwa, zmieniono: n.zmieniono, tresc }));
}

async function wstaw(zlecenia: readonly ZapisaneZlecenie[]): Promise<void> {
  await baza.transaction('rw', baza.zlecenia, baza.pozycje, baza.realms, async () => {
    const gdzie = await gdzieZapisac();
    await baza.zlecenia.bulkAdd(zlecenia.map((z) => ({ ...trescNaglowka(z), ...gdzie, id: z.id, utworzono: z.utworzono, zmieniono: z.zmieniono })));
    await baza.pozycje.bulkAdd(zlecenia.flatMap((z) => naPozycje(z.id, z.wiersze, []).map((p) => ({ ...p, ...gdzie }))));
  });
}

/** Kopia wierszy musi mieć własne identyfikatory, bo każdy wiersz jest osobnym rekordem. */
function zNowymiId(z: ZapisaneZlecenie): ZapisaneZlecenie {
  return { ...z, wiersze: z.wiersze.map((w) => ({ ...w, id: crypto.randomUUID() })) };
}

async function wstawNowe(tresc: Zlecenie): Promise<string> {
  const id = crypto.randomUUID();
  const t = teraz();
  await wstaw([zNowymiId({ ...tresc, id, utworzono: t, zmieniono: t })]);
  return id;
}

export const dodajZlecenie = () => wstawNowe(noweZlecenie());

export async function duplikujZlecenie(z: PozycjaListy): Promise<void> {
  if (!z.tresc) throw new Error('Zapis tego zlecenia jest uszkodzony.');
  await wstawNowe({ ...z.tresc, nazwa: `${z.nazwa} (kopia)` });
}

export async function usunZlecenie(id: string): Promise<void> {
  await baza.transaction('rw', baza.zlecenia, baza.pozycje, async () => {
    await baza.pozycje.where({ zlecenieId: id }).delete();
    await baza.zlecenia.delete(id);
  });
}

async function wszystkieZapisane(): Promise<{ zlecenia: ZapisaneZlecenie[]; uszkodzone: number }> {
  const odczytane = await odczytaj();
  const zlecenia = odczytane.flatMap(({ n, tresc }) => (tresc ? [{ ...tresc, id: n.id, utworzono: n.utworzono, zmieniono: n.zmieniono }] : []));
  return { zlecenia, uszkodzone: odczytane.length - zlecenia.length };
}

export async function kopiaZapasowa(): Promise<{ tekst: string; uszkodzone: number }> {
  const { zlecenia, uszkodzone } = await wszystkieZapisane();
  return { tekst: utworzKopie(zlecenia, teraz()), uszkodzone };
}

/** Zwraca liczbę dopisanych zleceń. */
export async function wczytajKopie(tekst: string): Promise<number> {
  const zKopii = czytajKopie(tekst);
  const { zlecenia } = await wszystkieZapisane();
  // Identyfikatory wierszy zawsze nowe: pozycja mogła zostać na innym zleceniu.
  const nowe = zleceniaDoDopisania(zlecenia, zKopii, () => crypto.randomUUID()).map(zNowymiId);
  await wstaw(nowe);
  return nowe.length;
}

const STARA_BAZA = 'formatka';

/** Pierwsza wersja aplikacji trzymała całe zlecenia w bazie bez synchronizacji. Przenosi je raz, starej bazy nie usuwa. */
export async function przeniesZeStarejBazy(): Promise<void> {
  if (localStorage.getItem('przeniesiono') !== null || !(await Dexie.exists(STARA_BAZA))) return;
  const stara = new Dexie(STARA_BAZA, { addons: [] });
  try {
    await stara.open();
    const rekordy = stara.tables.some((t) => t.name === 'zlecenia') ? await stara.table('zlecenia').toArray() : [];
    const obecne = new Set(await baza.zlecenia.toCollection().primaryKeys());
    await wstaw(rekordy.flatMap((r) => ZapisaneZlecenieSchemat.safeParse(r).data ?? []).filter((z) => !obecne.has(z.id)));
    localStorage.setItem('przeniesiono', teraz());
  } finally {
    stara.close();
  }
}

export async function czytajKontakt(): Promise<Kontakt> {
  const k = await baza.kontakt.get('ja');
  return { zamawiajacy: k?.zamawiajacy ?? '', telefon: k?.telefon ?? '', email: k?.email ?? '' };
}

export const zapiszKontakt = (k: Kontakt) => baza.kontakt.put({ ...k, id: 'ja' });

export type StanZapisu = 'wczytuje' | 'zapisane' | 'zapisuje' | 'blad' | 'brak';
interface Zapis {
  stan: StanZapisu;
  blad: string;
  /** Zlecenie, które jest teraz na ekranie. */
  otwarte: string | null;
}
export const useZapis = create<Zapis>(() => ({ stan: 'wczytuje', blad: '', otwarte: null }));

const OPOZNIENIE_MS = 300;
const tresc = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Zapisuje różnicę między `przed` a `po` względem tego, co jest teraz w bazie. */
async function zapiszZmiany(id: string, przed: Zlecenie, po: Zlecenie): Promise<void> {
  await baza.transaction('rw', baza.zlecenia, baza.pozycje, async () => {
    const naglowek = await baza.zlecenia.get(id);
    if (!naglowek) throw new Error('Zlecenie zostało usunięte w innym oknie albo na drugim komputerze.');
    const gdzie = naglowek.realmId === undefined ? {} : { realmId: naglowek.realmId };
    const wBazie = await baza.pozycje.where({ zlecenieId: id }).toArray();
    const obecne = new Map(wBazie.map((p) => [p.id, p]));
    const dawne = new Map(naPozycje(id, przed.wiersze, wBazie).map((p) => [p.id, p]));
    const nowe = naPozycje(id, po.wiersze, wBazie);
    for (const p of nowe) {
      const [obecna, dawna] = [obecne.get(p.id), dawne.get(p.id)];
      if (!obecna) {
        // Pozycja nowa albo usunięta przez drugą osobę, ale zmieniona tutaj.
        if (!dawna || Object.keys(roznicaPozycji({ ...dawna, lp: p.lp }, p)).length > 0) await baza.pozycje.put({ ...p, ...gdzie });
        continue;
      }
      const zmiany = roznicaPozycji(dawna ? { ...dawna, lp: obecna.lp } : obecna, p);
      if (Object.keys(zmiany).length > 0) await baza.pozycje.update(p.id, zmiany);
    }
    const zostaja = new Set(nowe.map((p) => p.id));
    await baza.pozycje.bulkDelete([...dawne.keys()].filter((x) => !zostaja.has(x) && obecne.has(x)));
    await baza.zlecenia.update(id, { ...roznicaNaglowka(trescNaglowka(przed), trescNaglowka(po)), zmieniono: teraz() });
  });
}

/**
 * Otwiera zlecenie i pilnuje zapisu: zmiany z ekranu trafiają do bazy, a zmiany z bazy (inna karta albo drugi komputer)
 * na ekran. Gdy obie strony mają zmiany, łączy je `polacz`.
 */
export function otworzZlecenie(id: string): () => void {
  /** Stan bazy, na którym opiera się ekran. */
  let zapisane: Zlecenie | null = null;
  let zegar: ReturnType<typeof setTimeout> | undefined;
  let kolejka: Promise<void> = Promise.resolve();
  /** Ostatni stan ekranu po zamknięciu zlecenia. Ekran może już wtedy pokazywać inne zlecenie. */
  let koncowe: Zlecenie | null = null;
  const pokaz = (stan: StanZapisu, blad = '') => { if (!koncowe) useZapis.setState({ stan, blad }); };
  useZapis.setState({ stan: 'wczytuje', blad: '', otwarte: null });

  const zapisz = () => {
    clearTimeout(zegar);
    kolejka = kolejka.then(async () => {
      // Stan ekranu trzeba odczytać dopiero tutaj: czekające wcześniej zadanie mogło dołączyć zmiany drugiej osoby.
      const biezace = koncowe ?? useZlecenie.getState().zlecenie;
      const przed = zapisane;
      if (!przed || przed === biezace) return;
      try {
        await zapiszZmiany(id, przed, biezace);
        zapisane = biezace;
        if (useZlecenie.getState().zlecenie === biezace) pokaz('zapisane');
        if (!koncowe) przyjmij(await pobierz());
      } catch (e) {
        pokaz('blad', tresc(e));
      }
    });
  };

  const pobierz = async (): Promise<[Naglowek | undefined, Pozycja[]]> => [await baza.zlecenia.get(id), await baza.pozycje.where({ zlecenieId: id }).toArray()];

  const przyjmij = ([naglowek, pozycje]: [Naglowek | undefined, Pozycja[]]) => {
    if (koncowe) return;
    if (!naglowek) { pokaz('brak'); return; }
    const zBazy = zRekordow(naglowek, pozycje);
    if (!zBazy) { pokaz('blad', 'Zapis zlecenia jest uszkodzony. Przywróć je z kopii zapasowej.'); return; }
    if (!zapisane) {
      zapisane = zBazy;
      akcje.wczytaj(zBazy);
      useZapis.setState({ stan: 'zapisane', blad: '', otwarte: id });
      return;
    }
    // Bez różnic w treści nie ma czego wczytywać, a historia cofania zostaje.
    if (jednakowe(id, zapisane, zBazy)) return;
    const ekran = useZlecenie.getState().zlecenie;
    const wynik = ekran === zapisane ? zBazy : polacz(zapisane, ekran, zBazy);
    zapisane = zBazy;
    akcje.wczytaj(wynik);
  };

  const zBazy = liveQuery(pobierz).subscribe({
    // Odczyt mógł zacząć się przed trwającym zapisem, więc po zapisie pobierz stan jeszcze raz.
    next: () => { kolejka = kolejka.then(async () => { przyjmij(await pobierz()); }).catch((e: unknown) => { pokaz('blad', tresc(e)); }); },
    error: (e: unknown) => { pokaz('blad', tresc(e)); },
  });
  const zEkranu = useZlecenie.subscribe((s) => {
    if (!zapisane || s.zlecenie === zapisane) return;
    pokaz('zapisuje');
    clearTimeout(zegar);
    zegar = setTimeout(() => { zapisz(); }, OPOZNIENIE_MS);
  });
  const natychmiast = () => { if (zapisane) zapisz(); };
  window.addEventListener('pagehide', natychmiast);
  document.addEventListener('visibilitychange', natychmiast);

  return () => {
    zEkranu();
    zBazy.unsubscribe();
    window.removeEventListener('pagehide', natychmiast);
    document.removeEventListener('visibilitychange', natychmiast);
    koncowe = useZlecenie.getState().zlecenie;
    natychmiast();
  };
}

/** Porównuje po zapisie do rekordów, żeby kolejność pól w obiektach nie miała znaczenia. */
function jednakowe(id: string, a: Zlecenie, b: Zlecenie): boolean {
  const [pa, pb] = [naPozycje(id, a.wiersze, []), naPozycje(id, b.wiersze, [])];
  return pa.length === pb.length && Object.keys(roznicaNaglowka(trescNaglowka(a), trescNaglowka(b))).length === 0
    && pa.every((p, i) => { const q = pb[i]; return q !== undefined && q.id === p.id && Object.keys(roznicaPozycji(p, q)).length === 0; });
}
