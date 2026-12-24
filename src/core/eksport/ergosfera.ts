import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import type { Formatka, Material } from '../model/schemat';

/** Formularz ma 120 pozycji, od wiersza 20 do 139. */
export const MAKS_POZYCJI = 120;
const PIERWSZY_WIERSZ = 20;
const ARKUSZ = 'xl/worksheets/sheet1.xml';

export interface DaneZamowienia {
  zamawiajacy: string;
  telefon: string;
  email: string;
  /** Tak, jak ma być widoczna w pliku, np. 24.12.2026. */
  data: string;
  nazwa: string;
  plyta: string;
  obrzeze: string;
}

export function opisPlyty(m: Material): string {
  const grubosc = `${String(m.grubosc).replace('.', ',')} mm`;
  return m.nazwa.includes(grubosc) ? m.nazwa : `${m.nazwa}, ${grubosc}`;
}

/** Dzieli długą listę na kolejne formularze. */
export function podzielNaFormularze(formatki: readonly Formatka[]): Formatka[][] {
  return Array.from({ length: Math.ceil(formatki.length / MAKS_POZYCJI) }, (_, i) => formatki.slice(i * MAKS_POZYCJI, (i + 1) * MAKS_POZYCJI));
}

export const xml = (t: string) => t
  // Znaki sterujące są w XML niedozwolone i Excel odrzuciłby cały plik.
  // eslint-disable-next-line no-control-regex
  .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

/**
 * Wypełnia formularz Ergosfery. Wymiary są gotowe, po oklejeniu, czyli takie same jak na liście.
 * Układ komórek pochodzi z formularza używanego przez firmę; w szablonie poprawiono uszkodzone formuły.
 */
export function wypelnijFormularz(szablon: Uint8Array, dane: DaneZamowienia, formatki: readonly Formatka[]): Uint8Array {
  if (formatki.length === 0) throw new Error('Lista jest pusta.');
  if (formatki.length > MAKS_POZYCJI) throw new Error(`Formularz mieści ${MAKS_POZYCJI} pozycji.`);

  const wartosci = new Map<string, string | number>([
    ['C5', dane.zamawiajacy], ['C6', dane.telefon], ['C7', dane.email], ['C9', dane.data], ['C10', dane.nazwa], ['C13', dane.plyta], ['C14', dane.obrzeze],
  ]);
  for (const [i, f] of formatki.entries()) {
    const w = PIERWSZY_WIERSZ + i;
    const { dluga1, dluga2, krotka1, krotka2 } = f.oklejenie;
    wartosci.set(`B${w}`, f.opis).set(`C${w}`, f.dlugosc).set(`D${w}`, f.szerokosc).set(`E${w}`, f.sztuki).set(`K${w}`, f.uwagi);
    for (const [kolumna, okleina] of [['G', dluga1], ['H', dluga2], ['I', krotka1], ['J', krotka2]] as const) {
      // Rodzaje 1 i 2 są w formularzu liczbami.
      if (okleina) wartosci.set(`${kolumna}${w}`, /^\d+$/.test(okleina.rodzaj) ? Number(okleina.rodzaj) : okleina.rodzaj);
    }
  }

  const pliki = unzipSync(szablon);
  const arkusz = pliki[ARKUSZ];
  if (!arkusz) throw new Error('Uszkodzony szablon formularza.');
  const doWpisania = new Map([...wartosci].filter(([, v]) => v !== ''));
  const nowy = strFromU8(arkusz).replace(/<c r="([A-Z]+\d+)"( s="\d+")?\/>/g, (cala, adres: string, styl: string | undefined) => {
    const v = doWpisania.get(adres);
    if (v === undefined) return cala;
    doWpisania.delete(adres);
    return typeof v === 'number'
      ? `<c r="${adres}"${styl ?? ''}><v>${v}</v></c>`
      : `<c r="${adres}"${styl ?? ''} t="inlineStr"><is><t xml:space="preserve">${xml(v)}</t></is></c>`;
  });
  if (doWpisania.size > 0) throw new Error(`Szablon nie ma pustych komórek ${[...doWpisania.keys()].join(', ')}.`);
  return zipSync({ ...pliki, [ARKUSZ]: strToU8(nowy) });
}
