import { mmNaSetne, setneNaMm } from '../model/jednostki';
import type { Otwor, Panel, PlanWiercen } from './wiercenia';
import { tekstMm } from './wynik';

/** Strona A4 w poziomie, w mm. Z tych samych elementów powstaje podgląd na ekranie i plik PDF. */
export const STRONA = { szerokosc: 297, wysokosc: 210 };

export type Element =
  | { typ: 'linia'; x1: number; y1: number; x2: number; y2: number; grubosc: number; kreskowana?: boolean }
  | { typ: 'okrag'; x: number; y: number; r: number }
  /** `y` to linia bazowa tekstu, `rozmiar` w mm. */
  | { typ: 'tekst'; x: number; y: number; tekst: string; rozmiar: number; wyrownanie: 'lewo' | 'srodek' | 'prawo'; gruby?: boolean };

export interface Strona { tytul: string; elementy: Element[] }

const MARGINES = 12;
const RYSUNEK = { x: 34, y: 34, szerokosc: 118, wysokosc: 142 };
const TABELA = { x: 164, y: 34, wiersz: 4.6, wierszy: 30 };
const KOLUMNY = { lp: 6, dol: 24, baza: 44, otwor: 49, opis: 76 };

const mm = (setne: number) => tekstMm(setneNaMm(setne));
export const opisOtworu = (o: Otwor) => (o.srednica === null ? 'oś wkręta' : `Ø${tekstMm(o.srednica)}${o.glebokosc === null ? '' : ` gł. ${tekstMm(o.glebokosc)}`}`);

/** Rozsuwa podpisy tak, żeby się nie nakładały, i zostawia je w zadanym zakresie. */
export function rozsun(pozycje: readonly number[], odstep: number, min: number, max: number): number[] {
  const wynik: number[] = [];
  for (const p of pozycje) wynik.push(Math.max(p, (wynik.at(-1) ?? min - odstep) + odstep));
  let granica = max;
  for (let i = wynik.length - 1; i >= 0; i--) {
    wynik[i] = Math.min(wynik[i] ?? 0, granica);
    granica = (wynik[i] ?? 0) - odstep;
  }
  return wynik;
}

export function zawin(tekst: string, znakow: number): string[] {
  const linie: string[] = [];
  for (const slowo of tekst.split(' ')) {
    const ostatnia = linie.at(-1);
    if (ostatnia !== undefined && ostatnia.length + slowo.length < znakow) linie[linie.length - 1] = `${ostatnia} ${slowo}`;
    else linie.push(slowo);
  }
  return linie;
}

const tekst = (x: number, y: number, t: string, rozmiar: number, wyrownanie: 'lewo' | 'srodek' | 'prawo' = 'lewo', gruby = false): Element => ({ typ: 'tekst', x, y, tekst: t, rozmiar, wyrownanie, gruby });
const linia = (x1: number, y1: number, x2: number, y2: number, grubosc = 0.15, kreskowana = false): Element => ({ typ: 'linia', x1, y1, x2, y2, grubosc, kreskowana });

function rysunek(p: Panel): Element[] {
  const skala = Math.min(RYSUNEK.szerokosc / p.szerokosc, RYSUNEK.wysokosc / p.wysokosc);
  const [w, h] = [p.szerokosc * skala, p.wysokosc * skala];
  const lewo = RYSUNEK.x + (RYSUNEK.szerokosc - w) / 2;
  const dol = RYSUNEK.y + RYSUNEK.wysokosc;
  const X = (x: number) => (p.baza === 'lewa' ? lewo + x * skala : lewo + w - x * skala);
  const Y = (y: number) => dol - y * skala;
  const e: Element[] = [
    linia(lewo, dol - h, lewo + w, dol - h, 0.4), linia(lewo, dol, lewo + w, dol, 0.4),
    // Krawędź, od której się mierzy, jest pogrubiona.
    linia(X(0), dol - h, X(0), dol, 0.9), linia(X(p.szerokosc), dol - h, X(p.szerokosc), dol, 0.4),
    tekst(X(0), dol - h - 7, p.nazwaBazy, 3.4, 'srodek', true),
    tekst(lewo + w / 2, dol - h - 2, mm(p.szerokosc), 3.6, 'srodek', true),
    tekst(lewo + w + 2, dol - h / 2, mm(p.wysokosc), 3.6, 'lewo', true),
  ];
  // Wysokości rosną w górę, a na stronie `y` rośnie w dół.
  const wysokosci = [...new Set(p.otwory.map((o) => o.y))].sort((a, b) => b - a);
  const yOpisow = rozsun(wysokosci.map(Y), Math.min(3.4, RYSUNEK.wysokosc / Math.max(1, wysokosci.length)), RYSUNEK.y, dol);
  wysokosci.forEach((y, i) => {
    const yo = yOpisow[i] ?? Y(y);
    e.push(linia(lewo - 6, yo, lewo - 1, Y(y)), tekst(lewo - 7, yo + 1, mm(y), 2.9, 'prawo'));
  });
  const odleglosci = [...new Set(p.otwory.map((o) => o.x))].sort((a, b) => X(a) - X(b));
  const xOpisow = rozsun(odleglosci.map(X), 9, RYSUNEK.x - 10, RYSUNEK.x + RYSUNEK.szerokosc + 10);
  odleglosci.forEach((x, i) => {
    const xo = xOpisow[i] ?? X(x);
    e.push(linia(X(x), dol + 1, xo, dol + 5), tekst(xo, dol + 8.5, mm(x), 2.9, 'srodek'), linia(X(x), dol - h, X(x), dol, 0.08, true));
  });
  for (const o of p.otwory) {
    const r = Math.max(0.7, (mmNaSetne(o.srednica ?? 0) * skala) / 2);
    e.push({ typ: 'okrag', x: X(o.x), y: Y(o.y), r }, linia(X(o.x) - r - 0.8, Y(o.y), X(o.x) + r + 0.8, Y(o.y)), linia(X(o.x), Y(o.y) - r - 0.8, X(o.x), Y(o.y) + r + 0.8));
  }
  return e;
}

