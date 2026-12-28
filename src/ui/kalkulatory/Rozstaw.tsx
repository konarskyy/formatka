import { luk, przekatna } from '../../core/kalkulatory/geometria';
import { type Rozstaw, rozstawElementow, rozstawOtworow } from '../../core/kalkulatory/rozstaw';
import type { Wynik } from '../../core/kalkulatory/wynik';
import { czytajLiczbe } from '../../core/lista/wiersz';
import { setneNaMm } from '../../core/model/jednostki';
import { liczba, wymiar } from '../format';
import { BrakWyniku, DuzaLiczba, Para, Pole, Uklad, usePola, Wybor } from './pola';

function Polozenia({ wynik, nazwa, szerokosc, dlugosc, opis }: { wynik: Wynik<Rozstaw>; nazwa: string; szerokosc: number; dlugosc: number; opis: string }) {
  if (wynik.bledy) return <BrakWyniku bledy={wynik.bledy} />;
  const { odstep, polozenia } = wynik.dane;
  return (
    <>
      <DuzaLiczba nazwa={nazwa} wartosc={`${liczba(setneNaMm(odstep), 2)} mm`} />
      <svg aria-hidden="true" viewBox="0 0 1000 60" className="mb-4 block w-full" preserveAspectRatio="none">
        <rect x="0" y="0" width="1000" height="60" className="fill-odpad" />
        {polozenia.map((x, i) => <rect key={i} x={(setneNaMm(x) / dlugosc) * 1000 - (szerokosc > 0 ? 0 : 1.5)} y="0" width={Math.max(3, (szerokosc / dlugosc) * 1000)} height="60" className="fill-kreska" />)}
      </svg>
      <p className="mb-1 font-semibold">{opis}</p>
      <ol className="flex flex-wrap gap-x-6 gap-y-1">
        {polozenia.map((x, i) => <li key={i}><span className="text-[12.5px] text-szary">{i + 1}.</span> <strong>{wymiar(x)}</strong></li>)}
      </ol>
      <p className="mt-3 text-[12.5px] text-szary">Każdy wymiar jest liczony od początku i zaokrąglony do 0,01 mm, więc błąd się nie sumuje.</p>
    </>
  );
}

export function RownyRozstaw() {
  const [p, ustaw] = usePola('rozstaw', { rodzaj: 'elementy', dlugosc: '', szerokosc: '', ile: '', brzegi: 'tak', odPoczatku: '', odKonca: '' });
  const elementy = p.rodzaj === 'elementy';
  const dlugosc = czytajLiczbe(p.dlugosc);
  const ile = czytajLiczbe(p.ile);
  const wynik = elementy
    ? rozstawElementow({ dlugosc, szerokosc: czytajLiczbe(p.szerokosc), ile, przyKrawedziach: p.brzegi === 'tak' })
    : rozstawOtworow({ dlugosc, odPoczatku: czytajLiczbe(p.odPoczatku), odKonca: czytajLiczbe(p.odKonca), ile });
  const w = { pola: p, ustaw, bledy: wynik.bledy };
  return (
    <Uklad
      formularz={<>
        <Wybor {...w} klucz="rodzaj" nazwa="Co rozkładasz" opcje={[['elementy', 'Elementy, np. listwy lub półki'], ['otwory', 'Otwory']]} />
        <Para><Pole {...w} klucz="dlugosc" nazwa="Cała długość" /><Pole {...w} klucz="ile" nazwa={elementy ? 'Liczba elementów' : 'Liczba otworów'} /></Para>
        {elementy ? <>
          <Pole {...w} klucz="szerokosc" nazwa="Szerokość jednego elementu" />
          <Wybor {...w} klucz="brzegi" nazwa="Przy krawędziach" opcje={[['tak', 'taki sam odstęp jak między elementami'], ['', 'elementy zaczynają się od krawędzi']]} />
        </> : <Para><Pole {...w} klucz="odPoczatku" nazwa="Pierwszy od początku" /><Pole {...w} klucz="odKonca" nazwa="Ostatni od końca" /></Para>}
      </>}
      wynik={<Polozenia wynik={wynik} dlugosc={dlugosc} szerokosc={elementy ? czytajLiczbe(p.szerokosc) : 0} nazwa={elementy ? 'Odstęp między elementami' : 'Odstęp między osiami otworów'} opis={elementy ? 'Początek każdego elementu od początku długości:' : 'Oś każdego otworu od początku długości:'} />}
    />
  );
}

export function PrzekatnaILuk() {
  const [p, ustaw] = usePola('przekatna', { dlugosc: '', szerokosc: '' });
  const [l, ustawL] = usePola('luk', { cieciwa: '', znane: 'wysokosc', wartosc: '' });
  const d = przekatna({ dlugosc: czytajLiczbe(p.dlugosc), szerokosc: czytajLiczbe(p.szerokosc) });
  const a = luk({ cieciwa: czytajLiczbe(l.cieciwa), znane: l.znane === 'promien' ? 'promien' : 'wysokosc', wartosc: czytajLiczbe(l.wartosc) });
  const wp = { pola: p, ustaw, bledy: d.bledy };
  const wl = { pola: l, ustaw: ustawL, bledy: a.bledy };
  return (
    <div className="flex flex-col gap-10">
      <div>
        <h2 className="mb-3 text-[17px] font-semibold">Przekątna prostokąta</h2>
        <Uklad
          formularz={<Para><Pole {...wp} klucz="dlugosc" nazwa="Długość" /><Pole {...wp} klucz="szerokosc" nazwa="Szerokość" /></Para>}
          wynik={d.bledy ? <BrakWyniku bledy={d.bledy} /> : <><DuzaLiczba nazwa="Przekątna" wartosc={`${wymiar(d.dane)} mm`} /><p>Korpus jest prostokątny, gdy obie przekątne mają ten wymiar.</p></>}
        />
      </div>
      <div className="border-t border-linia pt-6">
        <h2 className="mb-3 text-[17px] font-semibold">Łuk</h2>
        <Uklad
          formularz={<>
            <Pole {...wl} klucz="cieciwa" nazwa="Szerokość łuku" pomoc="W linii prostej od końca do końca." />
            <Para><Wybor {...wl} klucz="znane" nazwa="Znasz" opcje={[['wysokosc', 'wysokość łuku'], ['promien', 'promień']]} /><Pole {...wl} klucz="wartosc" nazwa={l.znane === 'promien' ? 'Promień' : 'Wysokość łuku'} /></Para>
          </>}
          wynik={a.bledy ? <BrakWyniku bledy={a.bledy} /> : <>
            <div className="flex flex-wrap gap-x-10">
              <DuzaLiczba nazwa="Promień" wartosc={`${wymiar(a.dane.promien)} mm`} />
              <DuzaLiczba nazwa="Wysokość łuku" wartosc={`${wymiar(a.dane.wysokosc)} mm`} />
              <DuzaLiczba nazwa="Długość po łuku" wartosc={`${wymiar(a.dane.dlugoscLuku)} mm`} />
            </div>
            <p className="mb-1 font-semibold">Punkty do trasowania łuku:</p>
            <table>
              <thead><tr className="border-b border-ramka text-right text-[12.5px]"><th className="pr-8">Od lewej</th><th>W górę</th></tr></thead>
              <tbody>{a.dane.punkty.map((x) => <tr key={x.x} className="border-b border-linia text-right"><td className="pr-8">{wymiar(x.x)}</td><td className="font-semibold">{wymiar(x.y)}</td></tr>)}</tbody>
            </table>
          </>}
        />
      </div>
    </div>
  );
}
