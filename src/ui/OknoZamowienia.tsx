import { useEffect, useState } from 'react';
import { naCsv } from '../core/eksport/csv';
import { opisPlyty, podzielNaFormularze, wypelnijFormularz } from '../core/eksport/ergosfera';
import { brakWCechach } from '../core/lista/cechy';
import { numeryPozycji } from '../core/lista/kody';
import { czyPusty } from '../core/lista/wiersz';
import { podsumujWiersze, type Zlecenie } from '../core/lista/zlecenie';
import { wzorObrzeza, wzorPlyty } from '../core/model/nazwaPlyty';
import type { Formatka, Material } from '../core/model/schemat';
import type { RozkrojMaterialu } from '../core/rozkroj/rozkroj';
import type { Kontakt } from '../db/baza';
import { czytajKontakt, zapiszKontakt } from '../db/zlecenia';
import { akcje } from '../store/zlecenie';
import szablonUrl from '../szablony/ergosfera.xlsx?url';
import { CechyElementu } from './CechyElementu';
import { odmien } from './format';
import { Okno } from './Okno';
import { pobierz } from './pobierz';
import { KodPlyty, type NowyKod, OknoNowegoKodu } from './KodPlyty';

const TYP_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

const maOkleine = (f: Formatka) => Object.values(f.oklejenie).some((x) => x !== null);

