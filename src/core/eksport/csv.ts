import { czyPusty, type Wiersz } from '../lista/wiersz';

const NAGLOWEK = ['Opis', 'Długość', 'Szerokość', 'Sztuk', 'Oklejanie', '', '', '', 'Uwagi'];
const komorka = (t: string) => (/[;"\n\r]/.test(t) ? `"${t.replaceAll('"', '""')}"` : t);

/** CSV dla polskiego Excela: średniki, przecinek dziesiętny i BOM. Ten sam plik można wczytać z powrotem. */
export function naCsv(wiersze: readonly Wiersz[]): string {
  const dane = wiersze.filter((w) => !czyPusty(w)).map((w) => [w.opis, w.dlugosc, w.szerokosc, w.sztuki, ...w.krawedzie, w.uwagi]);
  return `\ufeff${[NAGLOWEK, ...dane].map((w) => w.map(komorka).join(';')).join('\r\n')}\r\n`;
}
