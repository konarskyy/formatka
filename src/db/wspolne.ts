import { liveQuery } from 'dexie';
import { baza } from './baza';

const NAZWA = 'Wspólne zlecenia';

/** Obszar w bazie widoczny dla obu osób. Gdy powstały dwa, wszyscy wybierają ten sam. */
export async function wspolnyObszar(): Promise<string | undefined> {
  const obszary = await baza.realms.filter((r) => r.name === NAZWA).toArray();
  return obszary.map((r) => r.realmId).sort()[0];
}

/** Pole do nowego zlecenia, żeby od razu trafiło do obu osób. */
export async function gdzieZapisac(): Promise<{ realmId?: string }> {
  const realmId = await wspolnyObszar();
  return realmId === undefined ? {} : { realmId };
}

/** Tworzy wspólny obszar, przenosi do niego wszystkie zlecenia i wysyła zaproszenie. */
export async function zapros(email: string): Promise<void> {
  const adres = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adres)) throw new Error('Wpisz poprawny adres e-mail.');
  await baza.transaction('rw', baza.zlecenia, baza.pozycje, baza.realms, baza.members, async () => {
    const realmId = (await wspolnyObszar()) ?? (await baza.realms.add({ name: NAZWA }));
    const osoby = await baza.members.where({ realmId }).toArray();
    if (osoby.some((o) => o.email?.toLowerCase() === adres)) throw new Error('Ta osoba jest już zaproszona.');
    await baza.members.add({ realmId, email: adres, name: adres, invite: true, permissions: { manage: '*' } });
    await przenies(realmId);
  });
}

const przenies = (realmId: string) => baza.transaction('rw', baza.zlecenia, baza.pozycje, async () => {
  await baza.zlecenia.where('realmId').notEqual(realmId).modify({ realmId });
  await baza.pozycje.where('realmId').notEqual(realmId).modify({ realmId });
});

/** Zlecenia zrobione przed dołączeniem też mają być wspólne. */
export function pilnujWspolnych(): () => void {
  const sub = liveQuery(async () => {
    const realmId = await wspolnyObszar();
    if (realmId === undefined) return undefined;
    const osobne = (await baza.zlecenia.where('realmId').notEqual(realmId).count()) + (await baza.pozycje.where('realmId').notEqual(realmId).count());
    return osobne > 0 ? realmId : undefined;
  }).subscribe({
    next: (realmId) => { if (realmId !== undefined) void przenies(realmId); },
    error: (e) => { console.error(e); },
  });
  return () => { sub.unsubscribe(); };
}

export async function wspolneOsoby() {
  const realmId = await wspolnyObszar();
  return realmId === undefined ? null : baza.members.where({ realmId }).toArray();
}

export const cloud = baza.cloud;
