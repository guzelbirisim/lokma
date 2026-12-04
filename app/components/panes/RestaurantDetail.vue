<script setup lang="ts">
import { appleMapsUrl, directionsUrl, distanceKm, googleMapsUrl, michelinUrl, photoUrl, TAG_ICONS } from '~/composables/useAtlas'

const atlas = useAtlas()
const loc = useLocale()
const { t } = loc
const nav = useNav()
const toast = useToast()
const r = computed(() => atlas.selected.value)
const backLabel = computed(() => t(nav.section.value === 'lists' ? 'navLists' : nav.section.value === 'me' ? 'navMe' : 'navExplore'))
const distance = computed(() => (r.value ? loc.km(distanceKm(atlas.userPos.value, r.value)) : ''))
const nearby = computed(() => (r.value ? atlas.nearby(r.value, 8) : []))
const isSaved = computed(() => !!r.value && atlas.saved.value.has(r.value.id))
const isVisited = computed(() => !!r.value && atlas.visited.value.has(r.value.id))
const loaded = ref(false)
watch(() => r.value?.id, () => { loaded.value = false })

async function share() {
  if (!r.value) return
  const url = location.href
  if (navigator.share && matchMedia('(hover: none)').matches) return navigator.share({ title: r.value.n, url }).catch(() => {})
  await navigator.clipboard?.writeText(url)
  toast.say(t('linkCopied'))
}
</script>

