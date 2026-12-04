<script setup lang="ts">
// Whatever the pane shows, sliding between views: deeper views come in from the right, going back slides back.
const nav = useNav()
const DEPTH: Record<string, number> = { explore: 0, lists: 0, me: 0, list: 1, restaurant: 2, place: 2, editor: 3 }
const direction = ref<'fwd' | 'back'>('fwd')
watch(nav.view, (to, from) => { direction.value = (DEPTH[to] ?? 0) >= (DEPTH[from] ?? 0) ? 'fwd' : 'back' })
</script>

<template>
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
</template>

<style scoped>
.views { position: relative; flex: 1; min-height: 0; overflow: clip; }
.view {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  background: var(--bg);
  overflow: clip;
}
.slide-fwd-enter-active, .slide-fwd-leave-active, .slide-back-enter-active, .slide-back-leave-active {
  transition: transform 0.42s cubic-bezier(0.2, 0.9, 0.2, 1), opacity 0.3s ease;
}
.slide-fwd-enter-from { transform: translateX(40px); opacity: 0; }
.slide-fwd-leave-to { transform: translateX(-24px); opacity: 0; }
.slide-back-enter-from { transform: translateX(-40px); opacity: 0; }
.slide-back-leave-to { transform: translateX(24px); opacity: 0; }
</style>
