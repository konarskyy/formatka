import { create } from 'zustand';
import type { Zestaw } from '../core/lista/artykuly';
import { czyPusty, type Krawedzie, nowyWiersz, type Wiersz } from '../core/lista/wiersz';
import type { Zlecenie } from '../core/lista/zlecenie';
import { nazwaTymczasowa, plytyDoZamiany } from '../core/model/nazwaPlyty';
import { type Material, PLYTA_DOMYSLNA, type Resztka, type Ustawienia, USTAWIENIA_DOMYSLNE } from '../core/model/schemat';

interface Stan {
  zlecenie: Zlecenie;
  przeszlosc: Zlecenie[];
  przyszlosc: Zlecenie[];
  /** Kolejne litery wpisywane w jedno pole tworzą jeden krok cofania. */
  scalanie: string | null;
  materialId: string;
  zaznaczony: string | null;
}

const LIMIT_COFANIA = 200;
const noweId = () => crypto.randomUUID();

export function pustyMaterial(): Material {
  return { id: noweId(), nazwa: '', grubosc: 18, plyta: { ...PLYTA_DOMYSLNA }, cena: null, uslojenie: false, obrzeze: '' };
}

export function noweZlecenie(): Zlecenie {
  const m = { ...pustyMaterial(), nazwa: nazwaTymczasowa(18, []) };
  return { nazwa: 'Nowe zlecenie', materialy: [m], wiersze: [nowyWiersz(noweId(), m.id)], resztki: [], ustawienia: USTAWIENIA_DOMYSLNE, artykuly: [] };
}

const poczatkowe = noweZlecenie();

export const useZlecenie = create<Stan>(() => ({
  zlecenie: poczatkowe, przeszlosc: [], przyszlosc: [], scalanie: null, materialId: poczatkowe.materialy[0]?.id ?? '', zaznaczony: null,
}));

function zmien(f: (z: Zlecenie) => Zlecenie, scalanie: string | null = null, reszta: Partial<Stan> = {}): void {
  useZlecenie.setState((s) => ({
    zlecenie: f(s.zlecenie),
    przeszlosc: scalanie !== null && scalanie === s.scalanie ? s.przeszlosc : [...s.przeszlosc, s.zlecenie].slice(-LIMIT_COFANIA),
    przyszlosc: [],
    scalanie,
    ...reszta,
  }));
}

/** Po cofnięciu aktywny materiał mógł zniknąć, wtedy wybierz pierwszy. */
function zAktywnym(z: Zlecenie, materialId: string): Partial<Stan> {
  return { zlecenie: z, scalanie: null, materialId: z.materialy.some((m) => m.id === materialId) ? materialId : (z.materialy[0]?.id ?? '') };
}

const wstawPo = (wiersze: Wiersz[], poId: string | null, nowe: Wiersz[]) => {
  const nr = poId === null ? -1 : wiersze.findIndex((w) => w.id === poId);
  return nr < 0 ? [...wiersze, ...nowe] : wiersze.toSpliced(nr + 1, 0, ...nowe);
};

