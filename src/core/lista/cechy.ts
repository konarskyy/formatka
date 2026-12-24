/**
 * Cechy elementu do kolumny „CECHA ELEMENTU” w formularzu Ergosfery. Zapisujemy je jako zwykły tekst w polu `uwagi`,
 * więc wpisy z Excela, z tabeli i z listy wyboru są tym samym.
 */
export type KluczCechy = 'plecy' | 'puszki' | 'otwory' | 'led' | 'inne';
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
  ['led', /^frez na listwę led$/i],
];

/** Czego nie rozpozna, trafia do „inne”, żeby żaden wpis nie zginął. */
export function czytajCechy(uwagi: string): Cechy {
  const cechy: Cechy = {};
  const inne: string[] = [];
  for (const czesc of uwagi.split(/,\s+/).map((x) => x.trim()).filter((x) => x !== '')) {
    const pasuje = WZORY.map(([klucz, wzor]) => ({ klucz, wynik: wzor.exec(czesc) })).find((x) => x.wynik !== null);
    if (pasuje && cechy[pasuje.klucz] === undefined) cechy[pasuje.klucz] = pasuje.wynik?.[1] ?? '';
    else inne.push(czesc);
  }
  if (inne.length > 0) cechy.inne = inne.join(', ');
  return cechy;
}

export function zapiszCechy(c: Cechy): string {
  const plecy = c.plecy?.trim();
  const puszki = c.puszki?.trim();
  return [
    plecy === undefined ? '' : plecy === '' ? 'frez na plecy' : `frez na plecy na ${plecy}`,
    puszki === undefined ? '' : puszki === '' ? 'nawierty na puszki zawiasów' : `nawierty na puszki zawiasów: ${puszki} szt. na element`,
    c.otwory === undefined ? '' : 'rząd otworów',
    c.led === undefined ? '' : 'frez na listwę LED',
    c.inne?.trim() ?? '',
  ].filter((x) => x !== '').join(', ');
}

/** Podpowiedź, gdy zaznaczona cecha nie ma wymaganej wartości. */
export function brakWCechach(uwagi: string): string | null {
  const c = czytajCechy(uwagi);
  if (c.plecy === '') return 'Wpisz, na ile ma być frez na plecy.';
  if (c.puszki !== undefined && !(Number(c.puszki) > 0)) return 'Wpisz liczbę nawiertów na puszki.';
  return null;
}
