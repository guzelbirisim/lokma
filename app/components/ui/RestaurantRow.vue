<script setup lang="ts">
import { distanceKm, photoUrl, type Restaurant } from '~/composables/useAtlas'

const props = defineProps<{ r: Restaurant, active?: boolean }>()
const atlas = useAtlas()
const loc = useLocale()
const dist = computed(() => loc.km(distanceKm(atlas.userPos.value, props.r)))
</script>

<template>
  <button
    class="row"
    :class="[`d${r.d}`, { active }]"
    @click="atlas.select(r.id)"
    @mouseenter="atlas.hoverId.value = r.id"
    @mouseleave="atlas.hoverId.value = null"
  >
    <span class="pic">
      <img v-if="r.im" :src="photoUrl(r, 140, 140)" alt="" loading="lazy" decoding="async">
      <DistinctionMark v-else :d="r.d" :size="16" />
      <span v-if="atlas.visited.value.has(r.id)" class="tag visited"><Icon name="ph:check-bold" /></span>
      <span v-else-if="atlas.saved.value.has(r.id)" class="tag saved"><Icon name="ph:bookmark-simple-fill" /></span>
    </span>
    <span class="body">
      <span class="name">{{ r.n }}</span>
      <span class="meta">{{ r.c }}, {{ loc.country(r.k) }}<b v-if="atlas.userPos.value" class="mono"> · {{ dist }}</b></span>
      <span class="meta dim">
        <span v-if="r.nw" class="new">{{ loc.t('newlyAdded') }}</span>{{ r.cu.map(loc.cuisine).join(' · ') }}
      </span>
    </span>
    <DistinctionMark :d="r.d" :size="11" class="mark" />
  </button>
</template>

<style scoped>
.row {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 13px;
  padding: 9px 10px;
  border: 0;
  border-radius: 14px;
  background: transparent;
  text-align: left;
  transition: background 0.18s;
  animation: rise 0.4s cubic-bezier(0.2, 0.8, 0.2, 1) both;
}
.row:hover { background: var(--bg-2); }
.row:hover img { transform: scale(1.08); }
.row.active { background: var(--bg-3); }
.pic {
  position: relative;
  width: 60px;
  height: 60px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  border-radius: 14px;
  overflow: hidden;
  background: var(--bg-3);
}
.pic img { width: 100%; height: 100%; object-fit: cover; transition: transform 0.5s ease; }
.tag {
  position: absolute;
  right: 3px;
  bottom: 3px;
  width: 19px;
  height: 19px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  font-size: 11px;
  color: var(--on-accent);
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.3);
}
.tag.saved { background: var(--gold); }
.tag.visited { background: var(--pist); color: #fff; }
.body { flex: 1; min-width: 0; display: grid; gap: 2px; }
.name {
  font-family: var(--serif);
  font-size: 16.5px;
  font-weight: 700;
  letter-spacing: -0.01em;
  line-height: 1.2;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.meta { font-size: 12.5px; color: var(--ink-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.meta b { font-weight: 600; color: var(--ink); }
.meta.dim { color: var(--ink-3); }
.new {
  display: inline-block;
  margin-right: 6px;
  padding: 0 6px;
  border-radius: 4px;
  background: var(--pist);
  color: #fff;
  font-size: 10px;
  font-weight: 700;
  line-height: 16px;
  vertical-align: 1px;
}
.mark { align-self: flex-start; margin-top: 4px; }
</style>
