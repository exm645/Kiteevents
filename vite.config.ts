import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(() => {
  const cliBaseArg = process.argv.find((arg) => arg.startsWith('--base='));
  const cliBase = cliBaseArg ? cliBaseArg.slice('--base='.length).trim() : '';
  const rawBase = cliBase || process.env.GITHUB_PAGES_BASE?.trim() || '';

  const isRelativeBase = rawBase === '.' || rawBase === './';
  const base = isRelativeBase
    ? './'
    : rawBase
      ? `/${rawBase.replace(/^\/+|\/+$/g, '')}/`
      : '/';

  // Match manifest start_url and scope to the active base
  // ('/' for Cloudflare Workers/Pages clean URLs, or '/<repo>/' for GitHub Pages subpath).
  const manifestStartUrl = base;
  const manifestScope = base;

  return {
    base,
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        injectRegister: null,
        includeAssets: [
          'jashnika-logo.png',
          'logo-mark-192.png',
          'apple-touch-icon.png',
          'favicon-32x32.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
        ],
        manifest: {
          id: manifestStartUrl,
          name: 'JASHNIKA EVENTS',
          short_name: 'Jashnika',
          description:
            'Experiences worth celebrating — Jaipur, India. Discover live festivals, royal weddings, concerts, birthdays, farewell & private celebrations.',
          theme_color: '#0B0A09',
          background_color: '#0B0A09',
          display: 'standalone',
          orientation: 'portrait-primary',
          start_url: manifestStartUrl,
          scope: manifestScope,
          icons: [
            {
              src: 'pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: 'pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: 'pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          skipWaiting: true,
          clientsClaim: true,
          cleanupOutdatedCaches: true,
          navigationPreload: true,
          maximumFileSizeToCacheInBytes: 2 * 1024 * 1024,
          // Keep precache featherlight (brand icons come from includeAssets only) — do NOT precache
          // index.html or heavy lazy chunks so updates activate instantly with zero stale HTML.
          globPatterns: [],
          globIgnores: ['**/node_modules/**/*', 'src/assets/**/*'],
          navigateFallback: null,
          runtimeCaching: [
            {
              // Always fetch fresh HTML shell first (tiny ~1.7 KB gzipped); fall back to cache after 2s / offline.
              urlPattern: ({ request }) => request.mode === 'navigate',
              handler: 'NetworkFirst',
              options: {
                cacheName: 'jashnika-html-shell',
                networkTimeoutSeconds: 2,
                fetchOptions: { cache: 'no-store' },
                expiration: {
                  maxEntries: 8,
                  maxAgeSeconds: 60 * 60 * 24 * 7,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              // Content-hashed Vite JS/CSS chunks never mutate in place — serve instantly from cache.
              urlPattern: ({ url, request }) =>
                url.origin === self.location.origin &&
                url.pathname.includes('/assets/') &&
                (request.destination === 'script' || request.destination === 'style'),
              handler: 'CacheFirst',
              options: {
                cacheName: 'jashnika-immutable-assets',
                expiration: {
                  maxEntries: 80,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-stylesheets',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-webfonts',
                expiration: {
                  maxEntries: 30,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /\.(?:jpg|jpeg|webp)$/i,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'jashnika-event-images',
                expiration: {
                  maxEntries: 60,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: false,
        },
      }),
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    build: {
      target: 'es2020',
      sourcemap: false,
      cssCodeSplit: true,
      chunkSizeWarningLimit: 700,
      modulePreload: {
        // Keep lazy-only chunks (Google Maps wrapper & QR encoder/scanner) off the critical initial load path
        resolveDependencies(_filename, deps) {
          return deps.filter((dep) => !dep.includes('maps-vendor') && !dep.includes('qr-vendor'));
        },
      },
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined;
            if (id.includes('@firebase/firestore') || id.includes('firebase/firestore')) {
              return 'firebase-firestore';
            }
            if (id.includes('@firebase/auth') || id.includes('firebase/auth')) {
              return 'firebase-auth';
            }
            if (id.includes('firebase')) return 'firebase-core';
            if (id.includes('@vis.gl/react-google-maps')) return 'maps-vendor';
            if (id.includes('jsqr') || id.includes('qrcode')) return 'qr-vendor';
            if (id.includes('lucide-react')) return 'icons-vendor';
            if (id.includes('react-dom') || id.includes('/react/')) return 'react-vendor';
            return undefined;
          },
        },
      },
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      // Allow disabling HMR via DISABLE_HMR env var during automated/headless edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