export function OknoZamowienia({ zlecenie, rozkroje, gotowe, onZamknij }: { zlecenie: Zlecenie; rozkroje: RozkrojMaterialu[]; gotowe: boolean; onZamknij: () => void }) {
  const [kontakt, setKontakt] = useState<Kontakt | null>(null);
  const [data, setData] = useState(() => new Date().toLocaleDateString('sv'));
  const [potwierdzone, setPotwierdzone] = useState(false);
  const [nowyKod, setNowyKod] = useState<NowyKod | null>(null);
  const numery = numeryPozycji(zlecenie);
  // Płyta bez formatek nie ma czego zamawiać, a formatki bez kodu są na końcu.
  const doZamowienia = zlecenie.materialy.filter((m) => zlecenie.wiersze.some((w) => w.materialId === m.id && !czyPusty(w))).sort((a, b) => Number(wzorPlyty(a) === '') - Number(wzorPlyty(b) === ''));
  const [blad, setBlad] = useState('');
  useEffect(() => { void czytajKontakt().then(setKontakt); }, []);

  const zapisz = async (material: Material) => {
    if (!kontakt) return;
    setBlad('');
    try {
      await zapiszKontakt(kontakt);
      const odp = await fetch(szablonUrl);
      if (!odp.ok) throw new Error('Nie udało się wczytać szablonu formularza.');
      const szablon = new Uint8Array(await odp.arrayBuffer());
      const { formatki } = podsumujWiersze(zlecenie.wiersze.filter((w) => w.materialId === material.id));
      const czesci = podzielNaFormularze(formatki);
      const [r, m, d] = data.split('-');
      for (const [i, czesc] of czesci.entries()) {
        const plik = wypelnijFormularz(szablon, { ...kontakt, data: `${d}.${m}.${r}`, nazwa: zlecenie.nazwa, plyta: opisPlyty(material), obrzeze: formatki.some(maOkleine) ? wzorObrzeza(material) : material.obrzeze }, czesc);
        pobierz(`${zlecenie.nazwa} ${material.nazwa} ERGOSFERA${czesci.length > 1 ? ` ${i + 1} z ${czesci.length}` : ''}.xlsx`, new Uint8Array(plik), TYP_XLSX);
      }
    } catch (e) {
      setBlad(e instanceof Error ? e.message : String(e));
    }
  };

  const pole = (klucz: keyof Kontakt, nazwa: string, typ: string) => (
    <label className="etykieta">{nazwa}
      <input type={typ} className="pole mt-1 font-normal" value={kontakt?.[klucz] ?? ''} onChange={(e) => { if (kontakt) setKontakt({ ...kontakt, [klucz]: e.target.value }); }} />
    </label>
  );

  return (
    <>
    <Okno tytul="Zamówienie do Ergosfery" onZamknij={onZamknij}>
      <div className="grid gap-4 sm:grid-cols-2">
        {pole('zamawiajacy', 'Zamawiający', 'text')}{pole('telefon', 'Telefon', 'tel')}{pole('email', 'Adres e-mail', 'email')}
        <label className="etykieta">Data<input type="date" className="pole mt-1 font-normal" value={data} onChange={(e) => { if (e.target.value) setData(e.target.value); }} /></label>
      </div>
      <p className="mt-1 text-[13.5px] text-szary">Dane zamawiającego zostają zapamiętane na tym komputerze.</p>
      <label className="mt-4 flex items-center gap-3">
        <input type="checkbox" className="size-4" checked={potwierdzone} onChange={(e) => { setPotwierdzone(e.target.checked); }} />
        Potwierdzam: wymiary na liście są gotowe, po oklejeniu
      </label>
      {doZamowienia.length === 0 ? <p className="mt-5 border-t border-ramka pt-3">Lista jest pusta.</p> : null}
      {doZamowienia.map((m) => {
        const wiersze = zlecenie.wiersze.filter((w) => w.materialId === m.id);
        const { formatki, bledne, pozycje, sztuki } = podsumujWiersze(wiersze);
        const zCechami = formatki.filter((f) => f.uwagi.trim() !== '').reduce((s, f) => s + f.sztuki, 0);
        const okleina = formatki.some(maOkleine);
        const przeszkoda = bledne > 0 ? `Popraw pozycje z błędem: ${bledne}.`
          : !gotowe ? 'Czekam na przeliczenie rozkroju.'
          : (rozkroje.find((r) => r.materialId === m.id)?.niezmieszczone.length ?? 0) > 0 ? 'Popraw formatki, które nie mieszczą się na płycie.'
          : formatki.some((f) => brakWCechach(f.uwagi) !== null) ? 'Uzupełnij cechy elementów.'
          : wzorPlyty(m) === '' ? 'Te formatki nie mają kodu płyty.'
          : !potwierdzone ? 'Potwierdź wymiary.' : null;
        return (
          <section key={m.id} aria-label={m.nazwa} className="mt-5 border-t border-ramka pt-3">
            <h3 className="text-[13.5px] font-semibold">{opisPlyty(m)}</h3>
            <p className="text-[13.5px]">W pliku: {sztuki} {odmien(sztuki, 'sztuka', 'sztuki', 'sztuk')} w {pozycje} {odmien(pozycje, 'pozycji', 'pozycjach', 'pozycjach')}, z cechami {zCechami} {odmien(zCechami, 'sztuka', 'sztuki', 'sztuk')}.</p>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              {wzorPlyty(m) === '' ? (
                <label className="etykieta">Kod płyty dla wszystkich poniżej
                  <KodPlyty plyta={m} wiersz={null} nazwa="Kod płyty dla wszystkich poniżej" materialy={zlecenie.materialy} onNowy={setNowyKod} className="pole mt-1 font-normal" />
                </label>
              ) : <p className="etykieta">Kod płyty, z listy formatek<strong className="mt-1 flex h-9 items-center text-[15px] font-semibold text-tusz">{wzorPlyty(m)}</strong></p>}
              <label className="etykieta">Obrzeże, kod i nazwa
                <input className="pole mt-1 font-normal" placeholder={okleina && wzorPlyty(m) !== '' ? `jak płyta: ${wzorPlyty(m)}` : ''} value={m.obrzeze} onChange={(e) => { akcje.ustawObrzeze(m.id, e.target.value); }} onBlur={akcje.zakonczPole} />
              </label>
            </div>
            <>
                <h4 className="mt-4 font-semibold">Cechy i kod płyty elementów</h4>
                <p className="text-[13.5px] text-szary">Każdy kod płyty ma osobny plik Excel. Po zmianie kodu element przechodzi do pliku tego kodu.</p>
                <ul className="mt-1 border-t border-linia">
                  {wiersze.map((w) => (czyPusty(w) ? null : <CechyElementu key={w.id} wiersz={w} nr={numery.get(w.id) ?? 0} materialy={zlecenie.materialy} onNowyKod={setNowyKod} />))}
                </ul>
              </>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button type="button" className="przycisk przycisk-glowny" disabled={przeszkoda !== null || !kontakt} onClick={() => void zapisz(m)}>Zapisz plik Excel</button>
              <button type="button" className="przycisk" onClick={() => { pobierz(`${zlecenie.nazwa} ${m.nazwa}.csv`, naCsv(wiersze, m.grubosc), 'text/csv;charset=utf-8'); }}>Zapisz CSV</button>
              {przeszkoda ? <span className="text-[13.5px] font-semibold">{przeszkoda}</span> : null}
            </div>
          </section>
        );
      })}
      {blad ? <p role="alert" className="mt-4 font-medium text-blad">{blad}</p> : null}
    </Okno>
    {nowyKod ? <OknoNowegoKodu nowy={nowyKod} materialy={zlecenie.materialy} onZamknij={() => { setNowyKod(null); }} /> : null}
    </>
  );
}
