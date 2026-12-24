import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { App } from './ui/App';

// Prosi przeglądarkę, żeby nie usuwała danych przy braku miejsca.
void navigator.storage?.persist?.();

const root = document.getElementById('root');
if (!root) throw new Error('Brak elementu #root w index.html');
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
