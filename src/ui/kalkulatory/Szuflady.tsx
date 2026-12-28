import { useState } from 'react';
import { opisPlyty } from '../../core/eksport/ergosfera';
import { opisZMeblem } from '../../core/import/tabela';
import { KATALOG, PROWADNICE, SYSTEMY } from '../../core/kalkulatory/systemySzuflad';
import { BOCZNE, type FormatkaSzuflady, szufladySkrzynkowe, szufladySystemowe, type WynikSzuflad } from '../../core/kalkulatory/szuflady';
import { tekstMm, type Wynik } from '../../core/kalkulatory/wynik';
import { czytajLiczbe } from '../../core/lista/wiersz';
import type { Zlecenie } from '../../core/lista/zlecenie';
import { nazwaTymczasowa } from '../../core/model/nazwaPlyty';
import type { Material } from '../../core/model/schemat';
import { akcje, pustyMaterial, useZlecenie } from '../../store/zlecenie';
import { odmien } from '../format';
import { BrakWyniku, DuzaLiczba, Para, Pole, Uklad, usePola, Wybor, Zrodlo } from './pola';

const NOWA = 'nowa';
/** Zlecenie, do którego trafią formatki, albo null, gdy kalkulator otwarto poza zleceniem. */
export type CelFormatek = { id: string; materialy: Material[] } | null;

function DodajDoZlecenia({ formatki, mebel, cel }: { formatki: FormatkaSzuflady[]; mebel: string; cel: CelFormatek }) {
  const [wybor, setWybor] = useState<Record<string, string>>({});
  const [dodano, setDodano] = useState<{ podpis: string; idWierszy: string[]; po: Zlecenie } | null>(null);
  const zlecenie = useZlecenie((s) => s.zlecenie);
  if (!cel) return <p className="mt-5">Aby dodać te formatki do zlecenia, otwórz kalkulatory z wnętrza zlecenia. Wpisane wymiary zostaną.</p>;
  const grubosci = [...new Set(formatki.map((f) => f.grubosc))];
  const plyta = (g: number) => {
    const pasujace = cel.materialy.filter((m) => m.grubosc === g);
    const w = wybor[g];
    return { pasujace, wybrana: w === NOWA || pasujace.some((m) => m.id === w) ? (w ?? NOWA) : (pasujace[0]?.id ?? NOWA) };
  };
  const podpis = JSON.stringify([formatki, mebel]);
  const dodaj = () => {
    const nowe = new Map(grubosci.filter((g) => plyta(g).wybrana === NOWA).map((g) => [g, { ...pustyMaterial(), nazwa: nazwaTymczasowa(g, cel.materialy), grubosc: g }]));
    const idWierszy = akcje.importuj(formatki.map((f) => ({
      opis: opisZMeblem(mebel, f.opis), dlugosc: tekstMm(f.dlugosc), szerokosc: tekstMm(f.szerokosc), sztuki: String(f.sztuki), uwagi: f.uwagi,
      obrot: true, krawedzie: ['', '', '', ''], materialId: nowe.get(f.grubosc)?.id ?? plyta(f.grubosc).wybrana,
    })), [...nowe.values()], []);
    setDodano({ podpis, idWierszy, po: useZlecenie.getState().zlecenie });
  };
  // Drugie kliknięcie nie może dopisać tych samych formatek, chyba że dodanie cofnięto.
  const swieze = dodano?.podpis === podpis && zlecenie.wiersze.some((w) => dodano.idWierszy.includes(w.id));
  return (
    <div className="mt-5 flex flex-col gap-4 border border-linia bg-pasek p-4 rounded-md">
      {grubosci.map((g) => {
        const { pasujace, wybrana } = plyta(g);
        return (
          <label key={g} className="text-[13px] font-medium">Płyta {tekstMm(g)} mm
            <select className="pole mt-1 font-normal" value={wybrana} onChange={(e) => { setWybor({ ...wybor, [g]: e.target.value }); }}>
              {pasujace.map((m) => <option key={m.id} value={m.id}>{opisPlyty(m)}</option>)}
              <option value={NOWA}>nowa płyta {tekstMm(g)} mm, wzór wpiszesz później</option>
            </select>
          </label>
        );
      })}
      <div className="flex flex-wrap items-center gap-4">
        <button type="button" className="przycisk przycisk-glowny" disabled={swieze} onClick={dodaj}>Dodaj do zlecenia</button>
        {swieze ? <p role="status" className="font-semibold">Dodano {formatki.length} {odmien(formatki.length, 'pozycję', 'pozycje', 'pozycji')}. <a href={`#/zlecenie/${cel.id}`} className="odnosnik">Pokaż listę</a>{zlecenie === dodano.po ? <button type="button" className="ml-3 odnosnik" onClick={akcje.cofnij}>Cofnij</button> : null}</p> : null}
      </div>
    </div>
  );
}

