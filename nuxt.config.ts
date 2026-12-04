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
  modules: ['@vueuse/nuxt', '@nuxt/icon'],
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
  app: {
    head: {
      title: 'Lokma: the MICHELIN Guide on a map (unofficial)',
      htmlAttrs: { lang: 'en' },
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
        { name: 'description', content: 'Explore every restaurant in the MICHELIN Guide on one map. An unofficial fan project.' },
        { name: 'theme-color', content: '#0e0c0b' },
      ],
      link: [
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400..800;1,9..144,400..700&family=Instrument+Sans:wght@400..700&display=swap' },
      ],
    },
  },
})
