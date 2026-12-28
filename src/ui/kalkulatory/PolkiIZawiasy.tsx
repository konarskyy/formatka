import { useState } from 'react';
import { type Strona, STRONA, stronyWiercen } from '../../core/kalkulatory/rysunekWiercen';
import { planWiercen } from '../../core/kalkulatory/wiercenia';
import { tekstMm } from '../../core/kalkulatory/wynik';
import { ZASTOSOWANIA } from '../../core/kalkulatory/zawiasy';
import { czytajLiczbe } from '../../core/lista/wiersz';
import { liczba, wymiar } from '../format';
import { pobierz } from '../pobierz';
import { BrakWyniku, czytajListe, czytajPolozenie, DuzaLiczba, Para, Pole, Uklad, usePola, Wybor, Zaznacz, Zrodlo } from './pola';

const KOTWICA = { lewo: 'start', srodek: 'middle', prawo: 'end' } as const;

function Podglad({ strona }: { strona: Strona }) {
  return (
    <svg role="img" aria-label={strona.tytul} viewBox={`0 0 ${STRONA.szerokosc} ${STRONA.wysokosc}`} className="mb-4 block w-full rounded-md border border-linia bg-tlo font-rysunek">
      {strona.elementy.map((e, i) => {
        if (e.typ === 'tekst') return <text key={i} x={e.x} y={e.y} fontSize={e.rozmiar} textAnchor={KOTWICA[e.wyrownanie]} fontWeight={e.gruby ? 600 : 400} className="fill-tusz">{e.tekst}</text>;
        if (e.typ === 'okrag') return <circle key={i} cx={e.x} cy={e.y} r={e.r} className="fill-none stroke-tusz" strokeWidth={0.2} />;
        return <line key={i} x1={e.x1} y1={e.y1} x2={e.x2} y2={e.y2} strokeWidth={e.grubosc} strokeDasharray={e.kreskowana ? '1 1' : undefined} className="stroke-tusz" />;
      })}
    </svg>
  );
}

