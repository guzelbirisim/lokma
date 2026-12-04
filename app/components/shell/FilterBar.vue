<script setup lang="ts">
import { DISTINCTIONS, type Distinction } from '~/composables/useAtlas'

const atlas = useAtlas()
const loc = useLocale()
const { t, num } = loc
const { enabled, onlyNew, country, prices, cuisine, tags, counts } = atlas

type Menu = 'price' | 'cuisine' | 'theme' | 'country' | null
const open = ref<Menu>(null)
const bar = ref<HTMLElement>()
onClickOutside(bar, () => { open.value = null })
const menuLeft = ref(0)

// The chip row scrolls sideways: with the mouse wheel, or the arrows that show when there is more to see.
const chipsEl = ref<HTMLElement>()
const canLeft = ref(false)
const canRight = ref(false)
function updateArrows() {
  const el = chipsEl.value
  if (!el) return
  canLeft.value = el.scrollLeft > 4
  canRight.value = el.scrollLeft + el.clientWidth < el.scrollWidth - 4
}
function onWheel(e: WheelEvent) {
  const el = chipsEl.value
  if (!el || Math.abs(e.deltaY) <= Math.abs(e.deltaX) || el.scrollWidth <= el.clientWidth) return
  e.preventDefault()
  el.scrollLeft += e.deltaY
}
function nudge(dir: 1 | -1) {
  chipsEl.value?.scrollBy({ left: dir * 260, behavior: 'smooth' })
}
useResizeObserver(chipsEl, updateArrows)
onMounted(() => nextTick(updateArrows))
// Each menu opens under its own chip, kept on screen.
function toggleMenu(m: Exclude<Menu, null>, e: MouseEvent) {
  if (open.value === m) { open.value = null; return }
  open.value = m
  const box = bar.value!.getBoundingClientRect()
  const left = (e.currentTarget as HTMLElement).getBoundingClientRect().left - box.left
  menuLeft.value = Math.max(0, Math.min(left, box.width - 290))
}

const newCount = computed(() => atlas.all.value.filter(r => r.nw).length)
const allOn = computed(() => enabled.value.length === DISTINCTIONS.length)

function toggle(d: Distinction) {
  haptic(6)
  // From "everything", a tap focuses on that distinction; after that, taps add or remove.
  if (allOn.value) enabled.value = [d]
  else if (enabled.value.includes(d)) enabled.value = enabled.value.length === 1 ? DISTINCTIONS.map(x => x.key) : enabled.value.filter(x => x !== d)
  else enabled.value = [...enabled.value, d]
}
const isOn = (d: Distinction) => !allOn.value && enabled.value.includes(d)

const cuisineQuery = ref('')
const cuisineOptions = computed(() => {
  const q = cuisineQuery.value.trim().toLocaleLowerCase(loc.lang.value)
  return atlas.cuisines.value.filter(c => !q || loc.cuisine(c.name).toLocaleLowerCase(loc.lang.value).includes(q) || c.name.toLowerCase().includes(q)).slice(0, 60)
})
const countryQuery = ref('')
const countryOptions = computed(() => {
  const q = countryQuery.value.trim().toLocaleLowerCase(loc.lang.value)
  return atlas.countries.value
    .map(c => ({ ...c, label: loc.country(c.slug) }))
    .filter(c => !q || c.label.toLocaleLowerCase(loc.lang.value).includes(q))
    .sort((a, b) => a.label.localeCompare(b.label, loc.lang.value))
})
const PRICE_KEYS = ['priceBudget', 'priceModerate', 'priceSpecial', 'priceLavish'] as const

function pickCountry(slug: string) {
  country.value = country.value === slug ? '' : slug
  cuisine.value = ''
  open.value = null
  if (country.value) nextTick(() => atlas.flyToSet(atlas.filtered.value))
}
function togglePrice(p: number) {
  prices.value = prices.value.includes(p) ? prices.value.filter(x => x !== p) : [...prices.value, p].sort()
}
function toggleTag(slug: string) {
  tags.value = tags.value.includes(slug) ? tags.value.filter(x => x !== slug) : [...tags.value, slug]
}
const extra = computed(() => !allOn.value || onlyNew.value || atlas.extraFilterCount.value > 0)
</script>

