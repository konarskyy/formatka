import { useEffect, useSyncExternalStore } from 'react';
import { przeniesZeStarejBazy } from '../db/zlecenia';
import { pilnujWspolnych } from '../db/wspolne';
import { EkranZlecenia } from './EkranZlecenia';
import { Kalkulatory } from './kalkulatory/Kalkulatory';
import { ListaZlecen } from './ListaZlecen';
import { Naglowek } from './Naglowek';
import { NowaWersja } from './NowaWersja';
import { OknoLogowania } from './OknoLogowania';

const sluchaj = (f: () => void) => {
  window.addEventListener('hashchange', f);
  return () => { window.removeEventListener('hashchange', f); };
};

export function App() {
  const adres = useSyncExternalStore(sluchaj, () => location.hash);
  useEffect(pilnujWspolnych, []);
  useEffect(() => { przeniesZeStarejBazy().catch((e: unknown) => { console.error(e); }); }, []);
  const [, id, zKalkulatorem] = /^#\/zlecenie\/([\w-]+)(\/kalkulatory)?$/.exec(adres) ?? [];
  return <>{id ? <EkranZlecenia key={id} id={id} kalkulatory={zKalkulatorem !== undefined} /> : adres === '#/kalkulatory' ? <><Naglowek aktywne="kalkulatory" /><Kalkulatory cel={null} /></> : <ListaZlecen />}<OknoLogowania /><NowaWersja naLiscie={!id} /></>;
}
