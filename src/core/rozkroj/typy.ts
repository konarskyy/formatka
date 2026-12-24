/** Wszystkie wymiary w dziesiątych częściach milimetra. x biegnie wzdłuż długości płyty, y wzdłuż szerokości. */
export interface Prostokat {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Jedna sztuka do ułożenia, już w wymiarze cięcia. */
export interface Sztuka {
  formatkaId: string;
  dlugosc: number;
  szerokosc: number;
  obrot: boolean;
}

export interface Arkusz {
  rodzaj: 'plyta' | 'resztka';
  /** Id resztki; dla nowej płyty null. */
  resztkaId: string | null;
  dlugosc: number;
  szerokosc: number;
  obrzynanie: number;
}

export interface UlozonaSztuka extends Prostokat {
  formatkaId: string;
  obrocona: boolean;
}

/**
 * Drzewo cięć. Cięcie „wzdluz” biegnie równolegle do długości płyty, „wpoprzek” równolegle do szerokości.
 * `pozycja` to brzeg części `a`; część `b` zaczyna się za rzazem.
 */
export type Wezel =
  | { typ: 'formatka'; sztuka: UlozonaSztuka }
  | { typ: 'wolne'; obszar: Prostokat }
  | { typ: 'ciecie'; kierunek: 'wzdluz' | 'wpoprzek'; pozycja: number; obszar: Prostokat; a: Wezel; b: Wezel | null };

export interface PocietyArkusz {
  arkusz: Arkusz;
  sztuki: UlozonaSztuka[];
  wolne: Prostokat[];
  drzewo: Wezel;
}

export interface Niezmieszczona {
  formatkaId: string;
  sztuki: number;
  powod: string;
}

export interface Uklad {
  arkusze: PocietyArkusz[];
  /** Id formatek, po jednym wpisie na każdą nieułożoną sztukę. */
  nieulozone: string[];
}
