import { liveQuery } from 'dexie';
import { create } from 'zustand';
import { czytajKopie, utworzKopie, zleceniaDoDopisania } from '../core/eksport/kopia';
import { type ZapisaneZlecenie, ZapisaneZlecenieSchemat, type Zlecenie } from '../core/lista/zlecenie';
import { akcje, noweZlecenie, useZlecenie } from '../store/zlecenie';
import { baza, type Kontakt } from './baza';

const teraz = () => new Date().toISOString();

export const wszystkieZlecenia = () => baza.zlecenia.orderBy('zmieniono').reverse().toArray();

export async function dodajZlecenie(): Promise<string> {
  const id = crypto.randomUUID();
  const t = teraz();
  await baza.zlecenia.add({ ...noweZlecenie(), id, utworzono: t, zmieniono: t });
  return id;
}

export async function duplikujZlecenie(id: string): Promise<void> {
  const z = await baza.zlecenia.get(id);
  if (!z) return;
  const t = teraz();
  await baza.zlecenia.add({ ...z, id: crypto.randomUUID(), nazwa: `${z.nazwa} (kopia)`, utworzono: t, zmieniono: t });
}

export const usunZlecenie = (id: string) => baza.zlecenia.delete(id);

export async function kopiaZapasowa(): Promise<string> {
  return utworzKopie(await baza.zlecenia.toArray(), teraz());
}

/** Zwraca liczbę dopisanych zleceń. */
export async function wczytajKopie(tekst: string): Promise<number> {
  const zKopii = czytajKopie(tekst);
  return baza.transaction('rw', baza.zlecenia, async () => {
    const nowe = zleceniaDoDopisania(await baza.zlecenia.toArray(), zKopii, () => crypto.randomUUID());
    await baza.zlecenia.bulkAdd(nowe);
    return nowe.length;
  });
}

export async function czytajKontakt(): Promise<Kontakt> {
  const k = await baza.kontakt.get('ja');
  return { zamawiajacy: k?.zamawiajacy ?? '', telefon: k?.telefon ?? '', email: k?.email ?? '' };
}

export const zapiszKontakt = (k: Kontakt) => baza.kontakt.put({ ...k, id: 'ja' });

export type StanZapisu = 'wczytuje' | 'zapisane' | 'zapisuje' | 'blad' | 'brak';
export const useZapis = create<{ stan: StanZapisu; blad: string; /** Zlecenie, które jest teraz na ekranie. */ otwarte: string | null }>(() => ({ stan: 'wczytuje', blad: '', otwarte: null }));

const POLA = ['nazwa', 'materialy', 'wiersze', 'resztki', 'ustawienia'] as const satisfies readonly (keyof Zlecenie)[];
const tresc = ({ nazwa, materialy, wiersze, resztki, ustawienia }: ZapisaneZlecenie): Zlecenie => ({ nazwa, materialy, wiersze, resztki, ustawienia });
const OPOZNIENIE_MS = 300;

/**
 * Otwiera zlecenie i pilnuje zapisu: zmiany z ekranu trafiają do bazy, a zmiany z bazy (inna karta, później drugi komputer)
 * na ekran. Zapisuje tylko zmienione pola. Niezapisane zmiany z ekranu mają pierwszeństwo.
 */
export function otworzZlecenie(id: string): () => void {
  let zapisane: Zlecenie | null = null;
  let zegar: ReturnType<typeof setTimeout> | undefined;
  let zapisywanie: Promise<void> | null = null;
  let ostatnioZmieniono = '';
  const wlasne = new Set<string>();
  let zamkniete = false;
  const pokaz = (stan: StanZapisu, blad = '') => { if (!zamkniete) useZapis.setState({ stan, blad }); };
  useZapis.setState({ stan: 'wczytuje', blad: '', otwarte: null });

  const zapisz = async (): Promise<void> => {
    clearTimeout(zegar);
    if (zapisywanie) { await zapisywanie; }
    const poprzednie = zapisane;
    const biezace = zamkniete ? koncowe : useZlecenie.getState().zlecenie;
    if (!poprzednie || !biezace || biezace === poprzednie) return;
    const zmieniono = teraz();
    wlasne.add(zmieniono);
    const zmiany = Object.fromEntries(POLA.filter((p) => biezace[p] !== poprzednie[p]).map((p) => [p, biezace[p]]));
    zapisywanie = (async () => {
      try {
        if ((await baza.zlecenia.update(id, { ...zmiany, zmieniono })) === 0) throw new Error('Zlecenie zostało usunięte w innym oknie.');
        zapisane = biezace;
        ostatnioZmieniono = zmieniono;
        pokaz(useZlecenie.getState().zlecenie === biezace ? 'zapisane' : 'zapisuje');
      } catch (e) {
        pokaz('blad', e instanceof Error ? e.message : String(e));
      } finally {
        zapisywanie = null;
      }
    })();
    await zapisywanie;
  };

  let koncowe: Zlecenie | null = null;
  const zBazy = liveQuery(() => baza.zlecenia.get(id)).subscribe({
    next: (rekord) => {
      if (!rekord) { pokaz('brak'); return; }
      if (wlasne.has(rekord.zmieniono) || rekord.zmieniono === ostatnioZmieniono) return;
      if (zapisane && (zapisywanie || useZlecenie.getState().zlecenie !== zapisane)) return;
      const wynik = ZapisaneZlecenieSchemat.safeParse(rekord);
      if (!wynik.success) { pokaz('blad', 'Zapis zlecenia jest uszkodzony. Pobierz kopię zapasową z listy zleceń.'); return; }
      ostatnioZmieniono = rekord.zmieniono;
      zapisane = tresc(wynik.data);
      akcje.wczytaj(zapisane);
      useZapis.setState({ stan: 'zapisane', blad: '', otwarte: id });
    },
    error: (e: unknown) => { pokaz('blad', e instanceof Error ? e.message : String(e)); },
  });
  const zEkranu = useZlecenie.subscribe((s) => {
    if (!zapisane || s.zlecenie === zapisane) return;
    pokaz('zapisuje');
    clearTimeout(zegar);
    zegar = setTimeout(() => void zapisz(), OPOZNIENIE_MS);
  });
  const natychmiast = () => void zapisz();
  window.addEventListener('pagehide', natychmiast);
  document.addEventListener('visibilitychange', natychmiast);

  return () => {
    koncowe = useZlecenie.getState().zlecenie;
    zEkranu();
    zBazy.unsubscribe();
    window.removeEventListener('pagehide', natychmiast);
    document.removeEventListener('visibilitychange', natychmiast);
    zamkniete = true;
    void zapisz();
  };
}
