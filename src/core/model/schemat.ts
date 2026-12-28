import { z } from 'zod';
import { SETNE_W_MM } from './jednostki';

const maks2Miejsca = (v: number) => Math.abs(v * SETNE_W_MM - Math.round(v * SETNE_W_MM)) < 1e-6;
const DOKLADNOSC = 'Podaj wymiar z najwyżej dwoma miejscami po przecinku.';

export const wymiar = z.number('Wpisz liczbę w milimetrach.').positive('Wymiar musi być większy od zera.').refine(maks2Miejsca, DOKLADNOSC);
export const odstep = z.number('Wpisz liczbę w milimetrach.').min(0, 'Wartość nie może być ujemna.').refine(maks2Miejsca, DOKLADNOSC);
/** Położenie względem krawędzi, więc może być ujemne. */
export const polozenie = z.number('Wpisz liczbę w milimetrach.').refine(maks2Miejsca, DOKLADNOSC);
export const sztuki = z.number('Wpisz liczbę sztuk.').int('Liczba sztuk musi być całkowita.').min(1, 'Wpisz co najmniej 1 sztukę.');

export const OkleinaSchemat = z.object({
  /** Nazwa rodzaju, np. „1” albo „42x2” jak w formularzu Ergosfery. */
  rodzaj: z.string().min(1, 'Podaj rodzaj okleiny.'),
  grubosc: odstep,
});

/** Krawędzie długie biegną wzdłuż długości formatki, krótkie wzdłuż szerokości. */
export const OklejenieSchemat = z.object({
  dluga1: OkleinaSchemat.nullable(),
  dluga2: OkleinaSchemat.nullable(),
  krotka1: OkleinaSchemat.nullable(),
  krotka2: OkleinaSchemat.nullable(),
});

export const MaterialSchemat = z.object({
  id: z.string().min(1),
  nazwa: z.string().min(1, 'Podaj nazwę materiału.'),
  grubosc: wymiar,
  /** Długość płyty biegnie wzdłuż usłojenia. */
  plyta: z.object({ dlugosc: wymiar, szerokosc: wymiar }),
  cena: z.number().min(0, 'Cena nie może być ujemna.').nullable(),
  uslojenie: z.boolean(),
  /** Kod i nazwa obrzeża do zamówienia. */
  obrzeze: z.string().default(''),
});

export const FormatkaSchemat = z.object({
  id: z.string().min(1),
  opis: z.string(),
  /** Wzdłuż usłojenia. Może być mniejsza od szerokości. */
  dlugosc: wymiar,
  szerokosc: wymiar,
  sztuki,
  materialId: z.string().min(1, 'Wybierz materiał.'),
  obrot: z.boolean(),
  oklejenie: OklejenieSchemat,
  uwagi: z.string(),
});

export const ResztkaSchemat = z.object({
  id: z.string().min(1),
  materialId: z.string().min(1, 'Wybierz materiał.'),
  dlugosc: wymiar,
  szerokosc: wymiar,
  sztuki,
});

export const UstawieniaSchemat = z.object({
  rzaz: odstep,
  obrzynanie: odstep,
  /** Czy obrzynać także własne resztki. */
  obrzynajResztki: z.boolean(),
  /** Czy od wymiaru gotowego odejmować grubość okleiny. */
  odejmujOkleine: z.boolean(),
});

export type Okleina = z.infer<typeof OkleinaSchemat>;
export type Oklejenie = z.infer<typeof OklejenieSchemat>;
export type Material = z.infer<typeof MaterialSchemat>;
export type Formatka = z.infer<typeof FormatkaSchemat>;
export type Resztka = z.infer<typeof ResztkaSchemat>;
export type Ustawienia = z.infer<typeof UstawieniaSchemat>;

export const USTAWIENIA_DOMYSLNE: Ustawienia = { rzaz: 5, obrzynanie: 10, obrzynajResztki: true, odejmujOkleine: false };
export const PLYTA_DOMYSLNA = { dlugosc: 2800, szerokosc: 2070 };
export const BEZ_OKLEINY: Oklejenie = { dluga1: null, dluga2: null, krotka1: null, krotka2: null };
