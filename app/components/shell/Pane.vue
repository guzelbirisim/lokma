<script setup lang="ts">
// The pane: a column beside the map on desktop; on phones a drawer (vaul) that snaps between
// a peek, half the screen and nearly full, can be dragged from anywhere, and never closes.
import { DrawerContent, DrawerHandle, DrawerPortal, DrawerRoot } from 'vaul-vue'
import type { Snap } from '~/composables/useNav'

const nav = useNav()
const isMobile = useMediaQuery('(max-width: 760px)')

type SnapValue = string | number
const SNAPS: Record<Snap, SnapValue> = { peek: '262px', half: 0.56, full: 0.94 }
const snapPoints = Object.values(SNAPS)
const active = computed<SnapValue | null>({
  get: () => SNAPS[nav.snap.value],
  set: (v) => {
    const key = (Object.keys(SNAPS) as Snap[]).find(k => SNAPS[k] === v)
    if (key) nav.snap.value = key
  },
})

// Opening something raises the sheet so it can be read.
watch(nav.view, (to) => {
  if (!isMobile.value) return
  if (['restaurant', 'place', 'list'].includes(to) && nav.snap.value === 'peek') nav.snap.value = 'half'
  if (to === 'editor' && nav.snap.value === 'peek') nav.snap.value = 'half'
})
</script>

<template>
  <aside v-if="!isMobile" class="pane column">
    <ShellPaneViews />
  </aside>
  <DrawerRoot
    v-else
    :open="true"
    :modal="false"
    :dismissible="false"
    :snap-points="snapPoints"
    :active-snap-point="active"
    :should-scale-background="false"
    :no-body-styles="true"
    @update:active-snap-point="active = $event"
  >
    <DrawerPortal>
      <DrawerContent class="pane sheet" :aria-describedby="undefined">
        <DrawerHandle class="grip" />
        <ShellPaneViews />
      </DrawerContent>
    </DrawerPortal>
  </DrawerRoot>
</template>

<style scoped>
.pane {
  z-index: 20;
  display: flex;
  flex-direction: column;
  background: var(--bg);
  /* clip, not hidden: a hidden box can still be scrolled sideways by code, which shifted the whole pane. */
  overflow: clip;
}
.column {
  position: fixed;
  top: 0;
  bottom: 0;
  left: 76px;
  width: 404px;
  border-right: 1px solid var(--line);
  box-shadow: 12px 0 40px -20px rgba(74, 30, 18, 0.35);
}
</style>

<style>
/* The phone drawer lives in a portal, so these styles are global. */
.pane.sheet {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  height: 96dvh;
  border-radius: 24px 24px 0 0;
  box-shadow: 0 -10px 40px -12px rgba(74, 30, 18, 0.35);
  /* Room for the bottom navigation, which sits over the drawer. */
  padding-bottom: calc(64px + env(safe-area-inset-bottom));
  outline: none;
}
.pane.sheet .grip {
  flex-shrink: 0;
  width: 44px !important;
  height: 5px !important;
  margin: 9px auto 7px !important;
  border-radius: 99px;
  background: var(--line-2) !important;
  opacity: 1 !important;
}
</style>
