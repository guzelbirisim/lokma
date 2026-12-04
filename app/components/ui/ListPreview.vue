<script setup lang="ts">
// A list's places plotted as dots: a tiny map shape that tells lists apart at a glance.
const props = withDefaults(defineProps<{ points: { lat: number, lng: number }[], w?: number, h?: number, tone?: 'pist' | 'gold' }>(), { w: 76, h: 58, tone: 'pist' })
const dots = computed(() => {
  const pts = props.points
  if (!pts.length) return []
  const lats = pts.map(p => p.lat)
  const lngs = pts.map(p => p.lng)
  const [minLa, maxLa, minLo, maxLo] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)]
  const spanX = Math.max(maxLo - minLo, 0.02)
  const spanY = Math.max(maxLa - minLa, 0.02)
  const scale = Math.min((props.w - 14) / spanX, (props.h - 14) / spanY)
  const ox = (props.w - spanX * scale) / 2
  const oy = (props.h - spanY * scale) / 2
  return pts.map(p => ({ x: ox + (p.lng - minLo) * scale, y: props.h - (oy + (p.lat - minLa) * scale) }))
})
</script>

<template>
  <svg class="preview" :class="tone" :viewBox="`0 0 ${w} ${h}`" :width="w" :height="h" aria-hidden="true">
    <rect :width="w" :height="h" rx="12" class="bg" />
    <circle v-for="(d, i) in dots" :key="i" :cx="d.x" :cy="d.y" r="2.6" class="dot" />
  </svg>
</template>

<style scoped>
.preview { flex-shrink: 0; }
.bg { fill: color-mix(in srgb, var(--pist) 12%, var(--bg)); stroke: color-mix(in srgb, var(--pist) 30%, transparent); }
.dot { fill: var(--pist); stroke: var(--bg); stroke-width: 1; }
.gold .bg { fill: rgba(246, 234, 211, 0.1); stroke: rgba(246, 234, 211, 0.2); }
.gold .dot { fill: var(--gold); stroke: var(--brand); }
</style>
