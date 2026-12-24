import Dexie, { type Table } from 'dexie';
import dexieCloud, { type DexieCloudTable } from 'dexie-cloud-addon';
import type { Naglowek, Pozycja } from '../core/lista/rekordy';

/** Adres nie jest tajny: dane chroni logowanie kodem z e-maila i lista dozwolonych stron. */
const ADRES_BAZY = 'https://zaqhuyvs7.dexie.cloud';

export interface Kontakt {
  zamawiajacy: string;
  telefon: string;
  email: string;
}

class Baza extends Dexie {
  zlecenia!: DexieCloudTable<Naglowek, 'id'>;
  pozycje!: DexieCloudTable<Pozycja, 'id'>;
  /** Dane tylko dla tego komputera. */
  kontakt!: Table<Kontakt & { id: 'ja' }, string>;

  constructor() {
    super('formatka', { addons: [dexieCloud] });
    this.version(1).stores({ zlecenia: 'id, zmieniono, realmId', pozycje: 'id, zlecenieId, realmId', kontakt: 'id', realms: '@realmId', members: '@id, realmId', roles: '[realmId+name]' });
    this.cloud.configure({
      databaseUrl: ADRES_BAZY,
      // Bez logowania aplikacja działa dalej, tylko na jednym komputerze.
      requireAuth: false,
      customLoginGui: true,
      socialAuth: false,
      unsyncedTables: ['kontakt'],
    });
  }
}

export const baza = new Baza();
