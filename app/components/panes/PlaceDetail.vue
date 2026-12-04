<script setup lang="ts">
import { distanceKm, photoUrl, type Restaurant } from '~/composables/useAtlas'
import { placeAppleUrl, placeDirectionsUrl, placeIcon, placeMapsUrl } from '~/composables/usePlaces'

const atlas = useAtlas()
const loc = useLocale()
const { t } = loc
const pl = usePlaces()
const nav = useNav()
const toast = useToast()
const p = computed(() => pl.selectedPlace.value)
const list = computed(() => pl.activeList.value)
const guide = computed(() => (p.value ? pl.guideMatch.value.get(p.value.id) ?? null : null))
const city = computed(() => (p.value ? pl.placeCity.value.get(p.value.id) ?? '' : ''))
const confirming = ref(false)
watch(() => p.value?.id, () => { confirming.value = false })
const distance = computed(() => (p.value ? loc.km(distanceKm(atlas.userPos.value, { la: p.value.lat, lo: p.value.lng } as Restaurant)) : ''))

async function openList() {
  if (!list.value) return
  nav.section.value = 'lists'
  pl.selectPlace(null, false)
  pl.listOpen.value = true
}
async function remove() {
  if (!p.value) return
  try { await pl.remove(p.value.id) }
  catch { toast.say(t('deleteFailed')) }
}
</script>

<template>
  <div v-if="p" class="place">
    <div class="scroll scroll-thin">
      <header class="head">
        <div class="top">
          <button class="back" @click="nav.back()"><Icon name="ph:arrow-left-bold" /> {{ t('back') }}</button>
          <button v-if="list" class="from" @click="openList"><Icon name="ph:list-heart-fill" /> {{ list.title }}</button>
        </div>
        <div class="ident">
          <span class="tile"><Icon :name="placeIcon(p.cat)" /></span>
          <div>
            <p class="cat">
              {{ t(`cat_${p.cat}` as 'cat_food') }}<template v-if="city"> · {{ city }}</template>
              <span v-if="p.src === 'google'" class="g"><Icon name="simple-icons:googlemaps" /> Google</span>
            </p>
            <h1>{{ p.name }}</h1>
            <p v-if="p.rating || distance" class="sub">
              <span v-if="p.rating" class="stars"><Icon v-for="n in 5" :key="n" :name="n <= p.rating ? 'ph:star-fill' : 'ph:star'" /></span>
              <b v-if="distance" class="mono">{{ t('away', { d: distance }) }}</b>
            </p>
          </div>
        </div>
      </header>

      <div class="body">
        <button v-if="guide" class="guide" @click="atlas.select(guide.id)">
          <span class="gpic">
            <img v-if="guide.im" :src="photoUrl(guide, 160, 160)" alt="">
            <DistinctionMark v-else :d="guide.d" :size="16" />
          </span>
          <span class="gtext">
            <span class="gk">{{ t('inGuideTooLong') }}</span>
            <span class="gd"><DistinctionMark :d="guide.d" :size="11" /> {{ loc.distinction(guide.d) }}</span>
          </span>
          <Icon name="ph:arrow-right-bold" class="go" />
        </button>
        <p v-if="p.note" class="note slip">{{ p.note }}</p>
        <p v-if="p.address" class="addr"><Icon name="ph:map-pin-duotone" /> {{ p.address }}</p>

        <div class="actions">
          <div class="maps">
            <a class="primary" :href="placeMapsUrl(p)" target="_blank" rel="noopener">
              <Icon name="simple-icons:googlemaps" /><span class="label">{{ t('openGoogle') }}</span><Icon name="ph:arrow-up-right-bold" />
            </a>
            <a class="apple" :href="placeAppleUrl(p)" target="_blank" rel="noopener" :aria-label="t('openApple')"><Icon name="simple-icons:apple" /></a>
          </div>
          <div class="grid">
            <a :href="placeDirectionsUrl(p)" target="_blank" rel="noopener"><Icon name="ph:navigation-arrow-bold" /> {{ t('directions') }}</a>
            <button v-if="pl.canEdit.value" @click="pl.startEdit(p)"><Icon name="ph:pencil-simple-bold" /> {{ t('edit') }}</button>
          </div>
          <template v-if="pl.canEdit.value">
            <button v-if="!confirming" class="del" @click="confirming = true"><Icon name="ph:trash-bold" /> {{ t('delete') }}</button>
            <div v-else class="confirm">
              <span>{{ t('deleteConfirm') }}</span>
              <button @click="confirming = false">{{ t('keep') }}</button>
              <button class="danger" @click="remove">{{ t('delete') }}</button>
            </div>
          </template>
        </div>
        <p v-if="p.src === 'google'" class="fine">{{ t('fromGoogleNote') }}</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.place { display: flex; flex-direction: column; }
