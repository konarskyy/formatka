import type { Wiersz } from '../core/lista/wiersz';
import { plytyDoZamiany } from '../core/model/nazwaPlyty';
import type { Material, Ustawienia } from '../core/model/schemat';
import { akcje, pustyMaterial } from '../store/zlecenie';
import { OknoUstawien } from './OknoUstawien';

const NOWA = 'nowa';

/** Wybór płyty jednej formatki, np. innego wzoru dla drzwi niż dla korpusu. Na liście są tylko płyty o tej samej grubości. */
export function WyborPlyty({ wiersz, nr, materialy, onNowa, className }: { wiersz: Wiersz; nr: number; materialy: readonly Material[]; onNowa: (w: Wiersz) => void; className: string }) {
  const plyty = plytyDoZamiany(materialy, wiersz.materialId);
  return (
    <select aria-label={`Płyta, pozycja ${nr}`} title={plyty.find((m) => m.id === wiersz.materialId)?.nazwa} className={className} value={wiersz.materialId}
      onChange={(e) => { if (e.target.value === NOWA) onNowa(wiersz); else akcje.przeniesNaPlyte(wiersz.id, e.target.value); }}>
      {plyty.map((m) => <option key={m.id} value={m.id}>{m.nazwa}</option>)}
      <option value={NOWA}>Nowy wzór…</option>
    </select>
  );
}

/** Okno nowej płyty dla formatki. Grubość przechodzi z dotychczasowej płyty, a wzór i usłojenie podaje użytkownik. */
export function OknoNowegoWzoru({ wiersz, materialy, ustawienia, onZamknij }: { wiersz: Wiersz; materialy: readonly Material[]; ustawienia: Ustawienia; onZamknij: () => void }) {
  const obecna = materialy.find((m) => m.id === wiersz.materialId);
  if (!obecna) return null;
  return <OknoUstawien nowy dlaFormatki={wiersz.id} material={{ ...pustyMaterial(), grubosc: obecna.grubosc, plyta: obecna.plyta }} ustawienia={ustawienia} resztki={[]} onZamknij={onZamknij} />;
}
