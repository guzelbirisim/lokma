<script setup lang="ts">
// Phones: the three sections, with Kısmet as a raised lokma in the middle.
import type { Section } from '~/composables/useNav'

const nav = useNav()
const loc = useLocale()
const { t } = loc
const items = computed<{ key: Section, icon: string, label: string }[]>(() => [
  { key: 'explore', icon: 'ph:compass-rose-duotone', label: t('navExplore') },
  { key: 'lists', icon: 'ph:list-heart-duotone', label: t('navLists') },
  { key: 'me', icon: 'ph:bookmarks-simple-duotone', label: t('navMe') },
])
</script>

<template>
  <nav class="bottom-nav">
    <button v-for="item in items.slice(0, 2)" :key="item.key" :class="{ on: nav.section.value === item.key }" @click="nav.go(item.key)">
      <Icon :name="item.icon" /><span>{{ item.label }}</span>
    </button>
    <button class="kismet" :aria-label="t('kismet')" @click="nav.kismetOpen.value = true">
      <span class="ball dotted"><BrandLokmaMark :size="34" /></span><span>{{ t('kismet') }}</span>
    </button>
    <button v-for="item in items.slice(2)" :key="item.key" :class="{ on: nav.section.value === item.key }" @click="nav.go(item.key)">
      <Icon :name="item.icon" /><span>{{ item.label }}</span>
    </button>
  </nav>
</template>

<style scoped>
.bottom-nav {
  position: fixed;
  z-index: 24;
  left: 0;
  right: 0;
  bottom: 0;
  height: calc(64px + env(safe-area-inset-bottom));
  padding-bottom: env(safe-area-inset-bottom);
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  background: var(--bg);
  border-top: 1px solid var(--line);
}
button {
  display: grid;
  justify-items: center;
  align-content: center;
  gap: 3px;
  border: 0;
  background: transparent;
  color: var(--ink-3);
  font-size: 11px;
  font-weight: 600;
}
button :first-child { font-size: 24px; }
button.on { color: var(--brand); }
html[data-theme='dark'] button.on { color: var(--gold); }
.kismet { color: var(--ink-2); }
.ball {
  width: 54px;
  height: 54px;
  margin-top: -26px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  border: 4px solid var(--bg);
  box-shadow: var(--shadow-sm);
}
</style>
