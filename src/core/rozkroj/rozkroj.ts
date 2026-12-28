import { setneNaMm, mmNaSetne } from '../model/jednostki';
import type { Formatka, Material, Resztka, Ustawienia } from '../model/schemat';
import { wymiarCiecia } from '../wymiary/wymiarCiecia';
import { dlugoscCiecia } from './ciecia';
import { sprawdzUklad } from './kontrola';
import { szukajUkladu } from './szukanie';
import type { Arkusz, Niezmieszczona, PocietyArkusz, Sztuka } from './typy';
import { miesciSie, obszarUzyteczny } from './ukladanie';

export interface RozkrojMaterialu {
  materialId: string;
  arkusze: PocietyArkusz[];
  niezmieszczone: Niezmieszczona[];
  /** Nowe płyty do kupienia, bez własnych resztek. */
  liczbaPlyt: number;
  /** Udział formatek w pełnej powierzchni użytych arkuszy, od 0 do 1. */
  wykorzystanie: number;
  dlugoscCieciaMb: number;
}

export interface DaneRozkroju {
  formatki: readonly Formatka[];
  materialy: readonly Material[];
  resztki: readonly Resztka[];
  ustawienia: Ustawienia;
  /** Liczba prób poprawiania układu. Więcej prób to dłuższe liczenie. */
  proby?: number;
}

/** Krótkie listy dostają więcej prób. Zależy tylko od liczby sztuk, więc wynik jest powtarzalny. */
const probyDla = (sztuk: number) => Math.min(8000, Math.max(600, Math.floor(200_000 / Math.max(1, sztuk))));
const mm = (setne: number) => setneNaMm(setne).toLocaleString('pl-PL', { useGrouping: false });

function powod(s: Sztuka, plyta: Arkusz, uslojenie: boolean): string {
  if (s.dlugosc <= 0 || s.szerokosc <= 0) return 'Po odjęciu okleiny nic nie zostaje. Popraw wymiar albo okleinę.';
  const o = obszarUzyteczny(plyta);
  if (!o) return 'Obrzynanie zabiera całą płytę. Zmniejsz je w ustawieniach.';
  const maks = `Po obrzynaniu mieści się najwyżej ${mm(o.w)} × ${mm(o.h)} mm.`;
  if (!s.obrot && miesciSie({ ...s, obrot: true }, plyta)) {
    return `${maks} Formatka zmieściłaby się po obrocie, ale ${uslojenie ? 'materiał ma usłojenie' : 'obrót jest wyłączony'}.`;
  }
  return `${maks} Popraw wymiar albo podziel element.`;
}

function rozkrojMaterialu(material: Material, d: DaneRozkroju): RozkrojMaterialu {
  const { ustawienia: u } = d;
  const rzaz = mmNaSetne(u.rzaz);
  const obrzynanie = mmNaSetne(u.obrzynanie);
  const plyta: Arkusz = {
    rodzaj: 'plyta', resztkaId: null, obrzynanie,
    dlugosc: mmNaSetne(material.plyta.dlugosc), szerokosc: mmNaSetne(material.plyta.szerokosc),
  };
  const resztki = d.resztki.filter((r) => r.materialId === material.id).flatMap((r) =>
    Array.from({ length: r.sztuki }, (): Arkusz => ({
      rodzaj: 'resztka', resztkaId: r.id, obrzynanie: u.obrzynajResztki ? obrzynanie : 0,
      dlugosc: mmNaSetne(r.dlugosc), szerokosc: mmNaSetne(r.szerokosc),
    })),
  );
  // Najmniejsze resztki najpierw, żeby nie zaczynać dużych bez potrzeby.
  resztki.sort((a, b) => a.dlugosc * a.szerokosc - b.dlugosc * b.szerokosc);

  const doUlozenia: Sztuka[] = [];
  const wszystkie = new Map<string, Sztuka>();
  const brak = new Map<string, number>();
  for (const f of d.formatki.filter((x) => x.materialId === material.id)) {
    const s: Sztuka = { formatkaId: f.id, ...wymiarCiecia(f, u), obrot: f.obrot && !material.uslojenie };
    wszystkie.set(f.id, s);
    const mozliwa = s.dlugosc > 0 && s.szerokosc > 0 && [plyta, ...resztki].some((a) => miesciSie(s, a));
    if (mozliwa) for (let i = 0; i < f.sztuki; i++) doUlozenia.push(s);
    else brak.set(f.id, f.sztuki);
  }

  const uklad = szukajUkladu(doUlozenia, resztki, plyta, rzaz, d.proby ?? probyDla(doUlozenia.length));
  const bledy = sprawdzUklad(uklad, doUlozenia, resztki, plyta, rzaz);
  if (bledy.length > 0) throw new Error(`Rozkrój nie przeszedł kontroli: ${bledy.join('; ')}`);
  for (const id of uklad.nieulozone) brak.set(id, (brak.get(id) ?? 0) + 1);

  const suma = (f: (a: PocietyArkusz) => number) => uklad.arkusze.reduce((s, a) => s + f(a), 0);
  const pelne = suma((a) => a.arkusz.dlugosc * a.arkusz.szerokosc);
  return {
    materialId: material.id,
    arkusze: uklad.arkusze,
    niezmieszczone: [...brak].map(([formatkaId, sztuki]) => {
      const s = wszystkie.get(formatkaId);
      if (!s) throw new Error(`Nieznana formatka ${formatkaId}`);
      return { formatkaId, sztuki, powod: powod(s, plyta, material.uslojenie) };
    }),
    liczbaPlyt: uklad.arkusze.filter((a) => a.arkusz.rodzaj === 'plyta').length,
    wykorzystanie: pelne === 0 ? 0 : suma((a) => a.sztuki.reduce((s, p) => s + p.w * p.h, 0)) / pelne,
    dlugoscCieciaMb: setneNaMm(suma(dlugoscCiecia)) / 1000,
  };
}

/** Osobny rozkrój dla każdego materiału użytego na liście (materiał ma jedną grubość). */
export function rozkroj(d: DaneRozkroju): RozkrojMaterialu[] {
  const znane = new Set(d.materialy.map((m) => m.id));
  const obca = d.formatki.find((f) => !znane.has(f.materialId));
  if (obca) throw new Error(`Formatka ${obca.id} ma nieznany materiał ${obca.materialId}`);
  return d.materialy.filter((m) => d.formatki.some((f) => f.materialId === m.id)).map((m) => rozkrojMaterialu(m, d));
}
