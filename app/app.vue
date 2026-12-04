<script setup lang="ts">
import gsap from 'gsap'
import { brandName } from '~/utils/brand'

const atlas = useAtlas()
const loc = useLocale()
const { t } = loc
const pl = usePlaces()
const nav = useNav()
const toast = useToast()
const isMobile = useMediaQuery('(max-width: 760px)')
const { height: windowHeight } = useWindowSize()
const mapRef = ref<{ zoomBy: (d: number) => void, locate: () => Promise<boolean>, showTurkiye: () => void, showWorld: () => void }>()
provide('map', mapRef)

useHead({
  title: computed(() => `${brandName()} · ${loc.lang.value === 'tr' ? 'MICHELIN Rehberi ve listeler, tek haritada' : 'the MICHELIN Guide and your lists on one map'}`),
  htmlAttrs: {
    'data-theme': computed(() => (atlas.basemap.value === 'day' ? 'light' : 'dark')),
    'lang': loc.lang,
  },
  link: [{ rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }],
})

// Keep the map's focus clear of the pane (a column on desktop, a sheet on phones).
// The sheet's visible height at each snap (see Pane.vue); full counts as half, since the map is hidden then anyway.
const padding = computed(() => {
  if (!isMobile.value) return { left: 480, right: 0, top: 64, bottom: 0 }
  const sheet = nav.snap.value === 'peek' ? 262 : Math.round(windowHeight.value * 0.56)
  return { left: 0, right: 0, top: 118, bottom: sheet }
})

/** Finds the visitor. Resolves to whether the browser shared a location. */
async function locate() {
  const ok = !!(await mapRef.value?.locate())
  if (ok) {
    atlas.sort.value = 'near'
    toast.say(t('sortedByDistance'))
  } else {
    if (atlas.sort.value === 'near') atlas.sort.value = 'best'
    toast.say(t('noLocation'))
  }
  return ok
}
provide('locate', locate)

onKeyStroke('Escape', (e) => {
  if ((e.target as HTMLElement)?.closest?.('input, textarea')) return
  if (nav.kismetOpen.value) nav.kismetOpen.value = false
  else nav.back()
})

// Lists load beside the restaurants: a linked list (?list=…, maybe with an edit key), or else the pinned one.
onMounted(() => {
  pl.init()
    .then(({ linked, claimed }) => {
      if (claimed) toast.say(t('claimed'))
      if (!linked) return
      nav.section.value = 'lists'
      const points = (pl.activeList.value?.places ?? []).map(p => [p.lng, p.lat] as [number, number])
      if (!points.length) return
      if (atlas.ready.value) atlas.flyToPoints(points)
      else watch(atlas.ready, ok => ok && atlas.flyToPoints(points), { once: true })
    })
    .catch(() => toast.say(t('loadFailed')))
})

async function onReady() {
  await nextTick()
  const tl = gsap.timeline({ onComplete: () => { atlas.ready.value = true } })
  tl.to('.loader', { autoAlpha: 0, duration: 0.7, delay: 1.1, ease: 'power2.inOut' })
  if (isMobile.value) {
    // The drawer animates itself (vaul); only the bars come in.
    tl.from(['.topbar', '.bottom-nav'], { y: (i: number) => (i ? 40 : -40), autoAlpha: 0, duration: 0.7, ease: 'expo.out', clearProps: 'transform,opacity,visibility' }, '-=0.3')
  } else {
    tl.from('.rail', { x: -40, autoAlpha: 0, duration: 0.8, ease: 'expo.out', clearProps: 'transform,opacity,visibility' }, '-=0.3')
      .from('.pane', { x: -30, autoAlpha: 0, duration: 0.9, ease: 'expo.out', clearProps: 'transform,opacity,visibility' }, '<0.1')
  }
  tl.from('.controls', { x: 20, autoAlpha: 0, duration: 0.6, ease: 'power3.out', clearProps: 'transform,opacity,visibility' }, '<0.3')
}
</script>

<template>
  <!-- The app manifest (installable from the home screen) and the offline service worker. -->
  <NuxtPwaManifest />
  <main class="app" :class="{ mobile: isMobile }">
    <AtlasMap ref="mapRef" :padding="padding" @ready="onReady" />

    <ShellNavRail v-if="!isMobile" />
    <ShellTopBar v-else />
    <ShellPane />
    <ShellFilterBar v-if="nav.section.value === 'explore' && (!isMobile || nav.view.value === 'explore')" />
    <ShellMapControls @locate="locate" />
    <ShellBottomNav v-if="isMobile" />

    <ShellKismet />
    <ShellToast />
    <ShellLoader />
  </main>
</template>

<style scoped>
.app {
  position: fixed;
  inset: 0;
}
</style>
