<script setup lang="ts">
// Filters for the open list: search, then chips that open small menus, then the active filters as removable tokens.
import { PLACE_CATEGORIES, type ListSort, type PlaceCategory } from '~/composables/usePlaces'

const atlas = useAtlas()
const loc = useLocale()
const { t, num } = loc
const pl = usePlaces()
const f = pl.listFilter
const locate = inject<() => Promise<boolean>>('locate')

type Menu = 'near' | 'city' | 'cat' | 'rating' | 'sort' | null
const open = ref<Menu>(null)
const root = ref<HTMLElement>()
const row = ref<HTMLElement>()
const wrap = ref<HTMLElement>()
const menuLeft = ref(0)
const menuTop = ref(0)
const menuEl = ref<HTMLElement>()
onClickOutside(root, () => { open.value = null })

function toggleMenu(m: Exclude<Menu, null>, e: MouseEvent) {
  if (open.value === m) { open.value = null; return }
  open.value = m
  // Anchor the menu under its chip, kept inside the pane.
  const chip = e.currentTarget as HTMLElement
  const box = wrap.value!.getBoundingClientRect()
  const c = chip.getBoundingClientRect()
  menuLeft.value = Math.max(0, Math.min(c.left - box.left, box.width - 250))
  menuTop.value = c.bottom - box.top + 6
}

const places = computed(() => pl.places.value)
const cats = computed(() => PLACE_CATEGORIES.filter(c => pl.categoryCounts.value.has(c.key)))
const hasRatings = computed(() => places.value.some(p => p.rating > 0))
const hasNotes = computed(() => places.value.some(p => p.note.trim()))
const guideCount = computed(() => pl.guideMatch.value.size)
const RADII = [1, 5, 25]
const SORTS: { key: ListSort, icon: string, label: string }[] = [
  { key: 'newest', icon: 'ph:clock-counter-clockwise-bold', label: 'sortNewest' },
  { key: 'nearest', icon: 'ph:navigation-arrow-bold', label: 'sortNear' },
  { key: 'name', icon: 'ph:text-aa-bold', label: 'sortAz' },
  { key: 'rating', icon: 'ph:star-bold', label: 'sortRating' },
]
const sortLabel = computed(() => t(SORTS.find(s => s.key === f.value.sort)!.label as 'sortNewest'))

function toggleIn<T>(list: T[], v: T) {
  haptic(6)
  return list.includes(v) ? list.filter(x => x !== v) : [...list, v]
}
async function setRadius(km: number) {
  open.value = null
  // A distance needs your location; without it the filter would do nothing, so it stays off.
  if (km && !atlas.userPos.value && !(await locate?.())) return
  f.value.radius = km
  if (km && f.value.sort !== 'nearest') f.value.sort = 'nearest'
}
async function setSort(s: ListSort) {
  open.value = null
  if (s === 'nearest' && !atlas.userPos.value && !(await locate?.())) return
  f.value.sort = s
}

// The active filters, as tokens that remove themselves.
const tokens = computed(() => {
  const out: { key: string, label: string, icon: string, clear: () => void }[] = []
  if (f.value.radius) out.push({ key: 'r', label: t('withinKm', { n: f.value.radius }), icon: 'ph:navigation-arrow-fill', clear: () => { f.value.radius = 0 } })
  if (f.value.inView) out.push({ key: 'v', label: t('onMapNow'), icon: 'ph:frame-corners-bold', clear: () => { f.value.inView = false } })
  if (f.value.guideOnly) out.push({ key: 'g', label: t('inGuideToo'), icon: 'ph:star-fill', clear: () => { f.value.guideOnly = false } })
  for (const c of f.value.cities) out.push({ key: `c${c}`, label: c, icon: 'ph:buildings-bold', clear: () => { f.value.cities = f.value.cities.filter(x => x !== c) } })
  for (const c of f.value.cats) out.push({ key: `k${c}`, label: t(`cat_${c}` as 'cat_food'), icon: `ph:${PLACE_CATEGORIES.find(x => x.key === c)!.icon}`, clear: () => { f.value.cats = f.value.cats.filter(x => x !== c) } })
  if (f.value.minRating) out.push({ key: 'm', label: `${f.value.minRating}★+`, icon: 'ph:star-fill', clear: () => { f.value.minRating = 0 } })
  if (f.value.withNote) out.push({ key: 'n', label: t('withNote'), icon: 'ph:note-pencil-bold', clear: () => { f.value.withNote = false } })
  return out
})
</script>

