import type { Arkusz, PocietyArkusz, Prostokat, Sztuka, Uklad, Wezel } from './typy';

export type Dopasowanie = 'powierzchnia' | 'krotszyBok' | 'narozny';
export type Podzial = 'krotszaReszta' | 'dluzszaReszta' | 'wzdluz' | 'wpoprzek';

export const DOPASOWANIA: readonly Dopasowanie[] = ['powierzchnia', 'krotszyBok', 'narozny'];
export const PODZIALY: readonly Podzial[] = ['krotszaReszta', 'dluzszaReszta', 'wzdluz', 'wpoprzek'];

export interface Strategia {
  dopasowanie: Dopasowanie;
  podzial: Podzial;
}

interface Wolne {
  obszar: Prostokat;
  /** Wstawia poddrzewo w miejsce tego wolnego obszaru. */
  podmien: (w: Wezel) => void;
}

interface Otwarty {
  arkusz: Arkusz;
  wolne: Wolne[];
  sztuki: PocietyArkusz['sztuki'];
  korzen: { wezel: Wezel };
}

/** Obszar po obrzynaniu albo null, gdy nic nie zostaje. */
export function obszarUzyteczny(a: Arkusz): Prostokat | null {
  const w = a.dlugosc - 2 * a.obrzynanie;
  const h = a.szerokosc - 2 * a.obrzynanie;
  return w > 0 && h > 0 ? { x: a.obrzynanie, y: a.obrzynanie, w, h } : null;
}

/** Dopuszczalne ustawienia sztuki: [wzdłuż długości płyty, wzdłuż szerokości, czy obrócona]. */
export function ustawienia(s: Sztuka): readonly (readonly [number, number, boolean])[] {
  const prosto = [s.dlugosc, s.szerokosc, false] as const;
  return s.obrot && s.dlugosc !== s.szerokosc ? [prosto, [s.szerokosc, s.dlugosc, true]] : [prosto];
}

export function miesciSie(s: Sztuka, a: Arkusz): boolean {
  const o = obszarUzyteczny(a);
  return o !== null && ustawienia(s).some(([w, h]) => w <= o.w && h <= o.h);
}

function otworz(arkusz: Arkusz): Otwarty | null {
  const obszar = obszarUzyteczny(arkusz);
  if (!obszar) return null;
  const korzen: { wezel: Wezel } = { wezel: { typ: 'wolne', obszar } };
  return { arkusz, sztuki: [], korzen, wolne: [{ obszar, podmien: (w) => { korzen.wezel = w; } }] };
}

function ocenaMiejsca(o: Prostokat, w: number, h: number, d: Dopasowanie): readonly [number, number] {
  if (d === 'powierzchnia') return [o.w * o.h - w * h, Math.min(o.w - w, o.h - h)];
  if (d === 'krotszyBok') return [Math.min(o.w - w, o.h - h), o.w * o.h];
  return [o.y, o.x];
}

function najpierwWzdluz(o: Prostokat, w: number, h: number, p: Podzial): boolean {
  if (p === 'wzdluz') return true;
  if (p === 'wpoprzek') return false;
  const krotszaWPoziomie = (o.w - w) * h <= w * (o.h - h);
  return p === 'krotszaReszta' ? krotszaWPoziomie : !krotszaWPoziomie;
}

function poloz(cel: Otwarty, nr: number, s: Sztuka, w: number, h: number, obrocona: boolean, rzaz: number, podzial: Podzial): void {
  const miejsce = cel.wolne[nr];
  if (!miejsce) throw new Error('Nie ma takiego wolnego miejsca');
  cel.wolne.splice(nr, 1);
  const o = miejsce.obszar;
  const sztuka = { formatkaId: s.formatkaId, x: o.x, y: o.y, w, h, obrocona };
  cel.sztuki.push(sztuka);

  const utnij = (we: Wezel, obszar: Prostokat, kierunek: 'wzdluz' | 'wpoprzek'): Wezel => {
    const wzdluz = kierunek === 'wzdluz';
    const reszta = wzdluz ? obszar.h - h : obszar.w - w;
    if (reszta === 0) return we;
    const ciecie: Extract<Wezel, { typ: 'ciecie' }> = {
      typ: 'ciecie', kierunek, pozycja: wzdluz ? obszar.y + h : obszar.x + w, obszar, a: we, b: null,
    };
    // Pasek nie szerszy od rzazu piła zamienia w trociny, więc nic po nim nie zostaje.
    if (reszta > rzaz) {
      const wolny = wzdluz
        ? { x: obszar.x, y: obszar.y + h + rzaz, w: obszar.w, h: reszta - rzaz }
        : { x: obszar.x + w + rzaz, y: obszar.y, w: reszta - rzaz, h: obszar.h };
      ciecie.b = { typ: 'wolne', obszar: wolny };
      cel.wolne.push({ obszar: wolny, podmien: (n) => { ciecie.b = n; } });
    }
    return ciecie;
  };

  const lisc: Wezel = { typ: 'formatka', sztuka };
  if (najpierwWzdluz(o, w, h, podzial)) {
    miejsce.podmien(utnij(utnij(lisc, { ...o, h }, 'wpoprzek'), o, 'wzdluz'));
  } else {
    miejsce.podmien(utnij(utnij(lisc, { ...o, w }, 'wzdluz'), o, 'wpoprzek'));
  }
}

/**
 * Układa sztuki w podanej kolejności. Każda trafia na pierwszy otwarty arkusz, na którym się mieści.
 * Własne resztki są otwierane przed nowymi płytami. Nowych płyt jest tyle, ile trzeba.
 */
export function uloz(kolejnosc: readonly Sztuka[], resztki: readonly Arkusz[], plyta: Arkusz, rzaz: number, strategia: Strategia): Uklad {
  const otwarte = resztki.map(otworz).filter((x) => x !== null);
  const nieulozone: string[] = [];

  const sprobuj = (s: Sztuka, cel: Otwarty): boolean => {
    let najlepsze: { nr: number; w: number; h: number; obrocona: boolean; ocena: readonly [number, number] } | null = null;
    for (const [nr, { obszar }] of cel.wolne.entries()) {
      for (const [w, h, obrocona] of ustawienia(s)) {
        if (w > obszar.w || h > obszar.h) continue;
        const ocena = ocenaMiejsca(obszar, w, h, strategia.dopasowanie);
        if (!najlepsze || ocena[0] < najlepsze.ocena[0] || (ocena[0] === najlepsze.ocena[0] && ocena[1] < najlepsze.ocena[1])) {
          najlepsze = { nr, w, h, obrocona, ocena };
        }
      }
    }
    if (!najlepsze) return false;
    poloz(cel, najlepsze.nr, s, najlepsze.w, najlepsze.h, najlepsze.obrocona, rzaz, strategia.podzial);
    return true;
  };

  for (const s of kolejnosc) {
    if (otwarte.some((cel) => sprobuj(s, cel))) continue;
    const nowa = miesciSie(s, plyta) ? otworz(plyta) : null;
    if (nowa && sprobuj(s, nowa)) otwarte.push(nowa);
    else nieulozone.push(s.formatkaId);
  }

  return {
    arkusze: otwarte
      .filter((o) => o.sztuki.length > 0)
      .map((o) => ({ arkusz: o.arkusz, sztuki: o.sztuki, wolne: o.wolne.map((w) => w.obszar), drzewo: o.korzen.wezel })),
    nieulozone,
  };
}