<template>
  <div v-if="r" class="detail">
    <div class="scroll scroll-thin">
      <div class="hero" :class="{ none: !r.im }">
        <img v-if="r.im" :src="photoUrl(r, 900, 640)" :alt="t('photoAlt', { name: r.n })" :class="{ in: loaded }" @load="loaded = true">
        <div v-else class="hero-fallback dotted"><DistinctionMark :d="r.d" :size="40" /></div>
        <div class="hero-top">
          <button class="round" :aria-label="t('back')" @click="nav.back()"><Icon name="ph:arrow-left-bold" /></button>
          <button class="round" :aria-label="t('share')" @click="share"><Icon name="ph:share-network-bold" /></button>
        </div>
        <span class="badge" :style="{ '--c': `var(--d${r.d})` }"><DistinctionMark :d="r.d" :size="12" /> {{ loc.distinction(r.d) }}</span>
      </div>

      <div class="body">
        <p class="kicker">
          <button class="crumb" @click="nav.back()">{{ backLabel }}</button>
          <span v-if="r.nw" class="new"><Icon name="ph:sparkle-fill" /> {{ t('newlyAdded') }}</span>
        </p>
        <h1>{{ r.n }}</h1>
        <p class="where">
          {{ r.c }}<template v-if="r.r && r.r !== r.c">, {{ r.r }}</template> · {{ loc.country(r.k) }}
          <b v-if="distance" class="mono"> · {{ t('away', { d: distance }) }}</b>
        </p>

        <div class="mine">
          <button :class="{ on: isSaved }" :aria-pressed="isSaved" @click="atlas.toggleSaved(r.id); haptic()">
            <Icon :name="isSaved ? 'ph:bookmark-simple-fill' : 'ph:bookmark-simple-bold'" /> {{ isSaved ? t('savedState') : t('save') }}
          </button>
          <button class="v" :class="{ on: isVisited }" :aria-pressed="isVisited" @click="atlas.toggleVisited(r.id); haptic()">
            <Icon :name="isVisited ? 'ph:check-circle-fill' : 'ph:check-circle-bold'" /> {{ isVisited ? t('beenHere') : t('markVisited') }}
          </button>
        </div>

        <div v-if="r.t?.length" class="tags">
          <span v-for="slug in r.t" :key="slug" class="tag"><Icon :name="TAG_ICONS[slug] ?? 'ph:tag-fill'" /> {{ loc.tag(slug) }}</span>
        </div>

        <dl class="facts">
          <div v-if="r.cu.length"><dt><Icon name="ph:bowl-food-duotone" /></dt><dd>{{ r.cu.map(loc.cuisine).join(' · ') }}</dd></div>
          <div v-if="r.p"><dt><Icon name="ph:coins-duotone" /></dt><dd><span class="coins mono">{{ '●'.repeat(r.p) }}<i>{{ '●'.repeat(4 - r.p) }}</i></span> {{ loc.price(r.p) }}</dd></div>
          <div v-if="r.ch"><dt><Icon name="ph:chef-hat-duotone" /></dt><dd>{{ t('chef', { name: r.ch }) }}</dd></div>
          <div v-if="r.a"><dt><Icon name="ph:map-pin-duotone" /></dt><dd>{{ r.a }}</dd></div>
          <div v-if="r.ph"><dt><Icon name="ph:phone-duotone" /></dt><dd><a :href="`tel:${r.ph.replace(/\s/g, '')}`" class="mono">{{ r.ph }}</a></dd></div>
        </dl>

        <div class="actions">
          <div class="maps">
            <a class="primary" :href="googleMapsUrl(r)" target="_blank" rel="noopener">
              <Icon name="simple-icons:googlemaps" class="g" /><span class="label">{{ t('openGoogle') }}</span><Icon name="ph:arrow-up-right-bold" />
            </a>
            <a class="apple" :href="appleMapsUrl(r)" target="_blank" rel="noopener" :aria-label="t('openApple')" :title="t('openApple')"><Icon name="simple-icons:apple" /></a>
          </div>
          <div class="grid">
            <a :href="directionsUrl(r)" target="_blank" rel="noopener"><Icon name="ph:navigation-arrow-bold" /> {{ t('directions') }}</a>
            <a :href="michelinUrl(r)" target="_blank" rel="noopener"><Icon name="ph:book-open-text-bold" /> {{ t('review') }}</a>
            <a v-if="r.w" :href="r.w" target="_blank" rel="noopener"><Icon name="ph:globe-bold" /> {{ t('website') }}</a>
            <a v-if="r.ph" :href="`tel:${r.ph.replace(/\s/g, '')}`"><Icon name="ph:phone-bold" /> {{ t('call') }}</a>
          </div>
        </div>

        <section v-if="nearby.length" class="nearby">
          <h2>{{ t('nearby') }}</h2>
          <div class="strip scroll-thin">
            <button v-for="n in nearby" :key="n.r.id" class="near" @click="atlas.select(n.r.id)">
              <span class="pic">
                <img v-if="n.r.im" :src="photoUrl(n.r, 260, 200)" alt="" loading="lazy">
                <DistinctionMark v-else :d="n.r.d" :size="16" />
              </span>
              <span class="nm">{{ n.r.n }}</span>
              <span class="km"><DistinctionMark :d="n.r.d" :size="9" /> <span class="mono">{{ loc.km(n.km) }}</span></span>
            </button>
          </div>
        </section>
        <p v-if="r.im" class="credit">{{ t('photoCredit') }}</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.detail { display: flex; flex-direction: column; }
