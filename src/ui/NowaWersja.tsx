import { useEffect, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';

const CO_KWADRANS = 15 * 60 * 1000;

/** Na liście zleceń nic nie jest w trakcie wpisywania, więc nowa wersja włącza się sama. W zleceniu czeka na kliknięcie. */
export function NowaWersja({ naLiscie }: { naLiscie: boolean }) {
  const [rejestracja, setRejestracja] = useState<ServiceWorkerRegistration | null>(null);
  const [odlozona, setOdlozona] = useState(false);
  const { needRefresh: [jest], updateServiceWorker } = useRegisterSW({ onRegisteredSW: (_adres, r) => { setRejestracja(r ?? null); } });

  useEffect(() => {
    if (!rejestracja) return;
    // Aplikacja z Docka bywa otwarta całymi dniami, więc sprawdza też po każdym powrocie do okna.
    const sprawdz = () => { if (document.visibilityState === 'visible') rejestracja.update().catch(() => undefined); };
    const zegar = setInterval(sprawdz, CO_KWADRANS);
    window.addEventListener('focus', sprawdz);
    document.addEventListener('visibilitychange', sprawdz);
    return () => {
      clearInterval(zegar);
      window.removeEventListener('focus', sprawdz);
      document.removeEventListener('visibilitychange', sprawdz);
    };
  }, [rejestracja]);

  useEffect(() => {
    if (jest && naLiscie && !document.querySelector('dialog[open]')) void updateServiceWorker();
  }, [jest, naLiscie, updateServiceWorker]);

  return jest && !odlozona ? (
    <div role="status" className="fixed right-5 bottom-20 z-20 flex items-center gap-3 rounded-md border border-ramka shadow-lg bg-tlo p-4 print:hidden">
      <span className="font-semibold">Jest nowa wersja aplikacji.</span>
      <button type="button" className="przycisk przycisk-glowny" onClick={() => void updateServiceWorker()}>Odśwież</button>
      <button type="button" className="przycisk" onClick={() => { setOdlozona(true); }}>Później</button>
    </div>
  ) : null;
}