<template>
  <div ref="bar" class="filter-bar">
    <button v-if="canLeft" class="arrow l" :aria-label="t('scrollLeft')" @click="nudge(-1)"><Icon name="ph:caret-left-bold" /></button>
    <button v-if="canRight" class="arrow r" :aria-label="t('scrollRight')" @click="nudge(1)"><Icon name="ph:caret-right-bold" /></button>
    <div ref="chipsEl" class="chips" :class="{ 'fade-l': canLeft, 'fade-r': canRight }" @scroll.passive="updateArrows" @wheel="onWheel">
      <button
        v-for="d in DISTINCTIONS"
        :key="d.key"
        class="chip"
        :class="{ on: isOn(d.key) }"
        :style="{ '--c': `var(--d${d.key})` }"
        :aria-pressed="isOn(d.key)"
        @click="toggle(d.key)"
      >
        <DistinctionMark :d="d.key" :size="11" />
        <span>{{ loc.distinctionShort(d.key) }}</span>
        <span class="n mono">{{ num(counts[d.key]) }}</span>
      </button>
      <button class="chip new" :class="{ on: onlyNew }" :aria-pressed="onlyNew" @click="onlyNew = !onlyNew">
        <Icon name="ph:sparkle-fill" /> <span>{{ t('newlyAdded') }}</span> <span class="n mono">{{ num(newCount) }}</span>
      </button>
      <span class="sep" />
      <button class="chip menu" :class="{ on: prices.length, open: open === 'price' }" @click="toggleMenu('price', $event)">
        <Icon name="ph:coins-bold" /> {{ t('price') }}<span v-if="prices.length" class="dot mono">{{ prices.length }}</span> <Icon name="ph:caret-down-bold" class="caret" />
      </button>
      <button class="chip menu" :class="{ on: cuisine, open: open === 'cuisine' }" @click="toggleMenu('cuisine', $event)">
        <Icon name="ph:bowl-food-bold" /> {{ cuisine ? loc.cuisine(cuisine) : t('cuisine') }} <Icon name="ph:caret-down-bold" class="caret" />
      </button>
      <button class="chip menu" :class="{ on: tags.length, open: open === 'theme' }" @click="toggleMenu('theme', $event)">
        <Icon name="ph:sparkle-bold" /> {{ t('themes') }}<span v-if="tags.length" class="dot mono">{{ tags.length }}</span> <Icon name="ph:caret-down-bold" class="caret" />
      </button>
      <button class="chip menu" :class="{ on: country, open: open === 'country' }" @click="toggleMenu('country', $event)">
        <Icon name="ph:globe-hemisphere-east-bold" /> {{ country ? loc.country(country) : t('country') }} <Icon name="ph:caret-down-bold" class="caret" />
      </button>
      <button v-if="extra" class="chip clear" @click="atlas.resetFilters(); open = null">
        <Icon name="ph:x-bold" /> {{ t('clearFilters') }}
      </button>
    </div>

    <Transition name="pop">
      <div v-if="open" class="menu-panel scroll-thin" :class="open" :style="{ marginLeft: `${menuLeft}px` }">
        <template v-if="open === 'price'">
          <button v-for="(key, i) in PRICE_KEYS" :key="key" class="opt" :class="{ on: prices.includes(i + 1) }" @click="togglePrice(i + 1)">
            <span class="coins mono">{{ '●'.repeat(i + 1) }}</span> {{ t(key) }}
            <Icon v-if="prices.includes(i + 1)" name="ph:check-bold" class="tick" />
          </button>
        </template>
        <template v-else-if="open === 'cuisine'">
          <input v-model="cuisineQuery" class="find" :placeholder="t('findCuisine')">
          <button v-if="cuisine" class="opt" @click="cuisine = ''; open = null"><Icon name="ph:x-bold" /> {{ t('allCuisines') }}</button>
          <button v-for="c in cuisineOptions" :key="c.name" class="opt" :class="{ on: cuisine === c.name }" @click="cuisine = c.name; open = null">
            {{ loc.cuisine(c.name) }} <span class="n mono">{{ num(c.count) }}</span>
          </button>
        </template>
        <template v-else-if="open === 'theme'">
          <button v-for="x in atlas.tagList.value" :key="x.slug" class="opt" :class="{ on: tags.includes(x.slug) }" @click="toggleTag(x.slug)">
            <Icon :name="x.icon" /> {{ loc.tag(x.slug) }}
            <Icon v-if="tags.includes(x.slug)" name="ph:check-bold" class="tick" />
          </button>
        </template>
        <template v-else-if="open === 'country'">
          <input v-model="countryQuery" class="find" :placeholder="t('findCountry')">
          <button v-if="country" class="opt" @click="pickCountry(country)"><Icon name="ph:x-bold" /> {{ t('allCountries') }}</button>
          <button v-for="c in countryOptions" :key="c.slug" class="opt" :class="{ on: country === c.slug }" @click="pickCountry(c.slug)">
            {{ c.label }} <span class="n mono">{{ num(c.count) }}</span>
          </button>
        </template>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.filter-bar {
  position: fixed;
  z-index: 18;
  top: 14px;
  left: 496px;
  right: 80px;
  pointer-events: none;
}
.chips {
  display: flex;
  gap: 6px;
  overflow-x: auto;
  scrollbar-width: none;
  padding: 2px 2px 8px;
  pointer-events: auto;
}
.chips.fade-r { mask-image: linear-gradient(to right, #000 calc(100% - 60px), transparent); }
.chips.fade-l { mask-image: linear-gradient(to left, #000 calc(100% - 60px), transparent); }
.chips.fade-l.fade-r { mask-image: linear-gradient(to right, transparent, #000 60px, #000 calc(100% - 60px), transparent); }
.arrow {
  position: absolute;
  top: 2px;
  z-index: 2;
  width: 36px;
  height: 36px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  border: 1px solid var(--line-2);
  background: var(--bg);
  box-shadow: var(--shadow-sm);
  pointer-events: auto;
  font-size: 15px;
}
.arrow.l { left: -6px; }
.arrow.r { right: -6px; }
.arrow:hover { background: var(--bg-2); }
.chips::-webkit-scrollbar { display: none; }
.chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
  padding: 8px 12px;
  border-radius: 99px;
  border: 1px solid var(--line-2);
  background: var(--glass);
  backdrop-filter: blur(10px);
  box-shadow: var(--shadow-sm);
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
  transition: background 0.2s, color 0.2s, border-color 0.2s, transform 0.15s;
}
.chip:hover { border-color: var(--line-2); background: var(--bg); }
.chip:active { transform: scale(0.96); }
.chip .n { color: var(--ink-3); font-size: 12px; font-weight: 500; }
.chip.on {
  background: var(--c, var(--brand));
  border-color: var(--c, var(--brand));
  color: #fffdf4;
}
.chip.on .n { color: rgba(255, 253, 244, 0.75); }
.chip.on :deep(.mark) { color: #fffdf4 !important; }
.chip.new { --c: var(--pist); }
.chip.new :first-child { color: var(--pist); }
.chip.new.on :first-child { color: #fffdf4; }
.chip.menu { --c: var(--brand); }
.chip.menu.open { border-color: var(--ink-2); }
.caret { font-size: 11px; opacity: 0.6; }
.dot {
  min-width: 18px;
  padding: 0 5px;
  border-radius: 99px;
  background: var(--gold);
  color: var(--on-accent);
  font-size: 11px;
  line-height: 18px;
  text-align: center;
}
.chip.clear { color: var(--fortune); }
.sep { width: 1px; flex-shrink: 0; margin: 6px 2px; background: var(--line-2); }

.menu-panel {
  pointer-events: auto;
  width: 290px;
  max-height: min(420px, 60vh);
  overflow-y: auto;
  padding: 6px;
  border-radius: 16px;
  border: 1px solid var(--line-2);
  background: var(--bg);
  box-shadow: var(--shadow);
}
.find {
  width: 100%;
  margin-bottom: 4px;
  padding: 9px 11px;
  border-radius: 10px;
  border: 1px solid var(--line-2);
  background: var(--bg-2);
  outline: none;
  font-size: 14px;
}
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
.opt.on { background: var(--bg-3); font-weight: 700; }
.opt .n { margin-left: auto; color: var(--ink-3); font-size: 12px; }
.coins { width: 42px; color: var(--gold-d); font-weight: 700; }
.tick { margin-left: auto; color: var(--pist); }
.pop-enter-active, .pop-leave-active { transition: opacity 0.18s, transform 0.22s cubic-bezier(0.2, 0.9, 0.2, 1.2); }
.pop-enter-from, .pop-leave-to { opacity: 0; transform: translateY(-6px) scale(0.98); }

@media (max-width: 760px) {
  .arrow { display: none; }
  .filter-bar { top: calc(72px + env(safe-area-inset-top)); left: 0; right: 0; }
  .chips { padding: 2px 12px 8px; mask-image: none; }
  .menu-panel { width: calc(100% - 24px); }
}
</style>
