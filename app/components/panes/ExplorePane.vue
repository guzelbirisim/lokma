<script setup lang="ts">
import { type Distinction, type Restaurant, type SortMode } from '~/composables/useAtlas'

const atlas = useAtlas()
const loc = useLocale()
const { t, num } = loc
const pl = usePlaces()
const nav = useNav()
const isMobile = useMediaQuery('(max-width: 760px)')
const map = inject<Ref<{ showTurkiye: () => void, showWorld: () => void } | undefined>>('map')
const locate = inject<() => void>('locate')
const { query, sort } = atlas
const searchInput = ref<HTMLInputElement>()

const LIMIT = 120
const searching = computed(() => !!query.value.trim())
const shown = computed(() => atlas.listed.value.slice(0, LIMIT))

type Row = { kind: 'head', d: Distinction, n: number } | { kind: 'item', r: Restaurant }
const rows = computed<Row[]>(() => {
  if (sort.value !== 'best' || searching.value) return shown.value.map(r => ({ kind: 'item', r }))
  const per = new Map<Distinction, number>()
  for (const r of atlas.listed.value) per.set(r.d, (per.get(r.d) ?? 0) + 1)
  const out: Row[] = []
  let last: Distinction | null = null
  for (const r of shown.value) {
    if (r.d !== last) { out.push({ kind: 'head', d: r.d, n: per.get(r.d) ?? 0 }); last = r.d }
    out.push({ kind: 'item', r })
  }
  return out
})

const summary = computed(() => {
  const n = num(atlas.listed.value.length)
  return atlas.listsEverywhere.value ? t('matches', { n }) : t('inView', { n })
})

// When filters leave nothing in view, the map goes to the matches; when some are in view, it stays put.
watchDebounced(() => [atlas.filtering.value, atlas.filtered.value] as const, ([on, list]) => {
  if (!on || !list.length || list.some(atlas.inside)) return
  atlas.flyToSet(list.slice(0, 2000))
}, { debounce: 450 })

const featured = computed(() => (searching.value ? null : pl.directory.value.find(l => l.pinned) ?? null))

function showAll() {
  let found = atlas.listed.value
  const by = new Map<string, number>()
  for (const r of found) by.set(r.k, (by.get(r.k) ?? 0) + 1)
  const [top, count] = [...by].sort((a, b) => b[1] - a[1])[0] ?? ['', 0]
  if (count >= found.length * 0.7) found = found.filter(r => r.k === top)
  atlas.flyToSet(found.slice(0, 2000))
  nav.snap.value = 'peek'
}

async function openFeatured() {
  if (!featured.value) return
  nav.section.value = 'lists'
  await pl.openList(featured.value.id).catch(() => {})
}

onKeyStroke('/', (e) => {
  if ((e.target as HTMLElement)?.closest?.('input, textarea')) return
  e.preventDefault()
  searchInput.value?.focus()
})

const fortune = computed(() => loc.fortune(atlas.listed.value.length))

// The start page's fortune slip: a new line every few seconds (paused while hovered), or on a tap.
// Each line is drawn once and kept, so panning the map does not change it under the reader.
const startLine = ref('')
const turn = ref(0)
const paused = ref(false)
const EVERY = 9000
function draw() {
  const seed = Math.floor(Math.random() * 1e6)
  const inView = atlas.listed.value
  const stars = inView.reduce((n, r) => n + (r.d === '3' ? 3 : r.d === '2' ? 2 : r.d === '1' ? 1 : 0), 0)
  const starred = inView.filter(r => r.d === '1' || r.d === '2' || r.d === '3')
  const pick = starred.length ? starred[seed % starred.length] : inView[seed % Math.max(1, inView.length)]
  let next = loc.fortuneFor(seed, { stars, pickName: pick?.n, fresh: atlas.all.value.filter(r => r.nw).length })
  if (next === startLine.value) next = loc.fortune(seed + 1)
  startLine.value = next
  turn.value++
}
watch(() => atlas.all.value.length, n => { if (n && !startLine.value) draw() }, { immediate: true })
watch(loc.lang, draw)
const { pause, resume } = useIntervalFn(() => { if (!paused.value && !document.hidden) draw() }, EVERY)
function reroll() {
  draw()
  // Start the wait again so a tapped line gets its full time.
  pause()
  resume()
}
</script>

