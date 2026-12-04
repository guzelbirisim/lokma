<script setup lang="ts">
import type { Distinction } from '~/composables/useAtlas'

const props = withDefaults(defineProps<{ d: Distinction, size?: number }>(), { size: 14 })
const loc = useLocale()
const stars = computed(() => (['1', '2', '3'].includes(props.d) ? Number(props.d) : 0))
</script>

<template>
  <span class="mark" :style="{ color: `var(--d${d})`, fontSize: `${size}px` }" :title="loc.distinction(d)" :aria-label="loc.distinction(d)" role="img">
    <template v-if="stars">
      <Icon v-for="i in stars" :key="i" name="ph:star-fill" />
    </template>
    <Icon v-else-if="d === 'bib'" name="ph:fork-knife-fill" />
    <Icon v-else name="ph:seal-check-fill" />
  </span>
</template>

<style scoped>
.mark {
  display: inline-flex;
  align-items: center;
  gap: 1px;
  line-height: 1;
  flex-shrink: 0;
}
</style>
