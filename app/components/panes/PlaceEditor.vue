<script setup lang="ts">
import { PLACE_CATEGORIES, type GeoResult } from '~/composables/usePlaces'

const atlas = useAtlas()
const loc = useLocale()
const { t } = loc
const pl = usePlaces()
const toast = useToast()
const d = computed(() => pl.draft.value)

// Search for a place or address to fill in the form.
const q = ref('')
const results = ref<GeoResult[]>([])
const searching = ref(false)
const searched = ref(false)
const run = useDebounceFn(async () => {
  const text = q.value.trim()
  if (text.length < 3) { results.value = []; searched.value = false; return }
  searching.value = true
  const b = atlas.viewBounds.value
  try { results.value = await pl.geocode(text, b ? [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2] : null) }
  catch { results.value = [] }
  searching.value = false
  searched.value = true
}, 350)
watch(q, run)

function use(r: GeoResult) {
  if (!d.value) return
  d.value.lat = r.lat
  d.value.lng = r.lng
  if (!d.value.name.trim()) d.value.name = r.name
  if (!d.value.address.trim()) d.value.address = r.detail
  results.value = []
  q.value = ''
  atlas.flyToPoint([r.lng, r.lat])
}

const locating = ref(false)
function here() {
  if (!navigator.geolocation || !d.value) return
  locating.value = true
  navigator.geolocation.getCurrentPosition((pos) => {
    locating.value = false
    if (!d.value) return
    d.value.lat = pos.coords.latitude
    d.value.lng = pos.coords.longitude
    atlas.flyToPoint([pos.coords.longitude, pos.coords.latitude])
  }, () => { locating.value = false; toast.say(t('noLocation')) }, { timeout: 10000 })
}

const canSave = computed(() => !!d.value && d.value.lat !== null && !!d.value.name.trim() && !pl.saving.value)
async function save() {
  if (!canSave.value) return
  try { await pl.save() }
  catch { toast.say(t('saveFailed')) }
}
</script>

<template>
  <div v-if="d" class="editor">
    <UiPaneHeader :back="t('cancel')" :kicker="pl.activeList.value?.title" :title="d.id ? t('editPlace') : t('newPlace')" @back="pl.cancel()" />
    <div class="scroll scroll-thin">
      <section class="step">
        <span class="num mono">1</span>
        <div class="step-body">
          <h2>{{ t('wherePlace') }}</h2>
          <label class="search">
            <Icon name="ph:magnifying-glass-bold" />
            <input v-model="q" type="search" :placeholder="t('findPlace')" autocomplete="off">
            <Icon v-if="searching" name="ph:circle-notch-bold" class="spin" />
          </label>
          <ul v-if="results.length" class="results">
            <li v-for="(r, i) in results" :key="i">
              <button @click="use(r)"><Icon name="ph:map-pin-duotone" /><span><b>{{ r.name }}</b><small>{{ r.detail }}</small></span></button>
            </li>
          </ul>
          <p v-else-if="searched && !searching" class="hint">{{ t('noResults') }}</p>
          <div class="pin">
            <p :class="{ ok: d.lat !== null }">
              <Icon :name="d.lat !== null ? 'ph:check-circle-fill' : 'ph:cursor-click-duotone'" />
              {{ d.lat !== null ? t('pinSet') : t('pickHint') }}
            </p>
            <button :disabled="locating" @click="here"><Icon :name="locating ? 'ph:circle-notch-bold' : 'ph:navigation-arrow-bold'" :class="{ spin: locating }" /> {{ t('useMyLocation') }}</button>
          </div>
        </div>
      </section>

      <section class="step">
        <span class="num mono">2</span>
        <div class="step-body">
          <h2>{{ t('aboutPlace') }}</h2>
          <label class="field">
            <span>{{ t('name') }}</span>
            <input v-model="d.name" :placeholder="t('namePlaceholder')" maxlength="80" @keydown.enter="save">
          </label>
          <div class="field">
            <span>{{ t('category') }}</span>
            <div class="cats">
              <button v-for="c in PLACE_CATEGORIES" :key="c.key" :class="{ on: d.cat === c.key }" :aria-pressed="d.cat === c.key" @click="d.cat = c.key">
                <Icon :name="`ph:${c.icon}`" /><span class="cn">{{ t(`cat_${c.key}` as 'cat_food') }}</span>
              </button>
            </div>
          </div>
          <div class="field">
            <span>{{ t('rating') }}</span>
            <div class="stars">
              <button v-for="n in 5" :key="n" :class="{ on: n <= d.rating }" :aria-label="String(n)" @click="d.rating = d.rating === n ? 0 : n">
                <Icon :name="n <= d.rating ? 'ph:star-fill' : 'ph:star-bold'" />
              </button>
            </div>
          </div>
          <label class="field">
            <span>{{ t('note') }}</span>
            <textarea v-model="d.note" rows="3" :placeholder="t('notePlaceholder')" maxlength="600" />
          </label>
          <label class="field">
            <span>{{ t('address') }}</span>
            <input v-model="d.address" maxlength="160">
          </label>
        </div>
      </section>
    </div>
    <footer class="foot">
      <button class="cancel" @click="pl.cancel()">{{ t('cancel') }}</button>
      <button class="save" :disabled="!canSave" :title="d.lat === null ? t('needsPin') : ''" @click="save">
        <Icon :name="pl.saving.value ? 'ph:circle-notch-bold' : 'ph:check-bold'" :class="{ spin: pl.saving.value }" /> {{ t('savePlace') }}
      </button>
    </footer>
  </div>
