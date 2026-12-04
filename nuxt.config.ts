// Where the public places are stored, chosen by the platform the app is built for:
// Cloudflare KV (binding PLACES), Upstash Redis on Vercel (UPSTASH_REDIS_REST_URL / _TOKEN), files elsewhere.
const presetFlag = process.argv.find((_, i, all) => all[i - 1] === '--preset')
const preset = process.env.NITRO_PRESET ?? presetFlag ?? ''
const onCloudflare = preset.startsWith('cloudflare') || !!process.env.CF_PAGES || !!process.env.WORKERS_CI
const onVercel = preset.startsWith('vercel') || !!process.env.VERCEL
const placesStorage = onCloudflare
  ? { driver: 'cloudflare-kv-binding', binding: 'PLACES' }
  : onVercel
    ? { driver: 'upstash', base: 'lokma' }
    : { driver: 'fs-lite', base: './.data/places' }

export default defineNuxtConfig({
  compatibilityDate: '2026-10-01',
  devtools: { enabled: false },
  modules: ['@vueuse/nuxt', '@nuxt/icon', '@vite-pwa/nuxt'],
  ssr: false,
  css: ['maplibre-gl/dist/maplibre-gl.css', '~/assets/css/main.css'],
  icon: { serverBundle: 'local' },
  nitro: {
    // The restaurant file is large; serve it pre-compressed.
    compressPublicAssets: true,
    storage: { places: placesStorage },
    devStorage: { places: { driver: 'fs-lite', base: './.data/places' } },
  },
  runtimeConfig: {
    // The key that unlocks editing the public places. Set NUXT_ADMIN_KEY where the app runs; empty means nobody can edit.
    adminKey: '',
    // Where Google Maps lists are read: 'inline' (this server) or 'remote' (the GitHub Actions sync job).
    googleSync: 'inline',
    // Optional: a GitHub token that may start the sync job, so an import does not wait for its next run.
    githubDispatchToken: '',
    githubRepo: 'guzelbirisim/lokma',
  },
  // Installable app: opens full screen from the home screen and keeps working on a weak connection.
  pwa: {
    registerType: 'autoUpdate',
    manifest: {
      name: 'lokma',
      short_name: 'lokma',
      description: 'MICHELIN Rehberi ve sevdiğin yerler, tek haritada.',
      lang: 'tr',
      theme_color: '#4a1f17',
      background_color: '#4a1f17',
      display: 'standalone',
      orientation: 'portrait',
      start_url: '/',
      icons: [
        { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
        { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
        { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    },
    workbox: {
      navigateFallback: '/',
      navigateFallbackDenylist: [/^\/api\//],
      globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
      // The guide data is too big to precache; it is cached at runtime below.
      globIgnores: ['**/data/**'],
      runtimeCaching: [
        {
          // The guide: shown from the cache at once, refreshed in the background.
          urlPattern: ({ url }) => url.pathname === '/data/restaurants.json',
          handler: 'StaleWhileRevalidate',
          options: { cacheName: 'guide-data', expiration: { maxEntries: 2 } },
        },
        {
          urlPattern: ({ url }) => url.hostname === 'tiles.openfreemap.org',
          handler: 'CacheFirst',
          options: { cacheName: 'map-tiles', expiration: { maxEntries: 3000, maxAgeSeconds: 14 * 24 * 3600 } },
        },
        {
          urlPattern: ({ url }) => url.hostname === 'prod-pics.guide.michelin.com',
          handler: 'CacheFirst',
          options: { cacheName: 'photos', expiration: { maxEntries: 600, maxAgeSeconds: 30 * 24 * 3600 } },
        },
        {
          urlPattern: ({ url }) => url.hostname.endsWith('fonts.googleapis.com') || url.hostname.endsWith('fonts.gstatic.com'),
          handler: 'CacheFirst',
          options: { cacheName: 'fonts', expiration: { maxEntries: 30, maxAgeSeconds: 365 * 24 * 3600 } },
        },
      ],
    },
    client: { installPrompt: false },
    devOptions: { enabled: false },
  },
  app: {
    head: {
      title: 'Lokma: the MICHELIN Guide on a map (unofficial)',
      htmlAttrs: { lang: 'en' },
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
        { name: 'description', content: 'Explore every restaurant in the MICHELIN Guide on one map. An unofficial fan project.' },
        { name: 'theme-color', content: '#4a1f17' },
        { name: 'apple-mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-status-bar-style', content: 'black-translucent' },
        { name: 'apple-mobile-web-app-title', content: 'lokma' },
      ],
      link: [
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Gelasio:ital,wght@0,400..700;1,400..700&family=Inconsolata:wght@400..700&family=Instrument+Sans:wght@400..700&display=swap' },
      ],
    },
  },
})