<template>
  <div ref="root" class="lf">
    <label class="search">
      <Icon name="ph:magnifying-glass-bold" class="si" />
      <input v-model="f.q" type="search" :placeholder="t('searchList')" autocomplete="off" @keydown.esc="f.q = ''">
      <span class="count mono" :class="{ on: pl.filterActive.value }">{{ num(pl.shownPlaces.value.length) }}<i>/{{ num(places.length) }}</i></span>
    </label>

    <div ref="wrap" class="chip-wrap">
    <div ref="row" class="chips">
      <button class="chip" :class="{ on: f.radius, open: open === 'near' }" @click="toggleMenu('near', $event)">
        <Icon name="ph:navigation-arrow-bold" /> {{ f.radius ? t('withinKm', { n: f.radius }) : t('nearMe') }} <Icon name="ph:caret-down-bold" class="caret" />
      </button>
      <button class="chip" :class="{ on: f.inView }" :aria-pressed="f.inView" :title="t('onMapNowHint')" @click="f.inView = !f.inView">
        <Icon name="ph:frame-corners-bold" /> {{ t('onMapNow') }}
      </button>
      <button v-if="guideCount" class="chip guide" :class="{ on: f.guideOnly }" :aria-pressed="f.guideOnly" :title="t('inGuideTooHint')" @click="f.guideOnly = !f.guideOnly">
        <Icon name="ph:star-fill" /> {{ t('inGuideToo') }} <span class="n mono">{{ guideCount }}</span>
      </button>
      <button v-if="pl.cityCounts.value.length > 1" class="chip" :class="{ on: f.cities.length, open: open === 'city' }" @click="toggleMenu('city', $event)">
        <Icon name="ph:buildings-bold" /> {{ t('city') }}<span v-if="f.cities.length" class="dot mono">{{ f.cities.length }}</span> <Icon name="ph:caret-down-bold" class="caret" />
      </button>
      <button v-if="cats.length > 1" class="chip" :class="{ on: f.cats.length, open: open === 'cat' }" @click="toggleMenu('cat', $event)">
        <Icon name="ph:bowl-food-bold" /> {{ t('category') }}<span v-if="f.cats.length" class="dot mono">{{ f.cats.length }}</span> <Icon name="ph:caret-down-bold" class="caret" />
      </button>
      <button v-if="hasRatings" class="chip" :class="{ on: f.minRating, open: open === 'rating' }" @click="toggleMenu('rating', $event)">
        <Icon name="ph:star-bold" /> {{ f.minRating ? `${f.minRating}★+` : t('rating') }} <Icon name="ph:caret-down-bold" class="caret" />
      </button>
      <button v-if="hasNotes" class="chip" :class="{ on: f.withNote }" :aria-pressed="f.withNote" @click="f.withNote = !f.withNote">
        <Icon name="ph:note-pencil-bold" /> {{ t('withNote') }}
      </button>
      <span class="spacer" />
      <button class="chip sort" :class="{ open: open === 'sort' }" @click="toggleMenu('sort', $event)">
        <Icon name="ph:sort-ascending-bold" /> {{ sortLabel }} <Icon name="ph:caret-down-bold" class="caret" />
      </button>
    </div>

    <Transition name="pop">
      <div v-if="open" ref="menuEl" class="menu scroll-thin" :style="{ left: `${menuLeft}px`, top: `${menuTop}px` }">
        <template v-if="open === 'near'">
          <p class="mhead">{{ t('distanceFromYou') }}</p>
          <button v-for="km in RADII" :key="km" class="opt" :class="{ on: f.radius === km }" @click="setRadius(km)">
            <Icon name="ph:circle-dashed-bold" /> {{ t('withinKm', { n: km }) }}
            <Icon v-if="f.radius === km" name="ph:check-bold" class="tick" />
          </button>
          <button v-if="f.radius" class="opt" @click="setRadius(0)"><Icon name="ph:x-bold" /> {{ t('anyDistance') }}</button>
        </template>
        <template v-else-if="open === 'city'">
          <button v-for="c in pl.cityCounts.value" :key="c.name" class="opt" :class="{ on: f.cities.includes(c.name) }" @click="f.cities = toggleIn(f.cities, c.name)">
            <Icon :name="f.cities.includes(c.name) ? 'ph:check-square-fill' : 'ph:square-bold'" class="box" /> {{ c.name }}
            <span class="n mono">{{ num(c.count) }}</span>
          </button>
        </template>
        <template v-else-if="open === 'cat'">
          <button v-for="c in cats" :key="c.key" class="opt" :class="{ on: f.cats.includes(c.key) }" @click="f.cats = toggleIn(f.cats, c.key as PlaceCategory)">
            <Icon :name="f.cats.includes(c.key) ? 'ph:check-square-fill' : 'ph:square-bold'" class="box" />
            <Icon :name="`ph:${c.icon}`" class="cat" /> {{ t(`cat_${c.key}` as 'cat_food') }}
            <span class="n mono">{{ num(pl.categoryCounts.value.get(c.key) ?? 0) }}</span>
          </button>
        </template>
        <template v-else-if="open === 'rating'">
          <button v-for="n in [3, 4, 5]" :key="n" class="opt" :class="{ on: f.minRating === n }" @click="f.minRating = f.minRating === n ? 0 : n; open = null">
            <span class="stars"><Icon v-for="i in n" :key="i" name="ph:star-fill" /></span> {{ n < 5 ? t('andUp') : '' }}
            <Icon v-if="f.minRating === n" name="ph:check-bold" class="tick" />
          </button>
        </template>
        <template v-else-if="open === 'sort'">
          <button v-for="s in SORTS" :key="s.key" class="opt" :class="{ on: f.sort === s.key }" @click="setSort(s.key)">
            <Icon :name="s.icon" /> {{ t(s.label as 'sortNewest') }}
            <Icon v-if="f.sort === s.key" name="ph:check-bold" class="tick" />
          </button>
        </template>
      </div>
    </Transition>
    </div>

    <TransitionGroup v-if="tokens.length" tag="div" name="tok" class="tokens">
      <button v-for="tok in tokens" :key="tok.key" class="token" @click="tok.clear()">
        <Icon :name="tok.icon" /> {{ tok.label }} <Icon name="ph:x-bold" class="x" />
      </button>
      <button key="clear" class="clear-all" @click="pl.resetListFilter()">{{ t('clearFilters') }}</button>
    </TransitionGroup>
  </div>
