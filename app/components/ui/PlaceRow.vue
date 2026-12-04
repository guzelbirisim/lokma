<script setup lang="ts">
import { distanceKm, type Restaurant } from '~/composables/useAtlas'
import { placeIcon, type MyPlace } from '~/composables/usePlaces'

const props = defineProps<{ p: MyPlace, active?: boolean }>()
const atlas = useAtlas()
const loc = useLocale()
const pl = usePlaces()
const city = computed(() => pl.placeCity.value.get(props.p.id) ?? '')
const guide = computed(() => pl.guideMatch.value.get(props.p.id) ?? null)
const dist = computed(() => loc.km(distanceKm(atlas.userPos.value, { la: props.p.lat, lo: props.p.lng } as Restaurant)))
</script>

<template>
  <button class="row" :class="{ active }" @click="pl.selectPlace(p.id)">
    <span class="tile"><Icon :name="placeIcon(p.cat)" /></span>
    <span class="body">
      <span class="name">{{ p.name }}</span>
      <span class="meta">
        {{ loc.t(`cat_${p.cat}` as 'cat_food') }}<template v-if="city"> · {{ city }}</template><span v-if="p.rating" class="stars"> · <Icon v-for="n in p.rating" :key="n" name="ph:star-fill" /></span><b v-if="atlas.userPos.value" class="mono"> · {{ dist }}</b>
      </span>
      <span v-if="p.note || p.address" class="meta dim">{{ p.note || p.address }}</span>
    </span>
    <span v-if="guide" class="guide" :title="loc.t('inGuideTooHint')"><DistinctionMark :d="guide.d" :size="10" /></span>
    <Icon v-else-if="p.src === 'google'" name="simple-icons:googlemaps" class="g" />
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
.row.active { background: color-mix(in srgb, var(--pist) 12%, transparent); }
.tile {
  width: 50px;
  height: 50px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  border-radius: 15px;
  font-size: 23px;
  color: #fffdf4;
  background: var(--pist);
  box-shadow: inset 0 -3px 0 rgba(0, 0, 0, 0.18), 0 0 0 2px color-mix(in srgb, var(--pist) 30%, transparent);
}
.body { flex: 1; min-width: 0; display: grid; gap: 2px; }
.name {
  font-family: var(--serif);
  font-size: 16px;
  font-weight: 700;
  line-height: 1.2;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.meta { font-size: 12.5px; color: var(--ink-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.meta b { font-weight: 600; color: var(--ink); }
.meta.dim { color: var(--ink-3); }
.stars { color: var(--gold-d); font-size: 11px; }
.g { color: #ea4335; font-size: 13px; flex-shrink: 0; opacity: 0.7; }
.guide {
  flex-shrink: 0;
  display: inline-flex;
  padding: 4px 7px;
  border-radius: 99px;
  background: var(--bg);
  border: 1px solid var(--line-2);
}
</style>
