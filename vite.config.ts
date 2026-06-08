import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    // Proxy server-side para a Binance: evita CORS e bloqueios de extensão/rede no browser.
    // O navegador só fala com localhost; o Vite (Node) busca na Binance.
    proxy: {
      '/binance': {
        target: 'https://data-api.binance.vision',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/binance/, ''),
      },
      '/fapi': {
        target: 'https://fapi.binance.com',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/fapi/, ''),
      },
      // bitcoin-data.com (Balanced Price): rate-limit baixo, então só lemos 1×/dia via cache.
      '/btcdata': {
        target: 'https://bitcoin-data.com',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/btcdata/, ''),
      },
    },
  },
});