.scroll { flex: 1; min-height: 0; overflow: hidden auto; }
.hero { position: relative; aspect-ratio: 16 / 11; background: var(--bg-3); overflow: hidden; }
.hero.none { aspect-ratio: 16 / 7; }
.hero img { width: 100%; height: 100%; object-fit: cover; opacity: 0; transform: scale(1.08); transition: opacity 0.5s, transform 5s cubic-bezier(0.2, 0.7, 0.2, 1); }
.hero img.in { opacity: 1; transform: scale(1); }
.hero-fallback { position: absolute; inset: 0; display: grid; place-items: center; }
.hero-top { position: absolute; inset: 14px 14px auto; display: flex; justify-content: space-between; }
.round {
  width: 38px;
  height: 38px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  border: 0;
  background: rgba(255, 253, 244, 0.92);
  color: #2a1712;
  font-size: 17px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
}
.badge {
  position: absolute;
  left: 16px;
  bottom: 14px;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 7px 12px;
  border-radius: 99px;
  background: rgba(255, 253, 244, 0.95);
  color: var(--c);
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
}
html[data-theme='dark'] .badge { background: rgba(31, 17, 18, 0.92); }
.body { padding: 16px 20px 26px; }
.kicker { display: flex; align-items: center; gap: 8px; margin: 0; }
.crumb { border: 0; background: transparent; padding: 0; color: var(--ink-3); font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; }
.crumb:hover { color: var(--ink); }
.new {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  border-radius: 6px;
  background: var(--pist);
  color: #fffdf4;
  font-size: 11px;
  font-weight: 700;
}
h1 {
  margin: 6px 0 0;
  font-family: var(--serif);
  font-size: 32px;
  font-weight: 700;
  line-height: 1.05;
  letter-spacing: -0.02em;
}
.where { margin: 6px 0 0; color: var(--ink-2); font-size: 14px; }
.where b { color: var(--ink); font-weight: 600; }
.mine { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 16px; }
.mine button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  padding: 11px 10px;
  border-radius: 12px;
  border: 1.5px solid var(--line-2);
  background: var(--bg);
  font-size: 14px;
  font-weight: 700;
  transition: all 0.2s;
}
.mine button:hover { background: var(--bg-2); }
.mine button.on { background: color-mix(in srgb, var(--gold) 20%, var(--bg)); border-color: var(--gold-d); color: var(--ink); }
.mine button.v.on { background: color-mix(in srgb, var(--pist) 16%, var(--bg)); border-color: var(--pist); }
.tags { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 14px; }
.tags .tag {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 10px;
  border-radius: 99px;
  background: var(--bg-2);
  border: 1px solid var(--line);
  font-size: 12.5px;
  font-weight: 600;
  color: var(--ink-2);
}
.facts { display: grid; gap: 11px; margin: 18px 0 0; padding-top: 16px; border-top: 1px dashed var(--line-2); }
.facts div { display: grid; grid-template-columns: 24px 1fr; gap: 10px; }
.facts dt { font-size: 20px; color: var(--gold-d); }
.facts dd { margin: 0; font-size: 14.5px; line-height: 1.45; }
.facts a { color: var(--ink); }
.coins { color: var(--gold-d); letter-spacing: 1px; margin-right: 6px; }
.coins i { font-style: normal; color: var(--line-2); }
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
  transition: background 0.2s, transform 0.2s;
}
.primary:hover { background: var(--brand-2); transform: translateY(-1px); }
.primary .label { flex: 1; }
.primary .g { color: #fffdf4; font-size: 18px; }
.apple {
  width: 54px;
  display: grid;
  place-items: center;
  border-radius: 14px;
  border: 1.5px solid var(--line-2);
  color: var(--ink);
  font-size: 19px;
}
.grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.grid a {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 11px;
  border-radius: 12px;
  background: var(--bg-2);
  color: var(--ink);
  font-size: 13.5px;
  font-weight: 600;
  text-decoration: none;
}
.grid a:hover { background: var(--bg-3); }
.nearby { margin-top: 26px; }
.nearby h2 { margin: 0 0 10px; font-family: var(--serif); font-size: 20px; }
.strip { display: flex; gap: 10px; overflow-x: auto; margin: 0 -20px; padding: 0 20px 8px; scroll-snap-type: x mandatory; scroll-padding: 20px; }
.near { flex: 0 0 136px; display: grid; gap: 3px; padding: 0; border: 0; background: transparent; text-align: left; scroll-snap-align: start; }
.pic { display: grid; place-items: center; height: 96px; border-radius: 12px; overflow: hidden; background: var(--bg-3); }
.pic img { width: 100%; height: 100%; object-fit: cover; transition: transform 0.5s; }
.near:hover img { transform: scale(1.07); }
.nm { margin-top: 4px; font-family: var(--serif); font-weight: 700; font-size: 14px; line-height: 1.2; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.km { display: inline-flex; align-items: center; gap: 5px; font-size: 12px; color: var(--ink-3); }
.credit { margin: 18px 0 0; font-size: 11px; color: var(--ink-3); }
</style>
