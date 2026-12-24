import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // Adresy względne, bo na GitHub Pages aplikacja jest w podkatalogu /formatka/.
  base: './',
  define: { __WERSJA__: JSON.stringify(new Date().toISOString()) },
  // Biblioteka PDF ma dodatki do zamiany HTML na PDF. Nie używamy ich, więc nie trafiają do aplikacji.
  resolve: { alias: Object.fromEntries(['html2canvas', 'dompurify', 'canvg'].map((m) => [m, fileURLToPath(new URL('./src/puste.ts', import.meta.url))])) },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // Nowa wersja czeka na zgodę, żeby nie przeładować strony w trakcie wpisywania.
      registerType: 'prompt',
      workbox: { globPatterns: ['**/*.{js,css,html,woff2,png,xlsx,ttf}'], cleanupOutdatedCaches: true },
      manifest: {
        name: 'Formatka', short_name: 'Formatka', description: 'Rozkrój płyt meblowych', lang: 'pl', display: 'standalone',
        start_url: './', scope: './', theme_color: '#ffd21f', background_color: '#ffffff',
        icons: [
          { src: 'ikona-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'ikona-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'ikona-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
});