</template>

<style scoped>
.editor { display: flex; flex-direction: column; }
.scroll { flex: 1; min-height: 0; overflow: hidden auto; padding: 0 20px 20px; }
.step { display: grid; grid-template-columns: 28px 1fr; gap: 12px; padding: 14px 0; border-bottom: 1px dashed var(--line-2); }
.num {
  width: 28px;
  height: 28px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: var(--pist);
  color: #fffdf4;
  font-weight: 700;
  font-size: 13px;
}
.step-body { display: grid; gap: 12px; min-width: 0; }
h2 { margin: 3px 0 0; font-family: var(--serif); font-size: 19px; }
.search {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 12px;
  border-radius: 12px;
  border: 1.5px solid var(--line-2);
  background: var(--bg-2);
  color: var(--ink-3);
}
.search:focus-within { border-color: var(--pist); background: var(--bg); }
.search input { flex: 1; min-width: 0; padding: 11px 0; border: 0; background: transparent; outline: none; font-size: 15px; color: var(--ink); }
.search input::-webkit-search-cancel-button { display: none; }
.results { list-style: none; margin: -4px 0 0; padding: 4px; border-radius: 12px; border: 1px solid var(--line-2); background: var(--bg); box-shadow: var(--shadow-sm); }
.results button { width: 100%; display: flex; gap: 10px; padding: 8px 10px; border: 0; border-radius: 9px; background: transparent; text-align: left; }
.results button:hover { background: var(--bg-2); }
.results button > :first-child { margin-top: 2px; color: var(--pist); flex-shrink: 0; font-size: 17px; }
.results b { display: block; font-size: 14px; }
.results small { display: block; font-size: 12px; color: var(--ink-2); }
.hint { margin: 0; font-size: 12.5px; color: var(--ink-3); }
.pin { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.pin p { display: flex; gap: 6px; margin: 0; font-size: 12.5px; line-height: 1.4; color: var(--ink-2); }
.pin p :first-child { flex-shrink: 0; margin-top: 1px; font-size: 16px; }
.pin p.ok { color: var(--pist); font-weight: 600; }
.pin button {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
  padding: 8px 11px;
  border-radius: 10px;
  border: 1px solid var(--line-2);
  background: var(--bg);
  font-size: 12.5px;
  font-weight: 600;
}
.field { display: grid; gap: 6px; }
.field > span { font-size: 11px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: var(--ink-3); }
.field input, .field textarea {
  width: 100%;
  padding: 11px 13px;
  border-radius: 12px;
  border: 1.5px solid var(--line-2);
  background: var(--bg);
  outline: none;
  font-size: 15px;
  resize: vertical;
}
.field input:focus, .field textarea:focus { border-color: var(--pist); }
.cats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
.cats button {
  display: grid;
  justify-items: center;
  gap: 4px;
  padding: 10px 2px 8px;
  border-radius: 12px;
  border: 1.5px solid var(--line-2);
  background: var(--bg);
  color: var(--ink-2);
  font-size: 21px;
  transition: all 0.18s;
}
.cats button:hover { border-color: var(--pist); color: var(--ink); }
.cats button.on { background: var(--pist); border-color: var(--pist); color: #fffdf4; transform: translateY(-1px); }
.cn { font-size: 10.5px; font-weight: 700; line-height: 1.15; text-align: center; }
.stars { display: flex; gap: 4px; }
.stars button { border: 0; background: transparent; padding: 2px; font-size: 27px; color: var(--line-2); transition: transform 0.15s; }
.stars button:hover { transform: scale(1.15); }
.stars button.on { color: var(--gold); }
.foot {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 8px;
  padding: 12px 20px calc(12px + env(safe-area-inset-bottom));
  border-top: 1px solid var(--line);
  background: var(--bg);
}
.cancel { padding: 13px 18px; border-radius: 12px; border: 1px solid var(--line-2); background: var(--bg); font-weight: 600; }
.save {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 13px;
  border-radius: 12px;
  border: 0;
  background: var(--pist);
  color: #fffdf4;
  font-size: 15px;
  font-weight: 700;
}
.save:disabled { opacity: 0.4; cursor: not-allowed; }
</style>