function Formatki({ wynik, mebel, cel, opisNl }: { wynik: Wynik<WynikSzuflad>; mebel: string; cel: CelFormatek; opisNl: string }) {
  if (wynik.bledy) return <BrakWyniku bledy={wynik.bledy} />;
  const { lw, nl, formatki, strona } = wynik.dane;
  return (
    <>
      <div className="flex flex-wrap gap-x-10">
        <DuzaLiczba nazwa="Szerokość wewnątrz korpusu" wartosc={`${tekstMm(lw)} mm`} />
        <DuzaLiczba nazwa={opisNl} wartosc={`${tekstMm(nl)} mm`} />
      </div>
      <table className="w-full text-[14px]">
        <thead><tr className="border-b border-ramka text-left text-[12.5px] text-szary *:font-medium"><th className="py-1">Formatka</th><th className="text-right">Długość</th><th className="text-right">Szerokość</th><th className="text-right">Grubość</th><th className="text-right">Sztuk</th></tr></thead>
        <tbody>
          {formatki.map((f) => (
            <tr key={f.opis} className="border-b border-linia align-top">
              <td className="py-1.5 pr-2">{f.opis}{f.uwagi ? <span className="block text-[12.5px] text-szary">{f.uwagi}</span> : null}</td>
              <td className="py-1.5 text-right text-[16px] font-semibold">{tekstMm(f.dlugosc)}</td><td className="py-1.5 text-right text-[16px] font-semibold">{tekstMm(f.szerokosc)}</td>
              <td className="py-1.5 text-right">{tekstMm(f.grubosc)}</td><td className="py-1.5 text-right font-semibold">{f.sztuki}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-[12.5px] text-szary">Długość biegnie wzdłuż usłojenia. Fronty szuflad nie są liczone.</p>
      <DodajDoZlecenia formatki={formatki} mebel={mebel} cel={cel} />
      {strona === null ? null : <Zrodlo href={`${KATALOG}${strona}/`}>katalog Bluma, strona {strona}</Zrodlo>}
    </>
  );
}

const KORPUS = { mebel: '', szerokosc: '', bok: '18', glebokosc: '', ile: '1' };

function PolaKorpusu(w: Omit<Parameters<typeof Pole<typeof KORPUS>>[0], 'klucz' | 'nazwa'>) {
  return (
    <>
      <Pole {...w} klucz="mebel" nazwa="Nazwa mebla" tekstowe pomoc="Pojawi się na początku opisu formatek." />
      <Para><Pole {...w} klucz="szerokosc" nazwa="Szerokość korpusu" pomoc="Z zewnątrz, razem z bokami." /><Pole {...w} klucz="bok" nazwa="Grubość boku korpusu" /></Para>
      <Para><Pole {...w} klucz="glebokosc" nazwa="Głębokość wewnątrz" pomoc="Od przodu boku do pleców." /><Pole {...w} klucz="ile" nazwa="Liczba szuflad" /></Para>
    </>
  );
}

const liczbyKorpusu = (p: typeof KORPUS) => ({ szerokosc: czytajLiczbe(p.szerokosc), bok: czytajLiczbe(p.bok), glebokosc: czytajLiczbe(p.glebokosc), ile: czytajLiczbe(p.ile) });
const opcjeNl = (nl: readonly number[]) => [['', 'najdłuższa, która się mieści'], ...nl.map((x) => [String(x), `${x} mm`])] as [string, string][];

export function SzufladySystemowe({ cel }: { cel: CelFormatek }) {
  const [k, ustawK] = usePola('korpus', KORPUS);
  const [p, ustaw] = usePola('systemowe', { system: 'legrabox', wysokosc: 'M', nl: '' });
  const system = SYSTEMY.find((s) => s.id === p.system) ?? SYSTEMY[0];
  const wynik = szufladySystemowe({ ...liczbyKorpusu(k), system: p.system, wysokosc: p.wysokosc, nl: p.nl === '' ? null : Number(p.nl) });
  const w = { pola: p, ustaw, bledy: wynik.bledy };
  const wysokosc = system?.wysokosci.find((x) => x.nazwa === p.wysokosc);
  return (
    <Uklad
      formularz={<>
        <PolaKorpusu pola={k} ustaw={ustawK} bledy={wynik.bledy} />
        <Para>
          <Wybor {...w} klucz="system" nazwa="System Blum" opcje={SYSTEMY.map((s) => [s.id, s.nazwa] as const)} ustaw={(z) => { ustaw({ ...z, wysokosc: SYSTEMY.find((s) => s.id === z.system)?.wysokosci.some((x) => x.nazwa === p.wysokosc) ? p.wysokosc : 'M', nl: '' }); }} />
          <Wybor {...w} klucz="wysokosc" nazwa="Wysokość boku" opcje={(system?.wysokosci ?? []).map((x) => [x.nazwa, x.nazwa] as const)} ustaw={(z) => { ustaw({ ...z, nl: '' }); }} />
        </Para>
        <Wybor {...w} klucz="nl" nazwa="Długość prowadnicy" opcje={opcjeNl(wysokosc?.nl ?? [])} />
        <p className="text-[12.5px] text-szary">Dno i ścianka tylna są z płyty 16 mm, bo tylko dla niej Blum podaje wymiary. Stalowa ścianka tylna wymaga innego dna.</p>
      </>}
      wynik={<Formatki wynik={wynik} mebel={k.mebel} cel={cel} opisNl="Prowadnica" />}
    />
  );
}

export function SzufladySkrzynkowe({ cel }: { cel: CelFormatek }) {
  const [k, ustawK] = usePola('korpus', KORPUS);
  const [p, ustaw] = usePola('skrzynkowe', { prowadnica: 'movento760', nl: '', miejsce: '', dlugoscSzuflady: '', wysokosc: '', grubosc: '16', gruboscDna: '', rowek: '', luzDna: '' });
  const boczne = p.prowadnica === BOCZNE;
  const prowadnica = PROWADNICE.find((x) => x.id === p.prowadnica);
  const wynik = szufladySkrzynkowe({
    ...liczbyKorpusu(k), prowadnica: p.prowadnica, nl: p.nl === '' ? null : Number(p.nl),
    miejsce: boczne ? czytajLiczbe(p.miejsce) : null, dlugoscSzuflady: boczne ? czytajLiczbe(p.dlugoscSzuflady) : null,
    wysokosc: czytajLiczbe(p.wysokosc), grubosc: czytajLiczbe(p.grubosc), gruboscDna: czytajLiczbe(p.gruboscDna), rowek: czytajLiczbe(p.rowek), luzDna: czytajLiczbe(p.luzDna),
  });
  const w = { pola: p, ustaw, bledy: wynik.bledy };
  return (
    <Uklad
      formularz={<>
        <PolaKorpusu pola={k} ustaw={ustawK} bledy={wynik.bledy} />
        <Wybor {...w} klucz="prowadnica" nazwa="Prowadnice" opcje={[...PROWADNICE.map((x) => [x.id, x.nazwa] as const), [BOCZNE, 'Inne, boczne (np. kulkowe)'] as const]} ustaw={(z) => { ustaw({ ...z, nl: '' }); }} />
        {boczne
          ? <Para><Pole {...w} klucz="miejsce" nazwa="Miejsce na prowadnicę" pomoc="Z jednej strony, z karty prowadnicy." /><Pole {...w} klucz="dlugoscSzuflady" nazwa="Długość szuflady" /></Para>
          : <Wybor {...w} klucz="nl" nazwa="Długość prowadnicy" opcje={opcjeNl(prowadnica?.nl ?? [])} />}
        <Para><Pole {...w} klucz="wysokosc" nazwa="Wysokość skrzynki" /><Pole {...w} klucz="grubosc" nazwa="Grubość ścianek" /></Para>
        <Para><Pole {...w} klucz="gruboscDna" nazwa="Grubość dna" /><Pole {...w} klucz="rowek" nazwa="Głębokość rowka na dno" /></Para>
        <Pole {...w} klucz="luzDna" nazwa="Luz dna" pomoc="O ile razem dno ma być mniejsze od miejsca w rowkach." />
      </>}
      wynik={<>
        <Formatki wynik={wynik} mebel={k.mebel} cel={cel} opisNl={boczne ? 'Długość szuflady' : 'Prowadnica'} />
        {wynik.bledy ? null : <p className="mt-3 text-[14px]">Boki idą na całą długość, przód i tył są między nimi, a dno siedzi w rowku na czterech ściankach.{boczne ? '' : ' Spód dna musi być 12–15 mm nad dolną krawędzią boku. Skrzynka może być do 1,5 mm węższa, nigdy szersza.'}</p>}
      </>}
    />
  );
}
