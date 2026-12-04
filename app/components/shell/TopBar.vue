<script setup lang="ts">
// Phones: a floating search pill at the top, with the mark and the language switch.
const atlas = useAtlas()
const loc = useLocale()
const { t } = loc
const nav = useNav()
function focus() {
  if (nav.section.value !== 'explore') nav.go('explore')
  atlas.select(null, false)
  nav.snap.value = 'full'
}
</script>

<template>
  <div class="topbar">
    <BrandLokmaMark :size="30" class="mark" />
    <input
      v-model="atlas.query.value"
      type="search"
      :placeholder="t('searchPlaceholder')"
      autocomplete="off"
      enterkeyhint="search"
      @focus="focus"
      @keydown.enter="($event.target as HTMLInputElement).blur(); nav.snap.value = 'half'"
    >
    <button v-if="atlas.query.value" class="x" :aria-label="t('clearSearch')" @click="atlas.query.value = ''"><Icon name="ph:x-bold" /></button>
    <button class="lang mono" :aria-label="t('languageLabel')" @click="loc.lang.value = loc.lang.value === 'tr' ? 'en' : 'tr'">{{ loc.lang.value.toUpperCase() }}</button>
  </div>
</template>

<style scoped>
.topbar {
  position: fixed;
  z-index: 19;
  top: calc(12px + env(safe-area-inset-top));
  left: 12px;
  right: 12px;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 6px 6px 10px;
  border-radius: 99px;
  background: var(--bg);
  border: 1px solid var(--line-2);
  box-shadow: var(--shadow);
}
input {
  flex: 1;
  min-width: 0;
  border: 0;
  background: transparent;
  outline: none;
  font-size: 16px;
  padding: 8px 0;
}
input::-webkit-search-cancel-button { display: none; }
input::placeholder { color: var(--ink-3); }
.x { border: 0; background: transparent; display: grid; padding: 6px; color: var(--ink-2); }
.lang {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  border: 0;
  background: var(--brand);
  color: var(--brand-ink);
  font-size: 13px;
  font-weight: 700;
}
</style>
