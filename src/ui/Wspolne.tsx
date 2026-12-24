import { useLiveQuery, useObservable } from 'dexie-react-hooks';
import { type FormEvent, useState } from 'react';
import { cloud, wspolneOsoby, zapros } from '../db/wspolne';

export interface Synchronizacja {
  email: string | null;
  faza: 'initial' | 'not-in-sync' | 'pushing' | 'pulling' | 'in-sync' | 'error' | 'offline';
  licencja: 'ok' | 'expired' | 'deactivated';
}

export function useSynchronizacja(): Synchronizacja {
  const osoba = useObservable(cloud.currentUser);
  const stan = useObservable(cloud.syncState);
  return { email: osoba?.isLoggedIn ? (osoba.email ?? osoba.name ?? '') : null, faza: stan?.phase ?? 'initial', licencja: osoba?.license?.status ?? 'ok' };
}

export function opisSynchronizacji({ email, faza, licencja }: Synchronizacja): string {
  if (email === null) return 'Zapisano na tym komputerze';
  if (licencja !== 'ok') return 'Synchronizacja wyłączona, konto wygasło';
  switch (faza) {
    case 'in-sync': return 'Zapisano i zsynchronizowano';
    case 'offline': return 'Zapisano, czeka na internet';
    case 'error': return 'Zapisano na tym komputerze, błąd synchronizacji';
    default: return 'Synchronizuję…';
  }
}

export function Wspolne({ sync }: { sync: Synchronizacja }) {
  const zaproszenia = useObservable(cloud.invites)?.filter((z) => !z.accepted && !z.rejected) ?? [];
  const osoby = useLiveQuery(wspolneOsoby);
  const [adres, setAdres] = useState('');
  const [blad, setBlad] = useState('');
  const [zajete, setZajete] = useState(false);

  const wykonaj = (f: () => Promise<unknown>) => {
    setBlad('');
    setZajete(true);
    f().catch((e: unknown) => { setBlad(e instanceof Error ? e.message : String(e)); }).finally(() => { setZajete(false); });
  };
  const wyslij = (e: FormEvent) => {
    e.preventDefault();
    wykonaj(async () => { await zapros(adres); setAdres(''); });
  };

  return (
    <section aria-label="Wspólne zlecenia" className="mt-10 rounded-md bg-odpad p-5">
      <h2 className="text-xl font-bold">Wspólne zlecenia</h2>
      {sync.email === null ? (
        <>
          <p className="mt-1 mb-4 max-w-2xl">Po zalogowaniu te same zlecenia widać na obu komputerach. Hasła nie ma, kod przychodzi na e-mail.</p>
          <button type="button" className="przycisk przycisk-glowny" disabled={zajete} onClick={() => { cloud.login().catch(() => undefined); }}>Zaloguj się</button>
        </>
      ) : (
        <>
          <p className="mt-1 mb-4">Zalogowano: <strong>{sync.email}</strong>. <button type="button" className="font-semibold text-okleina underline" onClick={() => { cloud.logout().catch(() => undefined); }}>Wyloguj</button></p>
          {zaproszenia.map((z) => (
            <div key={z.id} className="mb-4 flex flex-wrap items-center gap-3">
              <span className="text-lg">{z.invitedBy?.email ?? 'Druga osoba'} zaprasza do wspólnych zleceń. Twoje zlecenia też staną się wspólne.</span>
              <button type="button" className="przycisk przycisk-glowny" disabled={zajete} onClick={() => { wykonaj(() => z.accept()); }}>Dołącz</button>
            </div>
          ))}
          {osoby && osoby.length > 0 ? (
            <ul className="mb-4">
              {osoby.map((o) => <li key={o.id} className="py-0.5">{o.email ?? o.name ?? o.userId}, {o.accepted || !o.invite ? 'ma dostęp' : 'czeka na dołączenie'}</li>)}
            </ul>
          ) : null}
          {zaproszenia.length === 0 ? (
            <form onSubmit={wyslij} className="flex flex-wrap items-end gap-2">
              <label className="w-72 font-semibold">E-mail drugiej osoby
                <input type="email" required className="pole mt-1 font-normal" value={adres} onChange={(e) => { setAdres(e.target.value); }} />
              </label>
              <button type="submit" className="przycisk" disabled={zajete}>Zaproś</button>
            </form>
          ) : null}
        </>
      )}
      {blad ? <p role="alert" className="mt-3 font-semibold text-blad">{blad}</p> : null}
    </section>
  );
}
