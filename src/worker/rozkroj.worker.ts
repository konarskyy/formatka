import { type DaneRozkroju, rozkroj, type RozkrojMaterialu } from '../core/rozkroj/rozkroj';

export type OdpowiedzWorkera = { nr: number } & ({ wynik: RozkrojMaterialu[] } | { blad: string });

self.onmessage = (e: MessageEvent<{ nr: number; dane: DaneRozkroju }>) => {
  const { nr, dane } = e.data;
  let odp: OdpowiedzWorkera;
  try {
    odp = { nr, wynik: rozkroj(dane) };
  } catch (err) {
    odp = { nr, blad: err instanceof Error ? err.message : String(err) };
  }
  self.postMessage(odp);
};
