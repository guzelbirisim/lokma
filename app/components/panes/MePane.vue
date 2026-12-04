<script setup lang="ts">
import type { Basemap } from '~/composables/useAtlas'
import type { MeTab } from '~/composables/useNav'
import type { ListSummary } from '~/composables/usePlaces'

const atlas = useAtlas()
const loc = useLocale()
const { t, num } = loc
const pl = usePlaces()
const nav = useNav()
const toast = useToast()

const tabs = computed<{ key: MeTab, icon: string, label: string, n: number }[]>(() => [
  { key: 'saved', icon: 'ph:bookmark-simple-fill', label: t('saved'), n: atlas.savedIds.value.length },
  { key: 'visited', icon: 'ph:check-circle-fill', label: t('visited'), n: atlas.visitedIds.value.length },
  { key: 'lists', icon: 'ph:list-heart-fill', label: t('yourLists'), n: pl.myLists.value.length },
])

// Stars collected: the stars of every visited restaurant, a small reward for eating well.
const stars = computed(() => atlas.visitedIds.value.reduce((sum, id) => {
  const d = atlas.byId.value.get(id)?.d
  return sum + (d === '3' ? 3 : d === '2' ? 2 : d === '1' ? 1 : 0)
}, 0))

const restaurants = computed(() => atlas.listed.value)
const myLists = computed(() => pl.myLists.value.map(o => pl.directory.value.find(l => l.id === o.id) ?? { id: o.id, title: o.title || '…', author: '', pinned: false, count: -1, updatedAt: '', preview: [], google: false } as ListSummary))

async function openList(l: ListSummary) {
  nav.section.value = 'lists'
  try { await pl.openList(l.id) }
  catch { toast.say(t('listMissing')); pl.forget(l.id) }
}

const STYLES: { key: Basemap, icon: string }[] = [
  { key: 'day', icon: 'ph:sun-duotone' },
  { key: 'night', icon: 'ph:moon-stars-duotone' },
  { key: 'satellite', icon: 'ph:globe-hemisphere-east-duotone' },
]
const adminOpen = ref(false)
const adminKey = ref('')
const adminBad = ref(false)
async function unlock() {
  adminBad.value = false
  try {
    if (await pl.unlockAdmin(adminKey.value)) { adminKey.value = ''; adminOpen.value = false; toast.say(t('adminOn')) }
    else adminBad.value = true
  }
  catch { adminBad.value = true }
}
</script>

<template>
  <div class="me">
    <UiPaneHeader :kicker="t('meKicker')" :title="t('navMe')">
      <template #sub>
        <p class="stats mono">
          {{ num(atlas.savedIds.value.length) }} {{ t('savedShort') }} · {{ num(atlas.visitedIds.value.length) }} {{ t('visitedShort') }} · <b>★ {{ num(stars) }}</b>
        </p>
      </template>
    </UiPaneHeader>

    <div class="seg" role="tablist">
      <button v-for="tab in tabs" :key="tab.key" role="tab" :aria-selected="nav.meTab.value === tab.key" :class="{ on: nav.meTab.value === tab.key }" @click="nav.meTab.value = tab.key">
        <Icon :name="tab.icon" /> {{ tab.label }} <span class="n mono">{{ tab.n }}</span>
      </button>
    </div>

    <div class="scroll scroll-thin">
      <template v-if="nav.meTab.value !== 'lists'">
        <UiRestaurantRow v-for="r in restaurants.slice(0, 200)" :key="r.id" :r="r" :active="atlas.selectedId.value === r.id" />
        <div v-if="!restaurants.length" class="empty">
          <p class="slip">{{ nav.meTab.value === 'saved' ? t('emptySavedFortune') : t('emptyVisitedFortune') }}</p>
          <span>{{ nav.meTab.value === 'saved' ? t('emptySaved') : t('emptyVisited') }}</span>
          <button class="go" @click="nav.go('explore')"><Icon name="ph:compass-rose-bold" /> {{ t('navExplore') }}</button>
        </div>
      </template>
      <template v-else>
        <button v-for="l in myLists" :key="l.id" class="card" @click="openList(l)">
          <span class="text">
            <span class="name">{{ l.title }}</span>
            <span v-if="l.count >= 0" class="meta mono">{{ t('placesCount', { n: num(l.count) }) }}</span>
          </span>
          <UiListPreview :points="l.preview" />
        </button>
        <div v-if="!myLists.length" class="empty">
          <p class="slip">{{ t('createFortune') }}</p>
          <button class="go" @click="nav.go('lists')"><Icon name="ph:plus-bold" /> {{ t('createList') }}</button>
        </div>
      </template>

      <section class="settings">
        <h2>{{ t('settings') }}</h2>
        <div class="setting">
          <span>{{ t('languageSetting') }}</span>
          <div class="mini-seg">
            <button :class="{ on: loc.lang.value === 'tr' }" @click="loc.lang.value = 'tr'">Türkçe</button>
            <button :class="{ on: loc.lang.value === 'en' }" @click="loc.lang.value = 'en'">English</button>
          </div>
        </div>
        <div class="setting">
          <span>{{ t('mapStyle') }}</span>
          <div class="mini-seg">
            <button v-for="s in STYLES" :key="s.key" :class="{ on: atlas.basemap.value === s.key }" :title="t(s.key)" @click="atlas.basemap.value = s.key">
              <Icon :name="s.icon" />
            </button>
          </div>
        </div>
        <div class="setting admin">
          <template v-if="pl.isAdmin.value">
            <span><Icon name="ph:shield-check-fill" class="ok" /> {{ t('adminOn') }}</span>
            <button class="ghost" @click="pl.lockAdmin()">{{ t('signOut') }}</button>
          </template>
          <button v-else-if="!adminOpen" class="ghost quiet" @click="adminOpen = true"><Icon name="ph:shield" /> {{ t('adminSignIn') }}</button>
          <form v-else class="admin-form" @submit.prevent="unlock">
            <input v-model="adminKey" type="password" autocomplete="current-password" :placeholder="t('keyPlaceholder')" :class="{ bad: adminBad }" @input="adminBad = false">
            <button type="submit" class="ghost">{{ t('unlock') }}</button>
          </form>
        </div>
        <p class="fine">{{ t('footer', { date: atlas.data.value ? loc.date(atlas.data.value.fetchedAt) : '' }) }}</p>
      </section>
    </div>
  </div>