export function PolkiIZawiasy() {
  const [p, ustaw] = usePola('wiercenia', {
    mebel: '', wysokoscBoku: '', glebokoscBoku: '', gruboscBoku: '18', wieniec: '18',
    zPolkami: 'tak', ilePolek: '1', spodyPolek: '', gruboscPolki: '18', cofnieciePolki: '', osPodporki: '', srednicaPodporki: '5', glebokoscPodporki: '', podporkaPrzod: '37', podporkaTyl: '37',
    zFrontem: 'tak', zastosowanie: 'nakladany', strona: 'lewa', wysokoscFrontu: '', szerokoscFrontu: '', gruboscFrontu: '18', material: 'wiorowa', nalozenie: '', dolFrontu: '0',
    osie: '', zawiasOdDolu: '100', zawiasOdGory: '100', mocowanie: 'expando', kolkiPuszki: 'tak', podniesienie: '',
  });
  const [blad, setBlad] = useState('');
  const n = (k: keyof typeof p) => czytajLiczbe(p[k]);
  const wynik = planWiercen({
    wysokoscBoku: n('wysokoscBoku'), glebokoscBoku: n('glebokoscBoku'), gruboscBoku: n('gruboscBoku'), wieniec: n('wieniec'),
    zPolkami: p.zPolkami === 'tak', spodyPolek: czytajListe(p.spodyPolek), ilePolek: p.spodyPolek.trim() === '' ? n('ilePolek') : 1, gruboscPolki: n('gruboscPolki'), cofnieciePolki: n('cofnieciePolki'),
    osPodporki: n('osPodporki'), srednicaPodporki: n('srednicaPodporki'), glebokoscPodporki: n('glebokoscPodporki'), podporkaPrzod: n('podporkaPrzod'), podporkaTyl: n('podporkaTyl'),
    zFrontem: p.zFrontem === 'tak', zastosowanie: p.zastosowanie as 'nakladany', strona: p.strona as 'lewa', wysokoscFrontu: n('wysokoscFrontu'), szerokoscFrontu: n('szerokoscFrontu'), gruboscFrontu: n('gruboscFrontu'),
    material: p.material as 'mdf', nalozenie: czytajPolozenie(p.nalozenie), dolFrontu: czytajPolozenie(p.dolFrontu), osie: czytajListe(p.osie), zawiasOdDolu: n('zawiasOdDolu'), zawiasOdGory: n('zawiasOdGory'),
    mocowanie: p.mocowanie as 'expando', kolkiPuszki: p.kolkiPuszki === 'tak', podniesienie: p.podniesienie === '' ? null : Number(p.podniesienie),
  });
  const w = { pola: p, ustaw, bledy: wynik.bledy };
  const plan = wynik.dane;
  const strony = plan && plan.kolizje.length === 0 ? stronyWiercen(plan, p.mebel) : [];
  const wpuszczany = p.zastosowanie === 'wpuszczany';

  const zapisz = () => {
    setBlad('');
    import('./pdfWiercen').then(({ pdfWiercen }) => pdfWiercen(strony)).then(
      (plik) => { pobierz(`${p.mebel.trim() || 'Mebel'} osie wierceń.pdf`, plik, 'application/pdf'); },
      (e: unknown) => { setBlad(e instanceof Error ? e.message : String(e)); },
    );
  };

  return (
    <Uklad
      formularz={<>
        <Pole {...w} klucz="mebel" nazwa="Nazwa mebla" tekstowe />
        <h2 className="text-[13.5px] font-semibold">Bok korpusu</h2>
        <Para><Pole {...w} klucz="wysokoscBoku" nazwa="Wysokość boku" /><Pole {...w} klucz="glebokoscBoku" nazwa="Głębokość boku" /></Para>
        <Para><Pole {...w} klucz="gruboscBoku" nazwa="Grubość boku" /><Pole {...w} klucz="wieniec" nazwa="Grubość wieńców" pomoc="Wpisz 0, jeśli leżą na bokach." /></Para>

        <h2 className="mt-2 border-t border-linia pt-4 text-[13.5px] font-semibold">Półki</h2>
        <Zaznacz {...w} klucz="zPolkami" nazwa="Są półki na podpórkach" />
        {p.zPolkami === 'tak' ? <>
          <Para><Pole {...w} klucz="ilePolek" nazwa="Liczba półek" pomoc="Rozłożą się równo." /><Pole {...w} klucz="gruboscPolki" nazwa="Grubość półki" /></Para>
          <Pole {...w} klucz="spodyPolek" nazwa="Własne wysokości półek" tekstowe pomoc="Spód półki od dołu boku, oddzielone spacją. Puste pole: równo." />
          <Pole {...w} klucz="cofnieciePolki" nazwa="Cofnięcie półki od przodu" />
          <Para><Pole {...w} klucz="podporkaPrzod" nazwa="Otwór od przodu" /><Pole {...w} klucz="podporkaTyl" nazwa="Otwór od tyłu" /></Para>
          <Para><Pole {...w} klucz="srednicaPodporki" nazwa="Średnica otworu" /><Pole {...w} klucz="glebokoscPodporki" nazwa="Głębokość otworu" pomoc="Według Twojej podpórki." /></Para>
          <Pole {...w} klucz="osPodporki" nazwa="Oś otworu poniżej spodu półki" pomoc="Według Twojej podpórki. Zwykły kołek 5 mm: 2,5." />
        </> : null}

        <h2 className="mt-2 border-t border-linia pt-4 text-[13.5px] font-semibold">Front na zawiasach</h2>
        <Zaznacz {...w} klucz="zFrontem" nazwa="Jest front na zawiasach" />
        {p.zFrontem === 'tak' ? <>
          <p className="text-[12.5px] text-szary">Zawias Blum CLIP top BLUMOTION 110°, prowadnik krzyżowy 37/32.</p>
          <Para>
            <Wybor {...w} klucz="zastosowanie" nazwa="Rodzaj" opcje={Object.entries(ZASTOSOWANIA).map(([k, z]) => [k, z.nazwa] as const)} ustaw={(z) => { ustaw({ ...z, podniesienie: '' }); }} />
            <Wybor {...w} klucz="strona" nazwa="Zawiasy po stronie" opcje={[['lewa', 'lewej'], ['prawa', 'prawej'], ['obie', 'obu, dwoje drzwi']]} />
          </Para>
          <Para><Pole {...w} klucz="wysokoscFrontu" nazwa="Wysokość frontu" /><Pole {...w} klucz="szerokoscFrontu" nazwa="Szerokość frontu" pomoc={p.strona === 'obie' ? 'Jednego skrzydła.' : ''} /></Para>
          <Para><Pole {...w} klucz="gruboscFrontu" nazwa="Grubość frontu" /><Wybor {...w} klucz="material" nazwa="Materiał frontu" opcje={[['wiorowa', 'płyta wiórowa'], ['mdf', 'MDF']]} /></Para>
          <Para><Pole {...w} klucz="nalozenie" nazwa={wpuszczany ? 'Szczelina przy boku' : 'Nałożenie na bok'} /><Pole {...w} klucz="dolFrontu" nazwa="Dół frontu nad dołem boku" pomoc="Ujemny, gdy front jest niżej." /></Para>
          <Para><Pole {...w} klucz="zawiasOdDolu" nazwa="Dolny zawias od dołu" /><Pole {...w} klucz="zawiasOdGory" nazwa="Górny zawias od góry" /></Para>
          <Pole {...w} klucz="osie" nazwa="Własne osie zawiasów" tekstowe pomoc="Od dołu frontu, oddzielone spacją. Puste pole: równo." />
          <Wybor {...w} klucz="mocowanie" nazwa="Mocowanie prowadnika" opcje={[['expando', 'EXPANDO lub INSERTA, otwory Ø5'], ['wkrety', 'wkręty, same osie']]} ustaw={(z) => { ustaw({ ...z, podniesienie: '' }); }} />
          <Zaznacz {...w} klucz="kolkiPuszki" nazwa="Puszka INSERTA lub wbijana, z otworami Ø8" />
        </> : null}
      </>}
      wynik={wynik.bledy ? <BrakWyniku bledy={wynik.bledy} /> : <>
        {plan && plan.puszka ? (
          <div className="flex flex-wrap items-start gap-x-10">
            <DuzaLiczba nazwa="Zawiasy na front" wartosc={String(plan.zawiasy.length)} />
            <DuzaLiczba nazwa="Puszka od krawędzi" wartosc={`${tekstMm(plan.puszka.tb)} mm`} />
            <DuzaLiczba nazwa="Waga frontu około" wartosc={`${liczba(plan.waga ?? 0, 1)} kg`} />
            {plan.mozliwe.length > 1
              ? <div className="w-60"><Wybor {...w} klucz="podniesienie" nazwa="Podniesienie prowadnika" opcje={plan.mozliwe.map((m, i) => [i === 0 ? '' : String(m.md), `${m.md} mm, puszka ${tekstMm(m.tb)} mm`] as const)} /></div>
              : <DuzaLiczba nazwa="Podniesienie prowadnika" wartosc={`${plan.puszka.md} mm`} />}
          </div>
        ) : null}
        {plan && plan.zawiasy.length > 0 ? <p className="mb-2">Osie zawiasów od dołu frontu: <strong>{plan.zawiasy.map(wymiar).join(' · ')}</strong></p> : null}
        {plan && plan.polki.length > 0 ? <p className="mb-2">Spód półek od dołu boku: <strong>{plan.polki.map(wymiar).join(' · ')}</strong></p> : null}
        {plan && plan.kolizje.length > 0 ? (
          <div role="alert" className="my-4 rounded-md border border-blad bg-blad/8 p-4 font-medium text-blad">
            <p>Tak nie da się tego zmontować, więc rysunek jest wyłączony.</p>
            <ul className="mt-1 list-disc pl-6">{plan.kolizje.map((k) => <li key={k}>{k}</li>)}</ul>
          </div>
        ) : <>
          <div className="my-4 flex flex-wrap items-center gap-4"><button type="button" className="przycisk przycisk-glowny" onClick={zapisz}>Zapisz PDF z osiami wierceń</button>{blad ? <p role="alert" className="font-medium text-blad">{blad}</p> : null}</div>
          {strony.map((s, i) => <Podglad key={i} strona={s} />)}
        </>}
        {p.zFrontem === 'tak' ? <Zrodlo href="https://publications.blum.com/2026/catalogue/en/71/">karta Bluma TD-032 i katalog, strony 71, 146, 732 i 734</Zrodlo> : null}
      </>}
    />
  );
}
