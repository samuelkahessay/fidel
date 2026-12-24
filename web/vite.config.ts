import path from 'node:path'
import { defineConfig } from 'vitest/config'
import preact from '@preact/preset-vite'
import { VitePWA } from 'vite-plugin-pwa'
import { fidelContent } from './plugins/content'
import { fidelGuide, guides } from './plugins/guide'

// GitHub Pages serves a project site from /<repo>/; CI sets FIDEL_BASE=/fidel/.
const base = process.env.FIDEL_BASE ?? '/'

export default defineConfig({
  base,
  // Only these two public settings from Vercel's Supabase integration belong in the bundle.
  define: process.env.SUPABASE_URL && process.env.SUPABASE_PUBLISHABLE_KEY ? {
    'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(process.env.SUPABASE_URL),
    'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': JSON.stringify(process.env.SUPABASE_PUBLISHABLE_KEY),
  } : {},
  server: { fs: { allow: [path.resolve(__dirname, '..')] } },
  plugins: [
    {
      name: 'fidel-official-links',
      transformIndexHtml(html) {
        return process.env.VITE_FIDEL_OFFICIAL === 'true' ? html :
          html.replace(/<section [^>]*aria-labelledby="coffee-title"[^>]*>[\s\S]*?<\/section>/, '')
      },
    },
    preact(),
    fidelContent(),
    fidelGuide(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      includeAssets: ['favicon.png', 'apple-touch-icon.png'],
      manifest: {
        name: 'Fidel — Learn Amharic',
        short_name: 'Fidel',
        description: 'Learn the Amharic script, words and phrases. Works offline.',
        // Keep the identity of installations made before the app moved to the root.
        id: `${base}app/`,
        start_url: base,
        scope: base,
        display: 'standalone',
        background_color: '#F6F0E4',
        theme_color: '#B55130',
        lang: 'en',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,json,woff2,svg,png,webmanifest}', 'scenes/*.webp'],
        globIgnores: ['strokes/**', 'audio/**', 'screenshots/**'],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        navigateFallback: null,
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.includes('/audio/'),
            handler: 'CacheFirst',
            options: { cacheName: 'fidel-audio', rangeRequests: true, expiration: { maxEntries: 4000 } },
          },
          {
            urlPattern: ({ url }) => /\/(strokes|screenshots)\//.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'fidel-assets', expiration: { maxEntries: 600 } },
          },
        ],
      },
    }),
  ],
  build: {
    target: 'es2022',
    rollupOptions: {
      input: {
        app: path.resolve(__dirname, 'index.html'),
        privacy: path.resolve(__dirname, 'privacy/index.html'),
        about: path.resolve(__dirname, 'about/index.html'),
        legacy: path.resolve(__dirname, 'app/index.html'),
        notFound: path.resolve(__dirname, '404.html'),
        ...Object.fromEntries(guides.map((g) => [`guide-${g}`, path.resolve(__dirname, `guide/${g}/index.html`)])),
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'tests/unit/**/*.test.ts'],
  },
})