function tabela(p: Panel, otwory: readonly Otwor[], pierwszy: number): Element[] {
  const { x, y, wiersz } = TABELA;
  const wiersze = otwory.flatMap((o, i) => {
    const yw = y + (i + 2) * wiersz;
    return [
      tekst(x + KOLUMNY.lp, yw, String(pierwszy + i), 3, 'prawo'), tekst(x + KOLUMNY.dol, yw, mm(o.y), 3.2, 'prawo', true), tekst(x + KOLUMNY.baza, yw, mm(o.x), 3.2, 'prawo', true),
      tekst(x + KOLUMNY.otwor, yw, opisOtworu(o), 3), tekst(x + KOLUMNY.opis, yw, o.opis, 3), linia(x, yw + 1.3, STRONA.szerokosc - MARGINES, yw + 1.3, 0.05),
    ];
  });
  const yn = y + wiersz;
  return [
    tekst(x + KOLUMNY.lp, yn, 'Lp', 3, 'prawo', true), tekst(x + KOLUMNY.dol, yn, 'od dołu', 3, 'prawo', true),
    tekst(x + KOLUMNY.baza, yn, p.nazwaBazy === 'przód' ? 'od przodu' : 'od boku', 3, 'prawo', true), tekst(x + KOLUMNY.otwor, yn, 'otwór', 3, 'lewo', true), tekst(x + KOLUMNY.opis, yn, 'do czego', 3, 'lewo', true),
    linia(x, yn + 1.3, STRONA.szerokosc - MARGINES, yn + 1.3, 0.3), ...wiersze,
  ];
}

export function stronyWiercen(plan: PlanWiercen, mebel: string): Strona[] {
  if (plan.kolizje.length > 0) throw new Error('Plan ma kolizje, więc nie wolno go rysować.');
  const uwagi = plan.zawiasy.length > 0 ? ['Zawiasy CLIP top BLUMOTION 110° i prowadniki krzyżowe 37/32 według karty Bluma TD-032.', ...plan.uwagi] : plan.uwagi;
  const linieUwag = uwagi.flatMap((u) => zawin(u, 78));
  return plan.panele.flatMap((p) => {
    const czesci = Math.max(1, Math.ceil(p.otwory.length / TABELA.wierszy));
    return Array.from({ length: czesci }, (_, i): Strona => {
      const tytul = [mebel.trim(), p.nazwa].filter((x) => x !== '').join(': ');
      const od = i * TABELA.wierszy;
      const mieszczaSie = i === czesci - 1 && p.otwory.length - od + linieUwag.length < TABELA.wierszy;
      const yUwag = mieszczaSie ? TABELA.y + TABELA.wiersz * (TABELA.wierszy + 1) - linieUwag.length * 4 : 0;
      return {
        tytul,
        elementy: [
          tekst(MARGINES, 16, zawin(tytul, 95)[0] ?? '', 5.5, 'lewo', true),
          tekst(MARGINES, 22, `Wymiary w mm, od dołu i od krawędzi „${p.nazwaBazy}” do osi otworu.${czesci > 1 ? ` Część ${i + 1} z ${czesci}.` : ''}`, 3.4),
          ...rysunek(p), ...tabela(p, p.otwory.slice(od, od + TABELA.wierszy), od + 1),
          ...(mieszczaSie ? linieUwag.map((l, nr) => tekst(TABELA.x, yUwag + nr * 4, l, 2.9)) : []),
          tekst(MARGINES, STRONA.wysokosc - 8, 'Rysunek jest pomniejszony, nie mierz z wydruku. Obowiązują podane wymiary.', 3),
        ],
      };
    });
  });
}
