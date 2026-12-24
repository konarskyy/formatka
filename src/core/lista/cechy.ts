import { czytajLiczbe } from './wiersz';

/**
 * Cechy elementu do kolumny „CECHA ELEMENTU” w formularzu Ergosfery. Zapisujemy je jako zwykły tekst w polu `uwagi`,
 * więc wpisy z Excela, z tabeli i z listy wyboru są tym samym.
 */
export type KluczCechy = 'plecy' | 'puszki' | 'otwory' | 'led' | 'inne';
/** Wartość cechy „led”, gdy frez ma być na środku. W innym razie to odległość od przodu formatki do osi frezu w mm (potwierdził właściciel 2026-12-24). */
export const SRODEK = 'środek';
/** Zaznaczone cechy z wpisaną wartością. Cecha bez pola do wpisania ma pusty tekst. */
export type Cechy = Partial<Record<KluczCechy, string>>;

export const LISTA_CECH: readonly { klucz: KluczCechy; nazwa: string; pole?: { przed: string; po: string; opis: string } }[] = [
  { klucz: 'plecy', nazwa: 'Frez na plecy', pole: { przed: 'na', po: '', opis: 'Frez na plecy na' } },
  { klucz: 'puszki', nazwa: 'Nawierty na puszki zawiasów', pole: { przed: '', po: 'szt. na element', opis: 'Liczba nawiertów na element' } },
  { klucz: 'otwory', nazwa: 'Rząd otworów' },
  { klucz: 'led', nazwa: 'Frez na listwę LED' },
  { klucz: 'inne', nazwa: 'Inne', pole: { przed: '', po: '', opis: 'Inna cecha' } },
];

const WZORY: readonly (readonly [KluczCechy, RegExp])[] = [
  ['plecy', /^frez na plecy(?: na (.+))?$/i],
  ['puszki', /^nawierty na puszki zawiasów(?:: (\d+) szt\. na element)?$/i],
  ['otwory', /^rząd otworów$/i],
  ['led', /^frez na listwę led(?: ([\d.,]+) mm od przodu(?: do osi frezu)?| na (środku) formatki)?$/i],
];

/** Czego nie rozpozna, trafia do „inne”, żeby żaden wpis nie zginął. */
export function czytajCechy(uwagi: string): Cechy {
  const cechy: Cechy = {};
  const inne: string[] = [];
  for (const czesc of uwagi.split(/,\s+/).map((x) => x.trim()).filter((x) => x !== '')) {
    const pasuje = WZORY.map(([klucz, wzor]) => ({ klucz, wynik: wzor.exec(czesc) })).find((x) => x.wynik !== null);
    if (pasuje && cechy[pasuje.klucz] === undefined) cechy[pasuje.klucz] = pasuje.wynik?.[2] === undefined ? (pasuje.wynik?.[1] ?? '') : SRODEK;
    else inne.push(czesc);
  }
  if (inne.length > 0) cechy.inne = inne.join(', ');
  return cechy;
}

export function zapiszCechy(c: Cechy): string {
  // Przecinek na końcu, np. w trakcie wpisywania „32,5”, rozdzieliłby cechę na dwie.
  const wartosc = (v: string | undefined) => v?.trim().replace(/[.,\s]+$/, '');
  const plecy = wartosc(c.plecy);
  const puszki = c.puszki?.trim();
  const led = wartosc(c.led);
  return [
    plecy === undefined ? '' : plecy === '' ? 'frez na plecy' : `frez na plecy na ${plecy}`,
    puszki === undefined ? '' : puszki === '' ? 'nawierty na puszki zawiasów' : `nawierty na puszki zawiasów: ${puszki} szt. na element`,
    c.otwory === undefined ? '' : 'rząd otworów',
    led === undefined ? '' : led === '' ? 'frez na listwę LED' : led === SRODEK ? 'frez na listwę LED na środku formatki' : `frez na listwę LED ${led} mm od przodu do osi frezu`,
    c.inne?.trim() ?? '',
  ].filter((x) => x !== '').join(', ');
}

/** Podpowiedź, gdy zaznaczona cecha nie ma wymaganej wartości. */
export function brakWCechach(uwagi: string): string | null {
  const c = czytajCechy(uwagi);
  if (c.plecy === '') return 'Wpisz, na ile ma być frez na plecy.';
  if (c.puszki !== undefined && !(Number(c.puszki) > 0)) return 'Wpisz liczbę nawiertów na puszki.';
  if (c.led !== undefined && c.led !== SRODEK && !(czytajLiczbe(c.led) > 0)) return 'Wpisz, ile mm od przodu ma być frez na listwę LED, albo wybierz środek.';
  return null;
}
