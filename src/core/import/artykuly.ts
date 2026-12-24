import type { Artykul } from '../lista/artykuly';

const KOLUMNY: readonly (readonly [keyof Artykul, RegExp])[] = [
  ['ilosc', /^ilość/i],
  ['nrIdent', /^nr ident/i],
  ['nrArt', /^nr art/i],
  ['nazwa', /^oznaczenie/i],
  ['kolor', /^kolor/i],
];

/** Czyta zakładkę „Wykaz artykułów skumulowany”. Zwraca null, gdy nie ma w niej kolumn z ilością i numerem identyfikacyjnym. */
export function czytajArtykuly(tabela: readonly (readonly string[])[]): Artykul[] | null {
  const nrNaglowka = tabela.findIndex((w) => w.some((x) => /^ilość/i.test(x)) && w.some((x) => /^nr ident/i.test(x)));
  const naglowek = tabela[nrNaglowka];
  if (!naglowek) return null;
  const numery = new Map(KOLUMNY.map(([pole, wzor]) => [pole, naglowek.findIndex((x) => wzor.test(x))]));
  return tabela.slice(nrNaglowka + 1).map((w) => {
    const pole = (p: keyof Artykul) => w[numery.get(p) ?? -1] ?? '';
    return { ilosc: pole('ilosc'), nrIdent: pole('nrIdent'), nrArt: pole('nrArt'), nazwa: pole('nazwa'), kolor: pole('kolor') };
  }).filter((a) => Object.values(a).some((x) => x !== ''));
}
