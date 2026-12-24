import { useEffect, useSyncExternalStore } from 'react';
import { przeniesZeStarejBazy } from '../db/zlecenia';
import { pilnujWspolnych } from '../db/wspolne';
import { EkranZlecenia } from './EkranZlecenia';
import { ListaZlecen } from './ListaZlecen';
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
  const id = /^#\/zlecenie\/([\w-]+)$/.exec(adres)?.[1];
  return <>{id ? <EkranZlecenia key={id} id={id} /> : <ListaZlecen />}<OknoLogowania /><NowaWersja naLiscie={!id} /></>;
}
