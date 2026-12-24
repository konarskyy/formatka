import type { Arkusz, Prostokat, Sztuka, Uklad } from './typy';

/** Czy prostokąty da się rozdzielić samymi cięciami od krawędzi do krawędzi, z odstępem na rzaz. */
export function czyGilotynowy(prostokaty: readonly Prostokat[], rzaz: number): boolean {
  if (prostokaty.length <= 1) return true;
  for (const [os, rozmiar] of [['x', 'w'], ['y', 'h']] as const) {
    const posortowane = [...prostokaty].sort((a, b) => a[os] - b[os]);
    let koniec = -Infinity;
    for (const [i, p] of posortowane.entries()) {
      if (i > 0 && p[os] - koniec >= rzaz) {
        return czyGilotynowy(posortowane.slice(0, i), rzaz) && czyGilotynowy(posortowane.slice(i), rzaz);
      }
      koniec = Math.max(koniec, p[os] + p[rozmiar]);
    }
  }
  return false;
}

/**
 * Niezależna kontrola gotowego układu. Nie korzysta z drzewa cięć ani z funkcji układających,
 * żeby błąd algorytmu nie ukrył się w kontroli. Pusta lista oznacza układ poprawny.
 */
export function sprawdzUklad(uklad: Uklad, sztuki: readonly Sztuka[], resztki: readonly Arkusz[], plyta: Arkusz, rzaz: number): string[] {
  const bledy: string[] = [];
  const wzor = new Map(sztuki.map((s) => [s.formatkaId, s]));
  const policz = (id: readonly string[]) => id.reduce((m, x) => m.set(x, (m.get(x) ?? 0) + 1), new Map<string, number>());

  const oczekiwane = policz(sztuki.map((s) => s.formatkaId));
  const otrzymane = policz([...uklad.arkusze.flatMap((a) => a.sztuki.map((s) => s.formatkaId)), ...uklad.nieulozone]);
  for (const id of new Set([...oczekiwane.keys(), ...otrzymane.keys()])) {
    if (oczekiwane.get(id) !== otrzymane.get(id)) {
      bledy.push(`Formatka ${id}: ma być ${oczekiwane.get(id) ?? 0} szt., jest ${otrzymane.get(id) ?? 0}`);
    }
  }

  const dostepne = policz(resztki.map((r) => r.resztkaId ?? ''));
  const uzyte = policz(uklad.arkusze.filter((a) => a.arkusz.rodzaj === 'resztka').map((a) => a.arkusz.resztkaId ?? ''));
  for (const [id, n] of uzyte) if (n > (dostepne.get(id) ?? 0)) bledy.push(`Resztka ${id}: użyto ${n}, a jest ${dostepne.get(id) ?? 0}`);

  for (const [nr, { arkusz: a, sztuki: ulozone }] of uklad.arkusze.entries()) {
    const gdzie = `Arkusz ${nr + 1}`;
    const oryginal = a.rodzaj === 'plyta' ? plyta : resztki.find((r) => r.resztkaId === a.resztkaId);
    if (!oryginal || oryginal.dlugosc !== a.dlugosc || oryginal.szerokosc !== a.szerokosc || oryginal.obrzynanie !== a.obrzynanie) {
      bledy.push(`${gdzie}: inny format niż w danych`);
    }
    for (const [i, p] of ulozone.entries()) {
      const s = wzor.get(p.formatkaId);
      if (!s) continue;
      const zgodny = p.obrocona ? s.obrot && p.w === s.szerokosc && p.h === s.dlugosc : p.w === s.dlugosc && p.h === s.szerokosc;
      if (!zgodny) bledy.push(`${gdzie}: formatka ${p.formatkaId} ma zły wymiar albo niedozwolony obrót`);
      const t = a.obrzynanie;
      if (p.x < t || p.y < t || p.x + p.w > a.dlugosc - t || p.y + p.h > a.szerokosc - t) {
        bledy.push(`${gdzie}: formatka ${p.formatkaId} wychodzi poza płytę`);
      }
      for (const q of ulozone.slice(i + 1)) {
        const osobno = p.x + p.w + rzaz <= q.x || q.x + q.w + rzaz <= p.x || p.y + p.h + rzaz <= q.y || q.y + q.h + rzaz <= p.y;
        if (!osobno) bledy.push(`${gdzie}: formatki ${p.formatkaId} i ${q.formatkaId} są bliżej niż rzaz`);
      }
    }
    if (!czyGilotynowy(ulozone, rzaz)) bledy.push(`${gdzie}: układu nie da się wyciąć od krawędzi do krawędzi`);
  }
  return bledy;
}
