import { type FormEvent, useState } from 'react';
import { czytajLiczbe } from '../core/lista/wiersz';
import { type Material, MaterialSchemat, type Resztka, ResztkaSchemat, type Ustawienia, UstawieniaSchemat } from '../core/model/schemat';
import { akcje } from '../store/zlecenie';
import { Okno } from './Okno';

const tekst = (x: number) => String(x).replace('.', ',');

interface WierszResztki { id: string; dlugosc: string; szerokosc: string; sztuki: string }

interface Props {
  material: Material;
  nowy: boolean;
  /** Formatka, która od razu przechodzi na nową płytę. Grubość płyty jest wtedy stała. */
  dlaFormatki?: string;
  ustawienia: Ustawienia;
  resztki: Resztka[];
  onZamknij: () => void;
}

export function OknoUstawien({ material, nowy, dlaFormatki, ustawienia, resztki, onZamknij }: Props) {
  const [p, setP] = useState({
    nazwa: material.nazwa, grubosc: tekst(material.grubosc), dlugosc: tekst(material.plyta.dlugosc), szerokosc: tekst(material.plyta.szerokosc),
    rzaz: tekst(ustawienia.rzaz), obrzynanie: tekst(ustawienia.obrzynanie),
  });
  const [uslojenie, setUslojenie] = useState(material.uslojenie);
  const [obrzynajResztki, setObrzynajResztki] = useState(ustawienia.obrzynajResztki);
  const [odejmujOkleine, setOdejmujOkleine] = useState(ustawienia.odejmujOkleine);
  const [lista, setLista] = useState<WierszResztki[]>(resztki.map((r) => ({ id: r.id, dlugosc: tekst(r.dlugosc), szerokosc: tekst(r.szerokosc), sztuki: String(r.sztuki) })));
  const [bledy, setBledy] = useState<Record<string, string>>({});

  const zapisz = (e: FormEvent) => {
    e.preventDefault();
    const m = MaterialSchemat.safeParse({ ...material, nazwa: p.nazwa.trim(), grubosc: czytajLiczbe(p.grubosc), uslojenie, plyta: { dlugosc: czytajLiczbe(p.dlugosc), szerokosc: czytajLiczbe(p.szerokosc) } });
    const u = UstawieniaSchemat.safeParse({ rzaz: czytajLiczbe(p.rzaz), obrzynanie: czytajLiczbe(p.obrzynanie), obrzynajResztki, odejmujOkleine });
    const r = lista.map((x) => ({ id: x.id, wynik: ResztkaSchemat.safeParse({ id: x.id, materialId: material.id, dlugosc: czytajLiczbe(x.dlugosc), szerokosc: czytajLiczbe(x.szerokosc), sztuki: czytajLiczbe(x.sztuki) }) }));
    const nowe: Record<string, string> = {};
    for (const { path, message } of [...(m.error?.issues ?? []), ...(u.error?.issues ?? [])]) nowe[String(path.at(-1))] ??= message;
    for (const { id, wynik } of r) for (const { path, message } of wynik.error?.issues ?? []) nowe[`${id}.${String(path[0])}`] ??= message;
    setBledy(nowe);
    if (!m.success || !u.success || Object.keys(nowe).length > 0) return;
    const gotoweResztki = r.flatMap(({ wynik }) => (wynik.success ? [wynik.data] : []));
    if (dlaFormatki === undefined) akcje.zapiszUstawienia(m.data, u.data, gotoweResztki);
    else akcje.dodajPlyteDla(dlaFormatki, m.data, u.data, gotoweResztki);
    onZamknij();
  };

  const pole = (klucz: string, nazwa: string, wartosc: string, zmien: (v: string) => void) => (
    <label key={klucz} className="etykieta">{nazwa}
      <input className="pole mt-1 font-normal" value={wartosc} aria-invalid={klucz in bledy} readOnly={klucz === 'grubosc' && dlaFormatki !== undefined} onChange={(e) => { zmien(e.target.value); }} />
      {bledy[klucz] ? <span className="text-[13.5px] text-blad">{bledy[klucz]}</span> : null}
    </label>
  );
  const zP = (klucz: keyof typeof p, nazwa: string) => pole(klucz, nazwa, p[klucz], (v) => { setP({ ...p, [klucz]: v }); });
  const wybor = (nazwa: string, stan: boolean, ustaw: (v: boolean) => void) => (
    <label className="flex items-center gap-3 text-[14px]">
      <input type="checkbox" className="size-4" checked={stan} onChange={(e) => { ustaw(e.target.checked); }} />{nazwa}
    </label>
  );
  const zmienResztke = (id: string, dane: Partial<WierszResztki>) => { setLista(lista.map((x) => (x.id === id ? { ...x, ...dane } : x))); };

  return (
    <Okno tytul={nowy ? 'Nowa płyta' : 'Płyta i ustawienia cięcia'} onZamknij={onZamknij}>
      <form onSubmit={zapisz} noValidate className="flex flex-col gap-4">
        <div className="grid grid-cols-[2fr_1fr] gap-4">{zP('nazwa', 'Kod i nazwa płyty')}{zP('grubosc', 'Grubość')}</div>
        <div className="grid grid-cols-2 gap-4">{zP('dlugosc', 'Długość płyty, wzdłuż usłojenia')}{zP('szerokosc', 'Szerokość płyty')}</div>
        {wybor('Płyta ma usłojenie, nie obracaj formatek', uslojenie, setUslojenie)}
        <h3 className="text-[13.5px] font-semibold">Cięcie, dla całego zlecenia</h3>
        <div className="grid grid-cols-2 gap-4">{zP('rzaz', 'Rzaz piły')}{zP('obrzynanie', 'Obrzynanie z każdej strony')}</div>
        {wybor('Wymiary na liście są gotowe, odejmij od nich okleinę', odejmujOkleine, setOdejmujOkleine)}
        <h3 className="text-[13.5px] font-semibold">Własne resztki tej płyty</h3>
        {lista.map((r) => (
          <div key={r.id} className="grid grid-cols-[1fr_1fr_1fr_auto] items-start gap-3">
            {pole(`${r.id}.dlugosc`, 'Długość', r.dlugosc, (v) => { zmienResztke(r.id, { dlugosc: v }); })}
            {pole(`${r.id}.szerokosc`, 'Szerokość', r.szerokosc, (v) => { zmienResztke(r.id, { szerokosc: v }); })}
            {pole(`${r.id}.sztuki`, 'Sztuk', r.sztuki, (v) => { zmienResztke(r.id, { sztuki: v }); })}
            <button type="button" className="przycisk mt-7" onClick={() => { setLista(lista.filter((x) => x.id !== r.id)); }}>Usuń</button>
          </div>
        ))}
        <div><button type="button" className="przycisk" onClick={() => { setLista([...lista, { id: crypto.randomUUID(), dlugosc: '', szerokosc: '', sztuki: '1' }]); }}>Dodaj resztkę</button></div>
        {lista.length > 0 ? wybor('Obrzynaj także resztki', obrzynajResztki, setObrzynajResztki) : null}
        <div className="flex gap-2"><button type="submit" className="przycisk przycisk-glowny">Zapisz</button><button type="button" className="przycisk" onClick={onZamknij}>Anuluj</button></div>
      </form>
    </Okno>
  );
}