</template>

<style scoped>
.lf {
  position: sticky;
  top: 0;
  z-index: 3;
  display: grid;
  /* Without this the column grows to the chip row's full width instead of letting the chips scroll. */
  grid-template-columns: minmax(0, 1fr);
  gap: 10px;
  padding: 14px 20px 12px;
  background: var(--bg);
  border-bottom: 1px solid var(--line);
}
.search {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 0 8px 0 13px;
  border-radius: 13px;
  border: 1.5px solid var(--line-2);
  background: var(--bg-2);
  transition: border-color 0.2s, background 0.2s;
}
.search:focus-within { border-color: var(--pist); background: var(--bg); }
.si { color: var(--ink-3); flex-shrink: 0; }
.search input { flex: 1; min-width: 0; padding: 10px 0; border: 0; background: transparent; outline: none; font-size: 14.5px; }
.search input::-webkit-search-cancel-button { display: none; }
.search input::placeholder { color: var(--ink-3); }
.count {
  flex-shrink: 0;
  padding: 3px 8px;
  border-radius: 8px;
  background: var(--bg-3);
  font-size: 12px;
  font-weight: 700;
  color: var(--ink-2);
  transition: background 0.2s, color 0.2s;
}
.count i { font-style: normal; opacity: 0.55; font-weight: 500; }
.count.on { background: var(--pist); color: #fffdf4; }

.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
  padding: 7px 11px;
  border-radius: 99px;
  border: 1px solid var(--line-2);
  background: var(--bg);
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
  transition: background 0.18s, color 0.18s, border-color 0.18s, transform 0.15s;
}
.chip:hover { background: var(--bg-2); }
.chip:active { transform: scale(0.96); }
.chip.open { border-color: var(--ink-2); }
.chip.on { background: var(--pist); border-color: var(--pist); color: #fffdf4; }
.chip.guide :first-child { color: var(--d1); }
.chip.guide.on { background: var(--d1); border-color: var(--d1); }
.chip.guide.on :first-child { color: #fffdf4; }
.chip .n { font-size: 11.5px; opacity: 0.7; }
.caret { font-size: 10px; opacity: 0.6; }
.dot {
  min-width: 17px;
  padding: 0 5px;
  border-radius: 99px;
  background: #fffdf4;
  color: var(--pist-2);
  font-size: 11px;
  line-height: 17px;
  text-align: center;
}
.spacer { flex: 1 0 0; }
.chip.sort { border-style: dashed; }

.chip-wrap { position: relative; min-width: 0; }
.menu {
  position: absolute;
  z-index: 5;
  width: 250px;
  max-height: 320px;
  overflow-y: auto;
  padding: 6px;
  border-radius: 16px;
  border: 1px solid var(--line-2);
  background: var(--bg);
  box-shadow: var(--shadow);
}
.mhead { margin: 4px 8px 6px; font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: var(--ink-3); }
.opt {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 9px 10px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  font-size: 14px;
  text-align: left;
}
.opt:hover { background: var(--bg-2); }
.opt.on { font-weight: 700; }
.opt .box { color: var(--ink-3); font-size: 17px; }
.opt.on .box { color: var(--pist); }
.opt .cat { color: var(--pist); }
.opt .n { margin-left: auto; font-size: 12px; color: var(--ink-3); }
.tick { margin-left: auto; color: var(--pist); }
.stars { display: inline-flex; color: var(--gold-d); }

.tokens { display: flex; flex-wrap: wrap; gap: 6px; }
.token {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 6px 4px 9px;
  border-radius: 8px;
  border: 0;
  background: color-mix(in srgb, var(--pist) 13%, var(--bg));
  color: var(--pist-2);
  font-size: 12.5px;
  font-weight: 700;
}
.token .x { font-size: 11px; opacity: 0.6; padding: 2px; border-radius: 5px; }
.token:hover .x { opacity: 1; background: color-mix(in srgb, var(--pist) 20%, transparent); }
.clear-all { border: 0; background: transparent; color: var(--fortune); font-size: 12.5px; font-weight: 700; padding: 4px 6px; }
.pop-enter-active, .pop-leave-active { transition: opacity 0.16s, transform 0.2s cubic-bezier(0.2, 0.9, 0.2, 1.2); }
.pop-enter-from, .pop-leave-to { opacity: 0; transform: translateY(-6px) scale(0.98); }
.tok-enter-active, .tok-leave-active { transition: opacity 0.2s, transform 0.25s; }
.tok-enter-from, .tok-leave-to { opacity: 0; transform: scale(0.85); }
</style>
