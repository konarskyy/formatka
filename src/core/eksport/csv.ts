import { czyPusty, type Wiersz } from '../lista/wiersz';

const NAGLOWEK = ['Opis', 'Długość', 'Szerokość', 'Grubość', 'Sztuk', 'Oklejanie', '', '', '', 'Cecha elementu'];
const komorka = (t: string) => (/[;"\n\r]/.test(t) ? `"${t.replaceAll('"', '""')}"` : t);

/** CSV dla polskiego Excela: średniki, przecinek dziesiętny i BOM. Ten sam plik można wczytać z powrotem. */
export function naCsv(wiersze: readonly Wiersz[], grubosc: number): string {
  const dane = wiersze.filter((w) => !czyPusty(w)).map((w) => [w.opis, w.dlugosc, w.szerokosc, String(grubosc).replace('.', ','), w.sztuki, ...w.krawedzie, w.uwagi]);
  return `\ufeff${[NAGLOWEK, ...dane].map((w) => w.map(komorka).join(';')).join('\r\n')}\r\n`;
}
