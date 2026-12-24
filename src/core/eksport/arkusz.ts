import { strToU8, zipSync } from 'fflate';
import type { SumaArtykulu } from '../lista/artykuly';
import { xml } from './ergosfera';

const NAGLOWEK = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const GLOWNA = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const RELACJE = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PACZKA = 'http://schemas.openxmlformats.org/package/2006';
const TYP = 'application/vnd.openxmlformats-officedocument.spreadsheetml';

/** Prosty plik .xlsx z jedną zakładką. Teksty zostają tekstami, więc numery nie tracą zer na początku, jak w CSV. */
export function utworzXlsx(zakladka: string, szerokosci: readonly number[], wiersze: readonly (readonly (string | number)[])[]): Uint8Array {
  const komorka = (v: string | number, w: number, k: number) => {
    const adres = `${String.fromCharCode(65 + k)}${w + 1}`;
    const styl = w === 0 ? ' s="1"' : '';
    return typeof v === 'number' ? `<c r="${adres}"${styl}><v>${v}</v></c>` : `<c r="${adres}"${styl} t="inlineStr"><is><t xml:space="preserve">${xml(v)}</t></is></c>`;
  };
  const pliki = {
    '[Content_Types].xml': `<Types xmlns="${PACZKA}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${TYP}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${TYP}.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${TYP}.styles+xml"/></Types>`,
    '_rels/.rels': `<Relationships xmlns="${PACZKA}/relationships"><Relationship Id="rId1" Type="${RELACJE}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `<workbook xmlns="${GLOWNA}" xmlns:r="${RELACJE}"><sheets><sheet name="${xml(zakladka)}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `<Relationships xmlns="${PACZKA}/relationships"><Relationship Id="rId1" Type="${RELACJE}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${RELACJE}/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': `<styleSheet xmlns="${GLOWNA}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs></styleSheet>`,
    'xl/worksheets/sheet1.xml': `<worksheet xmlns="${GLOWNA}"><cols>${szerokosci.map((s, i) => `<col min="${i + 1}" max="${i + 1}" width="${s}" customWidth="1"/>`).join('')}</cols><sheetData>${wiersze.map((w, i) => `<row r="${i + 1}">${w.map((v, k) => komorka(v, i, k)).join('')}</row>`).join('')}</sheetData></worksheet>`,
  };
  return zipSync(Object.fromEntries(Object.entries(pliki).map(([nazwa, tresc]) => [nazwa, strToU8(NAGLOWEK + tresc)])));
}

export function arkuszArtykulow(sumy: readonly SumaArtykulu[]): Uint8Array {
  return utworzXlsx('Artykuły', [8, 14, 18, 90, 22, 50], [
    ['Ilość', 'Nr ident.', 'Nr art.', 'Oznaczenie', 'Kolor/Powierzchnia', 'Meble'],
    ...sumy.map((s) => [s.ilosc, s.nrIdent, s.nrArt, s.nazwa, s.kolor, s.meble.map((m) => `${m.mebel}: ${String(m.ilosc).replace('.', ',')}`).join(', ')]),
  ]);
}
