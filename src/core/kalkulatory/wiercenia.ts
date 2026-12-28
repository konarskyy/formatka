import { z } from 'zod';
import { mmNaSetne, setneNaMm } from '../model/jednostki';
import { odstep, polozenie, sztuki, wymiar } from '../model/schemat';
import { rownyRozstaw } from './rozstaw';
import { dobrze, policz, tekstMm, type Wynik, zle } from './wynik';
import { setneZawiasu, dobierzPuszke, FRONT_MIN, GESTOSCI, liczbaZawiasow, minimalnaSzczelina, osieZawiasow, SZEROKOSC_Z_WYKRESU, wagaFrontu, ZASTOSOWANIA, ZAWIAS } from './zawiasy';

/** Otwór na formatce. `x` od przodu boku albo od krawędzi frontu z zawiasami, `y` od dołu. Położenia w setnych mm, średnica i głębokość w mm. */
export interface Otwor {
  x: number;
  y: number;
  /** Null: sama oś, średnicę dobiera się do wkręta. */
  srednica: number | null;
  glebokosc: number | null;
  opis: string;
}

export interface Panel {
  nazwa: string;
  /** Krawędź, od której liczymy `x`, leży na rysunku po tej stronie. */
  baza: 'lewa' | 'prawa';
  nazwaBazy: string;
  szerokosc: number;
  wysokosc: number;
  otwory: Otwor[];
}

export interface PlanWiercen {
  panele: Panel[];
  /** Zawiasy od dołu frontu i półki (spód) od dołu boku, w setnych mm. */
  zawiasy: number[];
  polki: number[];
  puszka: { md: number; tb: number } | null;
  /** Wszystkie możliwe pary dla tego nałożenia. */
  mozliwe: { md: number; tb: number }[];
  waga: number | null;
  zalecanaLiczba: number | null;
  /** Kolizje: planu z kolizją nie wolno wydrukować. */
  kolizje: string[];
  /** Uwagi, które trafiają też na rysunek. */
  uwagi: string[];
}

const Lista = z.array(z.number('Wpisz wysokości w milimetrach, oddzielone spacją.').min(0, 'Wysokość nie może być ujemna.')).nullable();

const Dane = z.object({
  wysokoscBoku: wymiar, glebokoscBoku: wymiar, gruboscBoku: wymiar, wieniec: odstep,
  zPolkami: z.boolean(),
  /** Null: rozłóż równo `ilePolek` półek. */
  spodyPolek: Lista,
  ilePolek: sztuki, gruboscPolki: wymiar, cofnieciePolki: odstep,
  osPodporki: odstep, srednicaPodporki: wymiar, glebokoscPodporki: wymiar, podporkaPrzod: wymiar, podporkaTyl: wymiar,
  zFrontem: z.boolean(),
  zastosowanie: z.enum(['nakladany', 'blizniaczy', 'wpuszczany']),
  strona: z.enum(['lewa', 'prawa', 'obie']),
  wysokoscFrontu: wymiar, szerokoscFrontu: wymiar, gruboscFrontu: wymiar,
  material: z.enum(['wiorowa', 'mdf']),
  /** Nałożenie frontu na bok, a przy froncie wpuszczanym szczelina między frontem a bokiem. */
  nalozenie: polozenie,
  dolFrontu: polozenie,
  /** Null: rozłóż zawiasy równo. */
  osie: Lista,
  zawiasOdDolu: wymiar, zawiasOdGory: wymiar,
  mocowanie: z.enum(['expando', 'wkrety']),
  kolkiPuszki: z.boolean(),
  /** Podniesienie prowadnika wybrane ręcznie, null: najniższe pasujące. */
  podniesienie: z.number().nullable(),
});
export type DaneWiercen = z.input<typeof Dane>;
type D = z.output<typeof Dane>;

/** Pól części, której nie używamy, nie sprawdzamy, więc wstawiamy w nie poprawne liczby. */
function bezUkrytych(w: DaneWiercen): DaneWiercen {
  const polki = { spodyPolek: null, ilePolek: 1, gruboscPolki: 1, cofnieciePolki: 0, osPodporki: 0, srednicaPodporki: 1, glebokoscPodporki: 1, podporkaPrzod: 1, podporkaTyl: 1 };
  const front = { wysokoscFrontu: 1, szerokoscFrontu: 1, gruboscFrontu: 1, nalozenie: 0, dolFrontu: 0, osie: null, zawiasOdDolu: 1, zawiasOdGory: 1, podniesienie: null };
  return { ...w, ...(w.zPolkami ? {} : polki), ...(w.zFrontem ? {} : front) };
}

const mm = (setne: number) => tekstMm(setneNaMm(setne));

