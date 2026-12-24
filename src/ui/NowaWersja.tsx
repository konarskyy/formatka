import { useRegisterSW } from 'virtual:pwa-register/react';

const CO_GODZINE = 60 * 60 * 1000;

export function NowaWersja() {
  const { needRefresh: [jest, ustaw], updateServiceWorker } = useRegisterSW({
    // Aplikacja z Docka bywa otwarta całymi dniami.
    onRegisteredSW: (_adres, r) => { if (r) setInterval(() => { r.update().catch(() => undefined); }, CO_GODZINE); },
  });
  return jest ? (
    <div role="status" className="fixed right-5 bottom-20 z-20 flex items-center gap-3 rounded-md border-[1.5px] border-tusz bg-white p-4 print:hidden">
      <span className="font-semibold">Jest nowa wersja aplikacji.</span>
      <button type="button" className="przycisk przycisk-glowny" onClick={() => void updateServiceWorker()}>Odśwież</button>
      <button type="button" className="przycisk" onClick={() => { ustaw(false); }}>Później</button>
    </div>
  ) : null;
}
