import { czytajArtykuly } from '../core/import/artykuly';
import { nazwaMebla, podzielTabele } from '../core/import/tabela';
import { BladPliku, czytajPlikMebla } from '../core/import/xlsx';
import type { Artykul } from '../core/lista/artykuly';

export interface Import {
  nazwa: string;
  /** Dopisywana przed opisem każdej formatki. */
  mebel: string;
  tabela: string[][];
  blad: string | null;
  /** null, gdy w pliku nie ma wykazu artykułów albo nie da się go odczytać. */
  artykuly: Artykul[] | null;
  bladArtykulow: string | null;
}

/** CSV z Excela bywa zapisany w Windows-1250. */
function czytajTekst(bajty: ArrayBuffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bajty);
  } catch {
    return new TextDecoder('windows-1250').decode(bajty);
  }
}

/** Lista z CSV albo wklejona. Opisy z CSV tej aplikacji mają już nazwę mebla. */
export const importTekstu = (nazwa: string, tekst: string): Import => {
  const tabela = podzielTabele(tekst);
  return { nazwa, mebel: '', tabela, blad: tabela.length === 0 ? 'Lista w pliku jest pusta.' : null, artykuly: null, bladArtykulow: null };
};

export async function czytajPlik(plik: File): Promise<Import> {
  try {
    const bajty = await plik.arrayBuffer();
    if (/\.(csv|txt)$/i.test(plik.name)) return importTekstu(plik.name, czytajTekst(bajty));
    const { lista, bladListy, artykuly: tabela } = czytajPlikMebla(new Uint8Array(bajty));
    const artykuly = tabela && czytajArtykuly(tabela);
    return {
      nazwa: plik.name, mebel: nazwaMebla(plik.name), tabela: lista, artykuly,
      blad: bladListy ?? (lista.length === 0 ? 'Lista w pliku jest pusta.' : null),
      bladArtykulow: tabela && !artykuly ? 'w wykazie artykułów brakuje kolumny „Ilość” albo „Nr ident.”.' : null,
    };
  } catch (e) {
    if (!(e instanceof BladPliku)) console.error(e);
    const blad = e instanceof BladPliku ? e.message : 'Nie udało się odczytać pliku.';
    return { nazwa: plik.name, mebel: '', tabela: [], blad, artykuly: null, bladArtykulow: blad };
  }
}