export function planWiercen(wejscie: DaneWiercen): Wynik<PlanWiercen> {
  if (!wejscie.zPolkami && !wejscie.zFrontem) return zle({ ogolny: 'Zaznacz półki albo front z zawiasami.' });
  return policz(Dane, bezUkrytych(wejscie), oblicz);
}

function oblicz(d: D): Wynik<PlanWiercen> {
  const [h, g, wieniec] = [mmNaSetne(d.wysokoscBoku), mmNaSetne(d.glebokoscBoku), mmNaSetne(d.wieniec)];
  if (2 * wieniec >= h) return zle({ wieniec: 'Wieńce zajmują całą wysokość boku.' });
  const kolizje: string[] = [];
  const uwagi: string[] = [];

  // Półki
  const polki = d.zPolkami ? ulozPolki(d, h, wieniec) : dobrze<number[]>([]);
  if (polki.bledy) return polki;
  const gp = mmNaSetne(d.gruboscPolki);
  const os = mmNaSetne(d.osPodporki);
  const r = mmNaSetne(d.srednicaPodporki) / 2;
  const [przod, tyl] = [mmNaSetne(d.podporkaPrzod), g - mmNaSetne(d.podporkaTyl)];
  if (d.zPolkami) {
    if (tyl - przod <= 2 * r) return zle({ podporkaTyl: 'Otwory z przodu i z tyłu zachodzą na siebie. Zmniejsz odległości od krawędzi.' });
    if (d.podporkaPrzod <= d.cofnieciePolki) return zle({ podporkaPrzod: 'Podpórka wypada przed półką. Odsuń ją dalej niż cofnięcie półki.' });
    if (d.glebokoscPodporki >= d.gruboscBoku) return zle({ glebokoscPodporki: 'Otwór przebiłby bok na wylot.' });
    polki.dane.forEach((y, i) => {
      if (y - os - r < wieniec) kolizje.push(`Półka ${i + 1}: podpórka wchodzi w wieniec dolny.`);
      if (y + gp > h - wieniec) kolizje.push(`Półka ${i + 1} wchodzi w wieniec górny.`);
      const nizsza = polki.dane[i - 1];
      if (nizsza !== undefined && y - os - r < nizsza + gp) kolizje.push(`Półki ${i} i ${i + 1} nachodzą na siebie.`);
    });
  }
  const otworyPolek: Otwor[] = polki.dane.flatMap((y, i) => [przod, tyl].map((x) => ({ x, y: y - os, srednica: d.srednicaPodporki, glebokosc: d.glebokoscPodporki, opis: `półka ${i + 1}` })));

  const bok = (strona: 'lewa' | 'prawa', dodatkowe: Otwor[]): Panel => ({
    // Bok oglądany od środka korpusu: w lewym boku przód jest po lewej stronie rysunku, w prawym po prawej.
    nazwa: `${strona === 'lewa' ? 'Lewy' : 'Prawy'} bok, widok od środka korpusu`, baza: strona, nazwaBazy: 'przód', szerokosc: g, wysokosc: h,
    otwory: [...otworyPolek, ...dodatkowe].sort((a, b) => a.y - b.y || a.x - b.x),
  });
  if (!d.zFrontem) {
    return dobrze({ panele: [bok('lewa', []), bok('prawa', [])], zawiasy: [], polki: polki.dane, puszka: null, mozliwe: [], waga: null, zalecanaLiczba: null, kolizje, uwagi });
  }

  // Zawiasy
  const fh = mmNaSetne(d.wysokoscFrontu);
  const szer = mmNaSetne(d.szerokoscFrontu);
  if (d.gruboscFrontu < FRONT_MIN) return zle({ gruboscFrontu: `Karta tego zawiasu obejmuje fronty od ${FRONT_MIN} mm.` });
  if (d.zastosowanie === 'wpuszczany' && d.nalozenie < 0) return zle({ nalozenie: 'Szczelina nie może być ujemna.' });
  const nalozenie = d.zastosowanie === 'wpuszczany' ? -d.nalozenie : d.nalozenie;
  const mozliwe = dobierzPuszke(d.zastosowanie, nalozenie, d.mocowanie);
  const puszka = d.podniesienie === null ? mozliwe[0] : mozliwe.find((p) => p.md === d.podniesienie);
  if (!puszka) {
    const { stala, podniesienia } = ZASTOSOWANIA[d.zastosowanie];
    const maks = d.mocowanie === 'expando' ? 3 : Math.max(...podniesienia);
    const zakres = [ZAWIAS.tb.min + stala - maks, ZAWIAS.tb.max + stala];
    return zle({ nalozenie: d.zastosowanie === 'wpuszczany' ? `Ten zawias pozwala na szczelinę od 0 do ${tekstMm(-(zakres[0] ?? 0))} mm.` : `Ten zawias i prowadnik pozwalają na nałożenie od ${tekstMm(zakres[0] ?? 0)} do ${tekstMm(zakres[1] ?? 0)} mm.` });
  }

  const waga = wagaFrontu(d.wysokoscFrontu, d.szerokoscFrontu, d.gruboscFrontu, GESTOSCI[d.material]);
  const zalecanaLiczba = liczbaZawiasow(d.wysokoscFrontu, waga);
  if (zalecanaLiczba === null && d.osie === null) return zle({ wysokoscFrontu: `Front waży około ${tekstMm(Math.round(waga * 10) / 10)} kg i wychodzi poza wykres Bluma (do 2500 mm i 22 kg). Wpisz osie zawiasów ręcznie po sprawdzeniu u producenta.` });
  if (d.osie?.length === 0) return zle({ osie: 'Wpisz osie zawiasów.' });
  const [odDolu, odGory] = [mmNaSetne(d.zawiasOdDolu), mmNaSetne(d.zawiasOdGory)];
  const zawiasy = d.osie ? d.osie.map(mmNaSetne).sort((a, b) => a - b) : osieZawiasow(fh, odDolu, odGory, zalecanaLiczba ?? 2);
  if (zawiasy.length < 2) return zle({ osie: 'Front potrzebuje co najmniej 2 zawiasów.' });
  const pole = d.osie ? 'osie' : 'zawiasOdDolu';
  zawiasy.forEach((y, i) => {
    if (y < setneZawiasu.polPuszki || y > fh - setneZawiasu.polPuszki) kolizje.push(`Zawias ${i + 1} wychodzi poza front.`);
    const nizszy = zawiasy[i - 1];
    if (nizszy !== undefined && y - nizszy < 2 * setneZawiasu.polPuszki) kolizje.push(`Zawiasy ${i} i ${i + 1} nachodzą na siebie.`);
  });
  if (zawiasy.some((y) => y < 0 || y > fh)) return zle({ [pole]: 'Oś zawiasu leży poza frontem.' });

  const wpuszczany = d.zastosowanie === 'wpuszczany';
  const xp = mmNaSetne(ZAWIAS.prowadnik.odPrzodu + (wpuszczany ? d.gruboscFrontu + ZAWIAS.cofniecieWpuszczanego : 0));
  // Zawias zajmuje w korpusie pas od przodu boku do końca ramienia, a na wysokość obrys puszki z regulacją.
  const zasieg = mmNaSetne(ZAWIAS.ramie[d.zastosowanie] + (wpuszczany ? d.gruboscFrontu : 0));
  const pol = Math.max(setneZawiasu.polPuszki, setneZawiasu.polProwadnika) + mmNaSetne(ZAWIAS.prowadnik.regulacja);
  if (zasieg > g) return zle({ glebokoscBoku: 'Bok jest za płytki na ten zawias.' });
  const naBoku = zawiasy.map((y) => y + mmNaSetne(d.dolFrontu));
  naBoku.forEach((y, i) => {
    if (y - pol < wieniec || y + pol > h - wieniec) kolizje.push(`Zawias ${i + 1} koliduje z wieńcem. Przesuń go na wysokość od ${mm(wieniec + pol - mmNaSetne(d.dolFrontu))} do ${mm(h - wieniec - pol - mmNaSetne(d.dolFrontu))} mm od dołu frontu.`);
    polki.dane.forEach((p, nr) => {
      const polka = mmNaSetne(d.cofnieciePolki) < zasieg && y + pol > p && y - pol < p + gp;
      const podporka = przod - r < zasieg && y + pol > p - os - r && y - pol < p - os + r;
      if (polka || podporka) kolizje.push(`Zawias ${i + 1} koliduje z ${polka ? 'półką' : 'podpórką półki'} ${nr + 1}. Przesuń zawias albo półkę.`);
    });
  });
  if (wpuszczany && d.zPolkami && d.cofnieciePolki < d.gruboscFrontu) kolizje.push('Front wpuszczany uderzy w półki. Cofnij półki o więcej niż grubość frontu.');

  if (zalecanaLiczba === null) uwagi.push('Front wychodzi poza wykres liczby zawiasów Bluma. Potwierdź liczbę zawiasów u producenta.');
  else if (zawiasy.length < zalecanaLiczba) uwagi.push(`Blum zaleca dla tego frontu ${zalecanaLiczba} zawiasy, a wpisano ${zawiasy.length}.`);
  if (d.szerokoscFrontu > SZEROKOSC_Z_WYKRESU) uwagi.push('Liczba zawiasów z wykresu Bluma dotyczy frontów do 600 mm szerokości. Przy szerszym zrób próbę.');
  const szczelina = minimalnaSzczelina(d.gruboscFrontu, puszka.tb);
  uwagi.push(szczelina === null ? 'Front jest grubszy niż w tabeli szczelin Bluma. Zrób próbę otwierania.' : `Najmniejsza szczelina przy krawędzi frontu: ${tekstMm(szczelina)} mm (krawędź zaokrąglona promieniem 1 mm).`);

  const blizniaczy = d.zastosowanie === 'blizniaczy';
  const { otwor, prowadnik, kolki } = ZAWIAS;
  const otworyProwadnikow: Otwor[] = naBoku.flatMap((y, i) => [-1, 1].map((s) => ({
    x: xp, y: y + s * mmNaSetne(prowadnik.rozstaw / 2),
    srednica: d.mocowanie === 'expando' ? otwor.srednica : null,
    glebokosc: d.mocowanie === 'expando' ? (blizniaczy ? otwor.glebokoscBlizniaczy : otwor.glebokosc) : null,
    opis: `prowadnik zawiasu ${i + 1}`,
  })));
  if (d.mocowanie === 'expando' && (blizniaczy ? 2 * otwor.glebokoscBlizniaczy : otwor.glebokosc) >= d.gruboscBoku) return zle({ gruboscBoku: 'Bok jest za cienki na otwory pod te prowadniki.' });
  if (blizniaczy) uwagi.push(d.mocowanie === 'expando' ? 'Drugi front na tym samym boku: użyj prowadników do zastosowania bliźniaczego (174H710ZE lub 174H713ZE) i dodatkowego wkrętu.' : 'Prowadniki po obu stronach boku trafiają w te same osie. Dobierz długość wkrętów do grubości boku.');

  const xk = mmNaSetne(puszka.tb + ZAWIAS.puszka.srednica / 2);
  const otworyFrontu: Otwor[] = zawiasy.flatMap((y, i) => [
    { x: xk, y, srednica: ZAWIAS.puszka.srednica, glebokosc: ZAWIAS.puszka.glebokosc, opis: `puszka zawiasu ${i + 1}` },
    ...(d.kolkiPuszki ? [-1, 1].map((s) => ({ x: xk + mmNaSetne(kolki.zaPuszka), y: y + s * mmNaSetne(kolki.rozstaw / 2), srednica: kolki.srednica, glebokosc: kolki.glebokosc, opis: `kołek puszki ${i + 1}` })) : []),
  ]).sort((a, b) => a.y - b.y || a.x - b.x);
  if (xk + mmNaSetne(kolki.zaPuszka + kolki.srednica) > szer) return zle({ szerokoscFrontu: 'Front jest za wąski na puszkę zawiasu.' });

  const strony = d.strona === 'obie' ? (['lewa', 'prawa'] as const) : ([d.strona] as const);
  const zZawiasem = (s: 'lewa' | 'prawa') => strony.some((x) => x === s);
  return dobrze({
    panele: [
      ...(['lewa', 'prawa'] as const).filter((s) => d.zPolkami || zZawiasem(s)).map((s) => bok(s, zZawiasem(s) ? otworyProwadnikow : [])),
      // Front oglądany od tyłu jest lustrzany: zawiasy lewych drzwi są na rysunku po prawej.
      ...strony.map((s): Panel => ({
        nazwa: `Front, zawiasy po ${s === 'lewa' ? 'lewej' : 'prawej'}, widok od wewnątrz`, baza: s === 'lewa' ? 'prawa' : 'lewa', nazwaBazy: 'zawiasy', szerokosc: szer, wysokosc: fh, otwory: otworyFrontu,
      })),
    ],
    zawiasy, polki: polki.dane, puszka, mozliwe, waga, zalecanaLiczba, kolizje: [...new Set(kolizje)], uwagi,
  });
}

/** Spody półek od dołu boku w setnych mm. Równy podział daje takie same prześwity. */
function ulozPolki(d: D, h: number, wieniec: number): Wynik<number[]> {
  if (d.spodyPolek) {
    if (d.spodyPolek.length === 0) return zle({ spodyPolek: 'Wpisz wysokości półek.' });
    return dobrze(d.spodyPolek.map(mmNaSetne).sort((a, b) => a - b));
  }
  const gp = mmNaSetne(d.gruboscPolki);
  const swiatlo = h - 2 * wieniec;
  if (d.ilePolek * gp >= swiatlo) return zle({ ilePolek: 'Tyle półek nie zmieści się w korpusie.' });
  return dobrze(rownyRozstaw(swiatlo, gp, d.ilePolek, true).polozenia.map((y) => y + wieniec));
}
