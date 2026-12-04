<script setup lang="ts">
import type { Basemap } from '~/composables/useAtlas'
import type { Section } from '~/composables/useNav'

const nav = useNav()
const atlas = useAtlas()
const loc = useLocale()
const { t } = loc
const pl = usePlaces()

const items = computed<{ key: Section, icon: string, label: string, badge?: number }[]>(() => [
  { key: 'explore', icon: 'ph:compass-rose-duotone', label: t('navExplore') },
  { key: 'lists', icon: 'ph:list-heart-duotone', label: t('navLists') },
  { key: 'me', icon: 'ph:bookmarks-simple-duotone', label: t('navMe'), badge: atlas.savedIds.value.length + pl.myLists.value.length || undefined },
])

const STYLES: { key: Basemap, icon: string }[] = [
  { key: 'day', icon: 'ph:sun-duotone' },
  { key: 'night', icon: 'ph:moon-stars-duotone' },
  { key: 'satellite', icon: 'ph:globe-hemisphere-east-duotone' },
]
function cycleStyle() {
  const i = STYLES.findIndex(s => s.key === atlas.basemap.value)
  atlas.basemap.value = STYLES[(i + 1) % STYLES.length]!.key
}
const styleIcon = computed(() => STYLES.find(s => s.key === atlas.basemap.value)?.icon ?? 'ph:sun-duotone')
</script>

<template>
  <nav class="rail dotted" :aria-label="t('navLabel')">
    <button class="home" :aria-label="t('navExplore')" @click="nav.go('explore')">
      <BrandLokmaMark :size="44" />
    </button>

    <div class="items">
      <button
        v-for="item in items"
        :key="item.key"
        class="item"
        :class="{ on: nav.section.value === item.key }"
        :aria-current="nav.section.value === item.key ? 'page' : undefined"
        @click="nav.go(item.key)"
      >
        <span class="icon"><Icon :name="item.icon" /><i v-if="item.badge" class="badge mono">{{ item.badge }}</i></span>
        <span class="label">{{ item.label }}</span>
      </button>
    </div>

    <button class="kismet" :title="t('kismetTitle')" @click="nav.kismetOpen.value = true">
      <span class="ball"><BrandLokmaMark :size="30" /></span>
      <span class="label">{{ t('kismet') }}</span>
    </button>

    <div class="foot">
      <button class="small" :title="t('mapStyle')" :aria-label="t('mapStyle')" @click="cycleStyle"><Icon :name="styleIcon" /></button>
      <button class="small lang mono" :aria-label="t('languageLabel')" :title="t('languageLabel')" @click="loc.lang.value = loc.lang.value === 'tr' ? 'en' : 'tr'">
        {{ loc.lang.value === 'tr' ? 'TR' : 'EN' }}
      </button>
    </div>
  </nav>
</template>

<style scoped>
.rail {
  position: fixed;
  z-index: 22;
  inset: 0 auto 0 0;
  width: 76px;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 14px 0 12px;
  color: var(--brand-ink);
}
.home {
  border: 0;
  background: transparent;
  padding: 4px;
  border-radius: 14px;
  transition: transform 0.3s cubic-bezier(0.3, 1.6, 0.5, 1);
}
.home:hover { transform: rotate(-8deg) scale(1.06); }
.items {
  display: grid;
  gap: 4px;
  margin-top: 22px;
  width: 100%;
  padding: 0 8px;
}
.item {
  position: relative;
  display: grid;
  justify-items: center;
  gap: 4px;
  padding: 10px 0 8px;
  border: 0;
  border-radius: 14px;
  background: transparent;
  color: rgba(246, 234, 211, 0.62);
  transition: background 0.2s, color 0.2s;
}
.item:hover { color: var(--brand-ink); background: rgba(246, 234, 211, 0.06); }
.item.on { color: var(--brand-ink); background: rgba(246, 234, 211, 0.12); }
.item.on::before {
  content: '';
  position: absolute;
  left: -8px;
  top: 14px;
  bottom: 14px;
  width: 3px;
  border-radius: 0 3px 3px 0;
  background: var(--gold);
}
.icon { position: relative; font-size: 25px; display: grid; }
.badge {
  position: absolute;
  top: -5px;
  right: -9px;
  min-width: 16px;
  padding: 0 4px;
  border-radius: 99px;
  background: var(--gold);
  color: var(--on-accent);
  font-size: 10px;
  font-style: normal;
  font-weight: 700;
  line-height: 16px;
  text-align: center;
}
.label { font-size: 11px; font-weight: 600; letter-spacing: 0.01em; }
.kismet {
  display: grid;
  justify-items: center;
  gap: 4px;
  margin-top: 18px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--gold-l);
}
.ball {
  width: 50px;
  height: 50px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: rgba(246, 234, 211, 0.1);
  box-shadow: 0 0 0 1.5px rgba(230, 166, 60, 0.55);
  transition: transform 0.35s cubic-bezier(0.3, 1.6, 0.5, 1), background 0.2s;
}
.kismet:hover .ball { transform: translateY(-2px) rotate(10deg); background: rgba(230, 166, 60, 0.2); }
.foot {
  margin-top: auto;
  display: grid;
  gap: 6px;
}
.small {
  width: 44px;
  height: 40px;
  display: grid;
  place-items: center;
  border-radius: 12px;
  border: 1px solid rgba(246, 234, 211, 0.18);
  background: transparent;
  color: var(--brand-ink);
  font-size: 19px;
}
.small:hover { background: rgba(246, 234, 211, 0.08); }
.lang { font-size: 13px; font-weight: 700; }
</style>
