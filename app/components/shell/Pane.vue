<script setup lang="ts">
import type { Snap } from '~/composables/useNav'

const nav = useNav()
const loc = useLocale()
const { t } = loc
const isMobile = useMediaQuery('(max-width: 760px)')

// Views deeper in the stack slide in from the right; going back slides the other way.
const DEPTH: Record<string, number> = { explore: 0, lists: 0, me: 0, list: 1, restaurant: 2, place: 2, editor: 3 }
const direction = ref<'fwd' | 'back'>('fwd')
watch(nav.view, (to, from) => { direction.value = (DEPTH[to] ?? 0) >= (DEPTH[from] ?? 0) ? 'fwd' : 'back' })

// Opening something on a phone raises the sheet so it can be read.
watch(nav.view, (to) => {
  if (!isMobile.value) return
  if (['restaurant', 'place', 'list'].includes(to) && nav.snap.value === 'peek') nav.snap.value = 'half'
  if (to === 'editor') nav.snap.value = 'half'
})

// ── The phone sheet ──
const sheet = ref<HTMLElement>()
const drag = ref<number | null>(null)
let startY = 0
let startOffset = 0
const HEIGHTS: Record<Snap, number> = { peek: 0.3, half: 0.55, full: 0.92 }
const offsetFor = (s: Snap) => (sheet.value?.offsetHeight ?? 0) * (1 - HEIGHTS[s] / HEIGHTS.full)
const sheetStyle = computed(() => (drag.value === null ? {} : { transform: `translateY(${drag.value}px)`, transition: 'none' }))
function down(e: PointerEvent) {
  if (!isMobile.value) return
  startY = e.clientY
  startOffset = offsetFor(nav.snap.value)
  drag.value = startOffset
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
}
function move(e: PointerEvent) {
  if (drag.value !== null) drag.value = Math.max(0, startOffset + e.clientY - startY)
}
function up(e: PointerEvent) {
  if (drag.value === null) return
  const moved = e.clientY - startY
  if (Math.abs(moved) < 6) {
    nav.snap.value = nav.snap.value === 'peek' ? 'half' : nav.snap.value === 'half' ? 'full' : 'half'
  } else {
    const at = drag.value
    nav.snap.value = (['full', 'half', 'peek'] as Snap[]).reduce((best, s) => (Math.abs(offsetFor(s) - at) < Math.abs(offsetFor(best) - at) ? s : best), 'peek')
  }
  drag.value = null
}
</script>

<template>
  <aside ref="sheet" class="pane" :class="[isMobile ? `sheet snap-${nav.snap.value}` : 'column']" :style="sheetStyle">
    <div
      v-if="isMobile"
      class="grip"
      role="button"
      :aria-label="nav.snap.value === 'full' ? t('collapse') : t('expand')"
      @pointerdown="down"
      @pointermove="move"
      @pointerup="up"
      @pointercancel="up"
    >
      <span />
    </div>
    <div class="views">
      <Transition :name="`slide-${direction}`">
        <PanesExplorePane v-if="nav.view.value === 'explore'" key="explore" class="view" />
        <PanesListsPane v-else-if="nav.view.value === 'lists'" key="lists" class="view" />
        <PanesMePane v-else-if="nav.view.value === 'me'" key="me" class="view" />
        <PanesListDetail v-else-if="nav.view.value === 'list'" key="list" class="view" />
        <PanesRestaurantDetail v-else-if="nav.view.value === 'restaurant'" key="restaurant" class="view" />
        <PanesPlaceDetail v-else-if="nav.view.value === 'place'" key="place" class="view" />
        <PanesPlaceEditor v-else-if="nav.view.value === 'editor'" key="editor" class="view" />
      </Transition>
    </div>
  </aside>
</template>

<style scoped>
.pane {
  position: fixed;
  z-index: 20;
  display: flex;
  flex-direction: column;
  background: var(--bg);
  /* clip, not hidden: a hidden box can still be scrolled sideways by code, which shifted the whole pane. */
  overflow: clip;
}
.column {
  top: 0;
  bottom: 0;
  left: 76px;
  width: 404px;
  border-right: 1px solid var(--line);
  box-shadow: 12px 0 40px -20px rgba(74, 30, 18, 0.35);
}
.views {
  position: relative;
  flex: 1;
  min-height: 0;
}
.view {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  background: var(--bg);
  overflow: clip;
}

/* Slides between views */
.slide-fwd-enter-active, .slide-fwd-leave-active, .slide-back-enter-active, .slide-back-leave-active {
  transition: transform 0.42s cubic-bezier(0.2, 0.9, 0.2, 1), opacity 0.3s ease;
}
.slide-fwd-enter-from { transform: translateX(40px); opacity: 0; }
.slide-fwd-leave-to { transform: translateX(-24px); opacity: 0; }
.slide-back-enter-from { transform: translateX(-40px); opacity: 0; }
.slide-back-leave-to { transform: translateX(24px); opacity: 0; }

/* Phone sheet */
.sheet {
  left: 0;
  right: 0;
  bottom: calc(64px + env(safe-area-inset-bottom));
  height: calc(92dvh - 64px - env(safe-area-inset-bottom));
  border-radius: 24px 24px 0 0;
  box-shadow: 0 -10px 40px -12px rgba(74, 30, 18, 0.35);
  transition: transform 0.45s cubic-bezier(0.2, 0.9, 0.2, 1);
}
.sheet.snap-full { transform: translateY(0); }
.sheet.snap-half { transform: translateY(calc((1 - 0.55 / 0.92) * 100%)); }
.sheet.snap-peek { transform: translateY(calc((1 - 0.3 / 0.92) * 100%)); }
.grip {
  display: grid;
  place-items: center;
  height: 22px;
  flex-shrink: 0;
  touch-action: none;
  cursor: grab;
}
.grip span {
  width: 40px;
  height: 5px;
  border-radius: 99px;
  background: var(--line-2);
}
</style>
