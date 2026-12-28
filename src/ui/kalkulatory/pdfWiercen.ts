import { type Strona, STRONA } from '../../core/kalkulatory/rysunekWiercen';
import pogrubionaUrl from '../../szablony/barlow-600.ttf?url';
import zwyklaUrl from '../../szablony/barlow-400.ttf?url';

const PT_NA_MM = 72 / 25.4;

async function czcionka(url: string): Promise<string> {
  const odp = await fetch(url);
  if (!odp.ok) throw new Error('Nie udało się wczytać czcionki do pliku PDF. Odśwież stronę i spróbuj ponownie.');
  return Array.from(new Uint8Array(await odp.arrayBuffer()), (b) => String.fromCharCode(b)).join('');
}

/** Ta sama treść co w podglądzie. Biblioteka PDF wczytuje się dopiero tutaj, bo jest duża. */
export async function pdfWiercen(strony: readonly Strona[]): Promise<ArrayBuffer> {
  const [{ jsPDF }, zwykla, pogrubiona] = await Promise.all([import('jspdf'), czcionka(zwyklaUrl), czcionka(pogrubionaUrl)]);
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  for (const [plik, tresc, styl] of [['barlow-400.ttf', zwykla, 'normal'], ['barlow-600.ttf', pogrubiona, 'bold']] as const) {
    pdf.addFileToVFS(plik, tresc);
    pdf.addFont(plik, 'Barlow', styl);
  }
  pdf.setProperties({ title: strony[0]?.tytul ?? 'Osie wierceń' });
  strony.forEach((s, i) => {
    if (i > 0) pdf.addPage([STRONA.szerokosc, STRONA.wysokosc], 'landscape');
    for (const e of s.elementy) {
      if (e.typ === 'tekst') {
        pdf.setFont('Barlow', e.gruby ? 'bold' : 'normal').setFontSize(e.rozmiar * PT_NA_MM);
        pdf.text(e.tekst, e.x, e.y, { align: e.wyrownanie === 'lewo' ? 'left' : e.wyrownanie === 'prawo' ? 'right' : 'center' });
      } else if (e.typ === 'linia') {
        pdf.setLineWidth(e.grubosc).setLineDashPattern(e.kreskowana ? [1, 1] : [], 0);
        pdf.line(e.x1, e.y1, e.x2, e.y2);
      } else {
        pdf.setLineWidth(0.2).setLineDashPattern([], 0);
        pdf.circle(e.x, e.y, e.r);
      }
    }
  });
  return pdf.output('arraybuffer');
}
