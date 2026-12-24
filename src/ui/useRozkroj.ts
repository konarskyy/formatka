import { useEffect, useMemo, useRef, useState } from 'react';
import { czyPusty, naFormatke } from '../core/lista/wiersz';
import type { DaneRozkroju, RozkrojMaterialu } from '../core/rozkroj/rozkroj';
import type { Zlecenie } from '../core/lista/zlecenie';
import type { OdpowiedzWorkera } from '../worker/rozkroj.worker';

export interface StanRozkroju {
  wynik: RozkrojMaterialu[];
  blad: string | null;
  liczy: boolean;
}

/** Liczy rozkrój w tle po każdej zmianie. Nowa zmiana przerywa poprzednie liczenie. */
export function useRozkroj(z: Zlecenie): StanRozkroju {
  const { wiersze, materialy, resztki, ustawienia } = z;
  const dane = useMemo<DaneRozkroju>(() => ({
    formatki: wiersze.filter((w) => !czyPusty(w)).map((w) => naFormatke(w).formatka).filter((f) => f !== null),
    materialy, resztki, ustawienia,
  }), [wiersze, materialy, resztki, ustawienia]);
  const [stan, setStan] = useState<{ dane: DaneRozkroju | null; wynik: RozkrojMaterialu[]; blad: string | null }>({ dane: null, wynik: [], blad: null });
  const licznik = useRef(0);

  useEffect(() => {
    const nr = ++licznik.current;
    let worker: Worker | null = null;
    const start = setTimeout(() => {
      worker = new Worker(new URL('../worker/rozkroj.worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = (e: MessageEvent<OdpowiedzWorkera>) => {
        if (e.data.nr !== nr) return;
        setStan('wynik' in e.data ? { dane, wynik: e.data.wynik, blad: null } : { dane, wynik: [], blad: e.data.blad });
      };
      worker.onerror = (e) => { setStan({ dane, wynik: [], blad: e.message || 'Nie udało się uruchomić obliczeń.' }); };
      worker.postMessage({ nr, dane });
    }, 150);
    return () => { clearTimeout(start); worker?.terminate(); };
  }, [dane]);

  return { wynik: stan.wynik, blad: stan.blad, liczy: stan.dane !== dane };
}
