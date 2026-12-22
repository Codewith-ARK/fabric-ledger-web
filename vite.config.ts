import { defineConfig, loadEnv } from 'vite';
import { devAuthProxy } from './server/devAuthProxy';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({mode}) => ({
  plugins: [devAuthProxy(loadEnv(mode, process.cwd(), 'VITE_').VITE_NEON_AUTH_URL), react(), VitePWA({
    registerType: 'prompt',
    includeAssets: ['icons/icon.svg', 'icons/apple-touch-icon.png'],
    manifest: {
      id: '/', name: 'Fabric Ledger', short_name: 'Fabric Ledger',
      description: 'Local-first fabric inventory and sales ledger',
      start_url: '/', scope: '/', display: 'standalone',
      theme_color: '#F4F1EA', background_color: '#F4F1EA',
      icons: [
        { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
        { src: '/icons/icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    },
    workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2,webmanifest}'], navigateFallback: '/index.html', navigateFallbackDenylist: [/^\/api\//], cleanupOutdatedCaches: true },
  })],
}));
