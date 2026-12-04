<script setup lang="ts">
import type { Basemap } from '~/composables/useAtlas'

const emit = defineEmits<{ locate: [] }>()
const atlas = useAtlas()
const loc = useLocale()
const { t } = loc
const pl = usePlaces()
const nav = useNav()
const isMobile = useMediaQuery('(max-width: 760px)')
const map = inject<Ref<{ zoomBy: (d: number) => void } | undefined>>('map')
const styleOpen = ref(false)
const box = ref<HTMLElement>()
onClickOutside(box, () => { styleOpen.value = false })
const STYLES: { key: Basemap, icon: string }[] = [
  { key: 'day', icon: 'ph:sun-duotone' },
  { key: 'night', icon: 'ph:moon-stars-duotone' },
  { key: 'satellite', icon: 'ph:globe-hemisphere-east-duotone' },
]
</script>

<template>
  <div ref="box" class="controls">
    <div class="group">
      <button :aria-label="t('zoomIn')" @click="map?.zoomBy(1)"><Icon name="ph:plus-bold" /></button>
      <button :aria-label="t('zoomOut')" @click="map?.zoomBy(-1)"><Icon name="ph:minus-bold" /></button>
    </div>
    <button class="solo" :aria-label="t('nearMe')" :title="t('nearMe')" @click="emit('locate')"><Icon name="ph:navigation-arrow-bold" /></button>
    <div v-if="isMobile" class="style-wrap">
      <button class="solo" :aria-label="t('mapStyle')" @click="styleOpen = !styleOpen"><Icon name="ph:stack-bold" /></button>
      <Transition name="pop">
        <div v-if="styleOpen" class="styles">
          <button v-for="s in STYLES" :key="s.key" :class="{ on: atlas.basemap.value === s.key }" @click="atlas.basemap.value = s.key; styleOpen = false">
            <Icon :name="s.icon" /> {{ t(s.key) }}
          </button>
        </div>
      </Transition>
    </div>
    <button
      v-if="pl.canEdit.value && pl.activeList.value && !pl.draft.value"
      class="solo add"
      :aria-label="t('addPlace')"
      :title="t('addPlaceTo', { list: pl.activeList.value.title })"
      @click="pl.startNew(); nav.snap.value = 'half'"
    >
      <Icon name="ph:map-pin-plus-fill" />
    </button>
  </div>
</template>

<style scoped>
.controls {
  position: fixed;
  z-index: 18;
  right: 16px;
  bottom: 34px;
  display: grid;
  gap: 8px;
  justify-items: end;
}
.group, .solo {
  border-radius: 14px;
  border: 1px solid var(--line-2);
  background: var(--glass);
  backdrop-filter: blur(12px);
  box-shadow: var(--shadow-sm);
}
.group { display: grid; overflow: hidden; }
.group button + button { border-top: 1px solid var(--line); }
.group button, .solo {
  width: 44px;
  height: 44px;
  display: grid;
  place-items: center;
  border: 0;
  background: transparent;
  font-size: 18px;
  color: var(--ink);
}
.solo { border: 1px solid var(--line-2); background: var(--glass); }
.group button:hover, .solo:hover { background: var(--bg-2); }
.solo.add { background: var(--pist); border-color: var(--pist); color: #fffdf4; }
.style-wrap { position: relative; }
.styles {
  position: absolute;
  right: 52px;
  top: 0;
  display: grid;
  gap: 2px;
  padding: 5px;
  border-radius: 14px;
  background: var(--bg);
  border: 1px solid var(--line-2);
  box-shadow: var(--shadow);
}
.styles button {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  font-size: 13.5px;
  font-weight: 600;
  white-space: nowrap;
}
.styles button.on { background: var(--bg-3); }
.pop-enter-active, .pop-leave-active { transition: opacity 0.18s, transform 0.22s; }
.pop-enter-from, .pop-leave-to { opacity: 0; transform: translateX(6px); }
@media (max-width: 760px) {
  .controls { top: calc(124px + env(safe-area-inset-top)); bottom: auto; right: 12px; }
  .group button, .solo { width: 42px; height: 42px; }
}
</style>
