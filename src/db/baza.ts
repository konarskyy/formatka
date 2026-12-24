import Dexie, { type Table } from 'dexie';
import type { ZapisaneZlecenie } from '../core/lista/zlecenie';

export interface Kontakt {
  zamawiajacy: string;
  telefon: string;
  email: string;
}

class Baza extends Dexie {
  zlecenia!: Table<ZapisaneZlecenie, string>;
  /** Dane tylko dla tego komputera. */
  kontakt!: Table<Kontakt & { id: 'ja' }, string>;

  constructor() {
    super('formatka');
    this.version(1).stores({ zlecenia: 'id, zmieniono', kontakt: 'id' });
  }
}

export const baza = new Baza();