</template>

<style scoped>
.me { display: flex; flex-direction: column; }
.stats { margin: 6px 0 0; font-size: 12.5px; color: var(--ink-2); }
.stats b { color: var(--d3); }
.seg {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 4px;
  margin: 4px 20px 6px;
  padding: 4px;
  border-radius: 14px;
  background: var(--bg-2);
}
.seg button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 8px 4px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: var(--ink-2);
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
}
.seg button.on { background: var(--bg); color: var(--ink); box-shadow: 0 1px 4px rgba(74, 30, 18, 0.12); }
.seg .n { font-size: 11px; color: var(--ink-3); }
.scroll { flex: 1; min-height: 0; overflow: hidden auto; padding: 6px 10px 24px; }
.empty { display: grid; justify-items: center; gap: 12px; padding: 34px 20px; text-align: center; color: var(--ink-2); font-size: 13.5px; }
.empty .slip { padding: 10px 26px; font-size: 16px; rotate: -2.5deg; }
.go {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 9px 14px;
  border-radius: 99px;
  border: 0;
  background: var(--brand);
  color: var(--brand-ink);
  font-weight: 700;
  font-size: 13.5px;
}
.card {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 0 0 8px;
  padding: 12px 12px 12px 16px;
  border-radius: 16px;
  border: 1px solid var(--line);
  background: var(--bg);
  text-align: left;
}
.card:hover { background: var(--bg-2); }
.text { flex: 1; min-width: 0; display: grid; gap: 3px; }
.name { font-family: var(--serif); font-size: 18px; font-weight: 700; }
.meta { font-size: 12.5px; color: var(--ink-2); }
.settings {
  margin: 26px 10px 0;
  padding: 16px;
  border-radius: 18px;
  background: var(--bg-2);
  display: grid;
  gap: 12px;
}
.settings h2 { margin: 0; font-family: var(--serif); font-size: 18px; }
.setting { display: flex; align-items: center; justify-content: space-between; gap: 10px; font-size: 14px; font-weight: 600; }
.mini-seg { display: flex; gap: 3px; padding: 3px; border-radius: 11px; background: var(--bg); border: 1px solid var(--line); }
.mini-seg button { padding: 6px 10px; border: 0; border-radius: 8px; background: transparent; font-size: 13px; font-weight: 600; color: var(--ink-2); display: inline-flex; align-items: center; }
.mini-seg button.on { background: var(--brand); color: var(--brand-ink); }
.ghost { padding: 7px 12px; border-radius: 10px; border: 1px solid var(--line-2); background: var(--bg); font-size: 13px; font-weight: 600; display: inline-flex; align-items: center; gap: 6px; }
.quiet { border: 0; background: transparent; padding: 4px 0; color: var(--ink-3); }
.ok { color: var(--pist); }
.admin-form { display: flex; gap: 6px; width: 100%; }
.admin-form input { flex: 1; min-width: 0; padding: 8px 10px; border-radius: 10px; border: 1px solid var(--line-2); background: var(--bg); outline: none; }
.admin-form input.bad { border-color: var(--fortune); }
.fine { margin: 4px 0 0; font-size: 11px; line-height: 1.5; color: var(--ink-3); }
</style>
