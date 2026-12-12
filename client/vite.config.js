import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const env = loadEnv(mode, root, '');
  return {
    plugins: [
      react(), tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['brand/*.png', 'offline.html'],
        manifest: {
          name: 'Sistema Inteligente de Gestión de Solicitudes',
          short_name: 'SIGES',
          description: 'Solicitudes simples. Soluciones inteligentes.',
          id: '/', start_url: '/', scope: '/', lang: 'es', display: 'standalone',
          theme_color: '#10213c', background_color: '#f1f5fb',
          icons: [
            { src: '/brand/siges-icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: '/brand/siges-icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
            { src: '/brand/siges-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          navigateFallback: null,
          globPatterns: ['**/*.{js,css,html,png}'],
          dontCacheBustURLsMatching: /^assets\//,
          runtimeCaching: [{
            urlPattern: ({ request, url, sameOrigin }) =>
              request.mode === 'navigate' && sameOrigin && !url.pathname.startsWith('/api/'),
            handler: 'NetworkOnly',
            options: { precacheFallback: { fallbackURL: '/offline.html' } },
          }],
        },
      }),
    ],
    server: {
      host: '127.0.0.1', port: 5173, strictPort: true,
      proxy: { '/api': 'http://127.0.0.1:' + (env.PORT || 1337) },
    },
    preview: {
      host: '127.0.0.1', port: 4173, strictPort: true,
      proxy: { '/api': 'http://127.0.0.1:' + (env.PORT || 1337) },
    },
  };
});