export const akcje = {
  /** Pokazuje zlecenie z bazy i czyści historię cofania. */
  wczytaj: (z: Zlecenie) => { useZlecenie.setState((s) => ({ ...zAktywnym(z, s.materialId), przeszlosc: [], przyszlosc: [] })); },
  cofnij: () => { useZlecenie.setState((s) => {
    const z = s.przeszlosc.at(-1);
    return z ? { ...zAktywnym(z, s.materialId), przeszlosc: s.przeszlosc.slice(0, -1), przyszlosc: [s.zlecenie, ...s.przyszlosc] } : s;
  }); },
  ponow: () => { useZlecenie.setState((s) => {
    const [z, ...przyszlosc] = s.przyszlosc;
    return z ? { ...zAktywnym(z, s.materialId), przeszlosc: [...s.przeszlosc, s.zlecenie], przyszlosc } : s;
  }); },
  zakonczPole: () => { useZlecenie.setState({ scalanie: null }); },
  zaznacz: (id: string | null) => { useZlecenie.setState({ zaznaczony: id }); },
  wybierzMaterial: (materialId: string) => { useZlecenie.setState({ materialId, zaznaczony: null }); },
  nazwij: (nazwa: string) => { zmien((z) => ({ ...z, nazwa }), 'nazwa'); },

  edytuj: (id: string, pole: 'opis' | 'dlugosc' | 'szerokosc' | 'sztuki' | 'uwagi', wartosc: string) => {
    zmien((z) => ({ ...z, wiersze: z.wiersze.map((w) => (w.id === id ? { ...w, [pole]: wartosc } : w)) }), `${id}.${pole}`);
  },
  ustaw: (id: string, dane: { obrot?: boolean; krawedzie?: Krawedzie }) => {
    zmien((z) => ({ ...z, wiersze: z.wiersze.map((w) => (w.id === id ? { ...w, ...dane } : w)) }));
  },
  /** Przenosi formatkę na płytę o innym wzorze. Płyty o innej grubości nie przyjmuje. */
  przeniesNaPlyte: (id: string, materialId: string) => {
    zmien((z) => ({ ...z, wiersze: z.wiersze.map((w) => (w.id === id && plytyDoZamiany(z.materialy, w.materialId).some((m) => m.id === materialId) ? { ...w, materialId } : w)) }), null, { zaznaczony: null });
  },
  /** Dodaje płytę i od razu przenosi na nią formatkę, jednym krokiem cofania. */
  dodajPlyteDla: (id: string, material: Material, ustawienia: Ustawienia, resztki: Resztka[]) => {
    zmien((z) => ({
      ...z, ustawienia, materialy: [...z.materialy, material], resztki: [...z.resztki, ...resztki],
      wiersze: z.wiersze.map((w) => (w.id === id ? { ...w, materialId: material.id } : w)),
    }), null, { zaznaczony: null });
  },
  /** Zwraca id nowego wiersza, żeby można było ustawić w nim kursor. */
  dodaj: (): string => {
    const id = noweId();
    zmien((z) => ({ ...z, wiersze: [...z.wiersze, nowyWiersz(id, useZlecenie.getState().materialId)] }), null, { zaznaczony: id });
    return id;
  },
  duplikuj: (id: string): string => {
    const nowe = noweId();
    zmien((z) => {
      const w = z.wiersze.find((x) => x.id === id);
      return w ? { ...z, wiersze: wstawPo(z.wiersze, id, [{ ...w, id: nowe }]) } : z;
    }, null, { zaznaczony: nowe });
    return nowe;
  },
  usun: (id: string) => { zmien((z) => ({ ...z, wiersze: z.wiersze.filter((w) => w.id !== id) }), null, { zaznaczony: null }); },
  /** Dopisuje formatki, nowe płyty i artykuły jednym krokiem cofania. Zwraca id nowych wierszy. */
  importuj: (wiersze: Omit<Wiersz, 'id'>[], nowePlyty: Material[], artykuly: Omit<Zestaw, 'id'>[]): string[] => {
    const noweWiersze = wiersze.map((w) => nowyWiersz(noweId(), w.materialId, w));
    const uzyte = new Set(wiersze.map((w) => w.materialId));
    zmien((z) => ({
      ...z,
      materialy: [...z.materialy, ...nowePlyty],
      artykuly: [...z.artykuly, ...artykuly.map((a) => ({ ...a, id: noweId() }))],
      wiersze: [...z.wiersze.filter((w) => !uzyte.has(w.materialId) || !czyPusty(w)), ...noweWiersze],
    }));
    return noweWiersze.map((w) => w.id);
  },
  dodajArtykuly: (artykuly: Omit<Zestaw, 'id'>[]) => {
    if (artykuly.length > 0) zmien((z) => ({ ...z, artykuly: [...z.artykuly, ...artykuly.map((a) => ({ ...a, id: noweId() }))] }));
  },
  usunArtykuly: (id: string) => { zmien((z) => ({ ...z, artykuly: z.artykuly.filter((a) => a.id !== id) })); },
  /** Pusty wzór przywraca nazwę tymczasową, bo płyta zawsze musi mieć nazwę. */
  ustawWzor: (materialId: string, wzor: string) => {
    zmien((z) => ({
      ...z,
      materialy: z.materialy.map((m) => (m.id === materialId ? { ...m, nazwa: wzor.trim() === '' ? nazwaTymczasowa(m.grubosc, z.materialy.filter((x) => x.id !== m.id)) : wzor } : m)),
    }), `wzor.${materialId}`);
  },
  ustawObrzeze: (materialId: string, obrzeze: string) => {
    zmien((z) => ({ ...z, materialy: z.materialy.map((m) => (m.id === materialId ? { ...m, obrzeze } : m)) }), `obrzeze.${materialId}`);
  },
  zapiszUstawienia: (material: Material, ustawienia: Ustawienia, resztki: Resztka[]) => {
    zmien((z) => ({
      ...z, ustawienia,
      materialy: z.materialy.some((m) => m.id === material.id) ? z.materialy.map((m) => (m.id === material.id ? material : m)) : [...z.materialy, material],
      resztki: [...z.resztki.filter((r) => r.materialId !== material.id), ...resztki],
      wiersze: z.materialy.some((m) => m.id === material.id) ? z.wiersze : [...z.wiersze, nowyWiersz(noweId(), material.id)],
    }), null, { materialId: material.id });
  },
};