<template>
  <div class="explore">
    <UiPaneHeader :kicker="t('guideKicker')" :title="t('navExplore')">
      <template #actions>
        <button v-if="!isMobile" class="pill gold" :title="t('kismetTitle')" @click="nav.kismetOpen.value = true">
          <BrandLokmaMark :size="20" /> {{ t('kismet') }}
        </button>
      </template>
    </UiPaneHeader>

    <button
      class="today"
      :title="t('anotherFortune')"
      @click="reroll"
      @mouseenter="paused = true"
      @mouseleave="paused = false"
    >
      <span class="paper slip">
        <Transition name="line" mode="out-in">
          <span :key="turn" class="line">{{ startLine }}</span>
        </Transition>
        <Icon name="ph:arrows-clockwise-bold" class="re" />
      </span>
      <span :key="turn" class="timer" :class="{ paused }" :style="{ animationDuration: `${EVERY}ms` }" />
    </button>

    <label v-if="!isMobile" class="search">
      <Icon name="ph:magnifying-glass-bold" class="si" />
      <input
        ref="searchInput"
        v-model="query"
        type="search"
        :placeholder="t('searchPlaceholder')"
        autocomplete="off"
        @keydown.enter="showAll"
        @keydown.esc="query = ''"
      >
      <kbd v-if="!query" class="mono">/</kbd>
      <button v-else class="clear" :aria-label="t('clearSearch')" @click="query = ''"><Icon name="ph:x-bold" /></button>
    </label>

    <div class="bar">
      <span class="count mono">{{ summary }}</span>
      <label class="sort">
        <Icon name="ph:sort-ascending-bold" />
        <select :value="sort" @change="sort = ($event.target as HTMLSelectElement).value as SortMode; sort === 'near' && !atlas.userPos.value && locate?.()">
          <option value="best">{{ t('sortBest') }}</option>
          <option value="near">{{ t('sortNear') }}</option>
          <option value="az">{{ t('sortAz') }}</option>
        </select>
      </label>
    </div>
    <div class="jumps">
      <button v-if="atlas.listsEverywhere.value" @click="showAll"><Icon name="ph:map-trifold-bold" /> {{ t('showAll') }}</button>
      <template v-else>
        <button @click="map?.showTurkiye()"><Icon name="ph:map-pin-area-bold" /> {{ t('turkiye') }}</button>
        <button @click="map?.showWorld()"><Icon name="ph:globe-hemisphere-west-bold" /> {{ t('world') }}</button>
        <button @click="locate?.()"><Icon name="ph:crosshair-simple-bold" /> {{ t('nearMe') }}</button>
      </template>
    </div>

    <div class="scroll scroll-thin" @mouseleave="atlas.hoverId.value = null">
      <button v-if="featured" class="featured" @click="openFeatured">
        <span class="slip-mini">{{ t('featuredList') }}</span>
        <span class="f-title">{{ featured.title }}</span>
        <span class="f-meta mono">{{ t('placesCount', { n: num(featured.count) }) }}<template v-if="featured.author"> · {{ featured.author }}</template></span>
        <Icon name="ph:arrow-right-bold" class="f-go" />
      </button>

      <template v-for="row in rows" :key="row.kind === 'head' ? `h${row.d}` : row.r.id">
        <h3 v-if="row.kind === 'head'" class="section" :style="{ '--c': `var(--d${row.d})` }">
          <DistinctionMark :d="row.d" :size="11" />
          <span>{{ loc.distinction(row.d) }}</span>
          <i />
          <span class="n mono">{{ num(row.n) }}</span>
        </h3>
        <UiRestaurantRow v-else :r="row.r" :active="atlas.selectedId.value === row.r.id" />
      </template>

      <p v-if="atlas.listed.value.length > LIMIT" class="more">{{ t('moreCount', { n: num(atlas.listed.value.length - LIMIT) }) }}</p>
      <div v-if="!atlas.loading.value && !atlas.listed.value.length" class="empty">
        <p class="slip">{{ fortune }}</p>
        <span>{{ t('emptyFilters') }}</span>
        <button v-if="atlas.filtersActive.value" class="pill" @click="atlas.resetFilters()"><Icon name="ph:arrow-counter-clockwise-bold" /> {{ t('resetFilters') }}</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.explore { display: flex; flex-direction: column; }
.pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 12px 7px 8px;
  border-radius: 99px;
  border: 1px solid var(--line-2);
  background: var(--bg);
  font-size: 13px;
  font-weight: 700;
}
.pill.gold { background: color-mix(in srgb, var(--gold) 18%, var(--bg)); border-color: color-mix(in srgb, var(--gold) 55%, transparent); }
.pill:hover { filter: brightness(0.97); }
.today {
  position: relative;
  display: block;
  margin: -2px 20px 14px;
  padding: 0;
  border: 0;
  background: transparent;
  text-align: left;
  animation: sway 6s ease-in-out infinite;
  transform-origin: 30% 50%;
}
.today:hover { animation-play-state: paused; }
@keyframes sway {
  0%, 100% { rotate: -1.4deg; translate: 0 0; }
  50% { rotate: -0.4deg; translate: 0 -1.5px; }
}
.paper {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 44px;
  padding: 9px 22px 9px 20px;
  font-size: 15.5px;
  line-height: 1.3;
  filter: drop-shadow(0 4px 8px rgba(74, 30, 18, 0.12));
  overflow: hidden;
}
.line { flex: 1; display: block; }
.re { flex-shrink: 0; font-size: 13px; opacity: 0.45; transition: opacity 0.2s, rotate 0.5s; }
.today:hover .re { opacity: 0.9; rotate: 180deg; }
.today:active .paper { transform: scale(0.98); }
/* The wait for the next line, as a thin thread under the slip. */
.timer {
  position: absolute;
  left: 14px;
  right: 14px;
  bottom: -5px;
  height: 2px;
  border-radius: 2px;
  background: color-mix(in srgb, var(--fortune) 35%, transparent);
  transform-origin: left;
  animation: wait linear forwards;
}
.timer.paused { animation-play-state: paused; }
@keyframes wait { from { transform: scaleX(1); } to { transform: scaleX(0); } }
.line-enter-active { transition: opacity 0.35s ease, transform 0.45s cubic-bezier(0.2, 0.9, 0.2, 1.1), filter 0.35s; }
.line-leave-active { transition: opacity 0.2s ease, transform 0.2s ease, filter 0.2s; }
.line-enter-from { opacity: 0; transform: translateY(10px); filter: blur(3px); }
.line-leave-to { opacity: 0; transform: translateY(-8px); filter: blur(2px); }
.search {
  position: relative;
  display: flex;
  align-items: center;
  margin: 4px 20px 0;
}
.si { position: absolute; left: 14px; color: var(--ink-3); pointer-events: none; }
.search input {
  width: 100%;
  padding: 13px 40px;
  border-radius: 14px;
  border: 1.5px solid var(--line-2);
  background: var(--bg-2);
  font-size: 15px;
  outline: none;
  transition: border-color 0.2s, background 0.2s;
}
.search input::-webkit-search-cancel-button { display: none; }
.search input::placeholder { color: var(--ink-3); }
.search input:focus { border-color: var(--gold-d); background: var(--bg); }
kbd {
  position: absolute;
  right: 12px;
  padding: 1px 7px;
  border-radius: 6px;
  border: 1px solid var(--line-2);
  font-size: 12px;
  color: var(--ink-3);
}
.clear { position: absolute; right: 8px; border: 0; background: transparent; padding: 6px; display: grid; color: var(--ink-2); }
.bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 14px 20px 0;
}
.count { font-size: 13px; font-weight: 700; color: var(--ink-2); }
.sort {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: var(--ink-2);
  font-size: 13px;
  font-weight: 600;
}
.sort select { appearance: none; border: 0; background: transparent; font-weight: 700; color: var(--ink); cursor: pointer; outline: none; }
.jumps {
  display: flex;
  gap: 6px;
  padding: 10px 20px 12px;
  border-bottom: 1px solid var(--line);
  overflow-x: auto;
  scrollbar-width: none;
}
.jumps button {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex-shrink: 0;
  padding: 6px 10px;
  border: 0;
  border-radius: 9px;
  background: var(--bg-2);
  color: var(--ink-2);
  font-size: 12.5px;
  font-weight: 600;
}
.jumps button:hover { background: var(--bg-3); color: var(--ink); }
.scroll { flex: 1; min-height: 0; overflow: hidden auto; padding: 4px 10px 20px; }

.featured {
  position: relative;
  width: 100%;
  display: grid;
  gap: 3px;
  margin: 10px 0 6px;
  padding: 16px 44px 15px 16px;
  border-radius: 16px;
  border: 0;
  text-align: left;
  color: var(--brand-ink);
  background-color: var(--brand);
  background-image: radial-gradient(rgba(255, 255, 255, 0.075) 1.6px, transparent 1.8px);
  background-size: 18px 18px;
  overflow: hidden;
  transition: transform 0.2s;
}
.featured:hover { transform: translateY(-1px); }
.slip-mini {
  justify-self: start;
  padding: 2px 12px;
  background: #fffdf4;
  color: var(--fortune);
  font-family: var(--serif);
  font-style: italic;
  font-size: 12.5px;
  clip-path: polygon(0 0, 100% 0, calc(100% - 5px) 50%, 100% 100%, 0 100%, 5px 50%);
  transform: rotate(-2deg);
  margin-bottom: 4px;
}
.f-title { font-family: var(--serif); font-weight: 700; font-size: 20px; letter-spacing: -0.01em; }
.f-meta { font-size: 12px; opacity: 0.7; }
.f-go { position: absolute; right: 16px; top: 50%; translate: 0 -50%; font-size: 18px; color: var(--gold-l); }

.section {
  position: sticky;
  top: 0;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 -10px;
  padding: 14px 20px 6px;
  background: linear-gradient(to bottom, var(--bg) 78%, transparent);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--c);
}
.section i { flex: 1; height: 1px; background: color-mix(in srgb, var(--c) 30%, transparent); }
.section .n { color: var(--ink-3); letter-spacing: 0; font-size: 12px; }
.more { text-align: center; color: var(--ink-3); font-size: 12.5px; padding: 12px; }
.empty {
  display: grid;
  justify-items: center;
  gap: 12px;
  padding: 40px 20px;
  color: var(--ink-2);
  font-size: 13.5px;
  text-align: center;
}
.empty .slip { padding: 10px 26px; font-size: 17px; transform: rotate(-3deg); }
</style>