.scroll { flex: 1; min-height: 0; overflow: hidden auto; }
.head {
  padding: 16px 20px 20px;
  background: color-mix(in srgb, var(--pist) 12%, var(--bg));
  border-bottom: 1px solid color-mix(in srgb, var(--pist) 25%, transparent);
}
.top { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 14px; }
.back, .from {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 9px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: var(--ink-2);
  font-size: 13px;
  font-weight: 600;
  max-width: 60%;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.back { margin-left: -8px; }
.from { background: var(--bg); color: var(--pist); border: 1px solid color-mix(in srgb, var(--pist) 30%, transparent); }
.ident { display: flex; gap: 14px; align-items: center; }
.tile {
  width: 64px;
  height: 64px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  border-radius: 20px;
  font-size: 31px;
  color: #fffdf4;
  background: var(--pist);
  box-shadow: inset 0 -4px 0 rgba(0, 0, 0, 0.18), 0 10px 22px -8px color-mix(in srgb, var(--pist) 70%, transparent);
  rotate: -4deg;
}
.cat { margin: 0; display: flex; align-items: center; gap: 8px; font-size: 11.5px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: var(--pist); }
.g { display: inline-flex; align-items: center; gap: 4px; color: var(--ink-3); letter-spacing: 0; text-transform: none; }
.g :first-child { color: #ea4335; }
h1 { margin: 4px 0 0; font-family: var(--serif); font-size: 28px; font-weight: 700; line-height: 1.08; letter-spacing: -0.02em; }
.sub { display: flex; align-items: center; gap: 10px; margin: 6px 0 0; font-size: 13px; }
.stars { color: var(--gold-d); display: inline-flex; }
.body { padding: 18px 20px 26px; }
.guide {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 0 0 16px;
  padding: 10px 14px 10px 10px;
  border-radius: 16px;
  border: 1.5px solid color-mix(in srgb, var(--d1) 35%, transparent);
  background: color-mix(in srgb, var(--d1) 7%, var(--bg));
  text-align: left;
  transition: transform 0.2s, box-shadow 0.2s;
}
.guide:hover { transform: translateY(-1px); box-shadow: var(--shadow-sm); }
.gpic { width: 52px; height: 52px; flex-shrink: 0; display: grid; place-items: center; border-radius: 12px; overflow: hidden; background: var(--bg-3); }
.gpic img { width: 100%; height: 100%; object-fit: cover; }
.gtext { flex: 1; display: grid; gap: 3px; }
.gk { font-family: var(--serif); font-weight: 700; font-size: 15px; }
.gd { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 700; letter-spacing: 0.05em; text-transform: uppercase; color: var(--ink-2); }
.guide .go { color: var(--d1); }
.note { display: block; margin: 0 0 14px; padding: 12px 22px; font-size: 16px; line-height: 1.45; rotate: -1deg; white-space: pre-wrap; }
.addr { display: flex; gap: 8px; margin: 0; font-size: 14px; color: var(--ink-2); line-height: 1.45; }
.addr :first-child { flex-shrink: 0; margin-top: 2px; color: var(--pist); font-size: 18px; }
.actions { display: grid; gap: 8px; margin-top: 20px; }
.maps { display: flex; gap: 8px; }
.primary {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 15px 16px;
  border-radius: 14px;
  background: var(--brand);
  color: var(--brand-ink);
  font-weight: 700;
  text-decoration: none;
}
.primary .label { flex: 1; }
.apple { width: 54px; display: grid; place-items: center; border-radius: 14px; border: 1.5px solid var(--line-2); color: var(--ink); font-size: 19px; }
.grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.grid a, .grid button, .del {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 11px;
  border-radius: 12px;
  border: 0;
  background: var(--bg-2);
  color: var(--ink);
  font-size: 13.5px;
  font-weight: 600;
  text-decoration: none;
}
.grid :only-child { grid-column: span 2; }
.del { color: var(--fortune); background: transparent; border: 1px dashed color-mix(in srgb, var(--fortune) 40%, transparent); }
.confirm { display: flex; align-items: center; gap: 6px; padding: 8px 8px 8px 12px; border-radius: 12px; background: color-mix(in srgb, var(--fortune) 10%, transparent); font-size: 13px; font-weight: 600; }
.confirm span { flex: 1; }
.confirm button { padding: 8px 11px; border-radius: 9px; border: 1px solid var(--line-2); background: var(--bg); font-weight: 700; font-size: 12.5px; }
.confirm .danger { border: 0; background: var(--fortune); color: #fff; }
.fine { margin: 16px 0 0; font-size: 11.5px; color: var(--ink-3); line-height: 1.45; }
</style>
