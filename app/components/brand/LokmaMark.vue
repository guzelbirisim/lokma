<script setup lang="ts">
// The Lokma mark: a lokma (the syrupy fried dough ball) shaped as a map pin, drawn in the
// "güzel bir isim" illustration style: flat fills, a heavy brown outline, a highlight stroke, crumbs on top.
// With `wordmark`, the name follows in Georgia like the family's other names.
withDefaults(defineProps<{ size?: number, wordmark?: boolean, tone?: 'ink' | 'cream' }>(), { size: 40, wordmark: false, tone: 'ink' })
const uid = `lk${Math.random().toString(36).slice(2, 8)}`
</script>

<template>
  <span class="lokma" :class="tone">
    <svg :width="size" :height="size" viewBox="0 0 64 64" role="img" aria-label="Lokma" class="mark">
      <defs>
        <clipPath :id="`${uid}-body`">
          <path d="M32 59C27 51 11.5 40.5 11.5 26a20.5 20.5 0 0 1 41 0C52.5 40.5 37 51 32 59Z" />
        </clipPath>
      </defs>
      <ellipse cx="32" cy="60.5" rx="9" ry="2" fill="#000" opacity=".16" />
      <g :clip-path="`url(#${uid}-body)`">
        <!-- dough: shaded base with the lit side over it -->
        <rect x="0" y="0" width="64" height="64" fill="#c07f22" />
        <circle cx="27.5" cy="22" r="21.5" fill="#e6a63c" />
        <!-- syrup glaze with two drips -->
        <path d="M10 22c4-13 40-13 44 0-2 2.4-4.2 1.6-6 2.4-.8 6.4-5.4 6.4-5.6 0-5 1.4-10.4.4-14.6 1.2-.6 8.6-6.2 8.6-6.6.4C17 26.2 12.4 25 10 22Z" fill="#b8651a" opacity=".92" />
        <ellipse cx="23" cy="14.5" rx="4.6" ry="1.7" fill="#fff" opacity=".7" transform="rotate(-18 23 14.5)" />
      </g>
      <!-- highlight on the lit side -->
      <path d="M17.5 30a14 14 0 0 1 .6-8" fill="none" stroke="#f7d58e" stroke-width="3" stroke-linecap="round" />
      <!-- pistachio crumbs -->
      <circle cx="31" cy="13.5" r="1.9" fill="#7fa857" stroke="#6b3d12" stroke-width=".9" />
      <circle cx="38" cy="15.8" r="1.5" fill="#7fa857" stroke="#6b3d12" stroke-width=".9" />
      <circle cx="34.5" cy="19" r="1.2" fill="#9cc46e" stroke="#6b3d12" stroke-width=".8" />
      <!-- the outline goes on top, like the family's drawings -->
      <path d="M32 59C27 51 11.5 40.5 11.5 26a20.5 20.5 0 0 1 41 0C52.5 40.5 37 51 32 59Z" fill="none" stroke="#6b3d12" stroke-width="3.6" stroke-linejoin="round" />
    </svg>
    <span v-if="wordmark" class="word" :style="{ fontSize: `${Math.round(size * 0.72)}px` }">lokma</span>
  </span>
</template>

<style scoped>
.lokma {
  display: inline-flex;
  align-items: center;
  gap: 0.18em;
  line-height: 1;
}
.mark { flex-shrink: 0; overflow: visible; }
.word {
  font-family: var(--serif);
  font-weight: 700;
  letter-spacing: -0.035em;
  color: var(--ink);
}
.cream .word { color: var(--brand-ink); }
</style>
