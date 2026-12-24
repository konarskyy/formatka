import { useSyncExternalStore } from 'react';
import { EkranZlecenia } from './EkranZlecenia';
import { ListaZlecen } from './ListaZlecen';

const sluchaj = (f: () => void) => {
  window.addEventListener('hashchange', f);
  return () => { window.removeEventListener('hashchange', f); };
};

export function App() {
  const adres = useSyncExternalStore(sluchaj, () => location.hash);
  const id = /^#\/zlecenie\/([\w-]+)$/.exec(adres)?.[1];
  return id ? <EkranZlecenia key={id} id={id} /> : <ListaZlecen />;
}
