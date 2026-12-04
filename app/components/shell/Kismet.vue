<script setup lang="ts">
// Kısmet: tap the lokma, it tears open, and a slip names a restaurant from what is on the map.
import gsap from 'gsap'
import type { Restaurant } from '~/composables/useAtlas'

const nav = useNav()
const atlas = useAtlas()
const loc = useLocale()
const { t } = loc
const stage = ref<'closed' | 'opening' | 'open'>('closed')
const pick = ref<Restaurant | null>(null)
const root = ref<HTMLElement>()
const uid = `k${Math.random().toString(36).slice(2, 7)}`

// What is on the map first; if that is empty (say, an empty Saved list), the whole guide.
function draw() {
  const pool = [atlas.listed.value, atlas.filtered.value, atlas.all.value].find(p => p.length) ?? []
  return pool.length ? pool[Math.floor(Math.random() * pool.length)]! : null
}

function reset() {
  stage.value = 'closed'
  pick.value = null
  gsap.set(`#${uid} .half`, { x: 0, rotate: 0, y: 0 })
  gsap.set(`#${uid} .drop`, { y: 0, opacity: 0 })
}

watch(nav.kismetOpen, async (open) => {
  if (!open) return
  reset()
  await nextTick()
  gsap.fromTo(root.value!.querySelector('.ball'), { scale: 0.4, rotate: -30, opacity: 0 }, { scale: 1, rotate: 0, opacity: 1, duration: 0.7, ease: 'back.out(2)' })
})

function crack() {
  if (stage.value !== 'closed') return
  pick.value = draw()
  stage.value = 'opening'
  haptic([10, 40, 10, 40, 30])
  const tl = gsap.timeline({ onComplete: () => { stage.value = 'open' } })
  tl.to(`#${uid}`, { rotate: 7, duration: 0.07, yoyo: true, repeat: 7, ease: 'sine.inOut', transformOrigin: '50% 80%' })
    .set(`#${uid}`, { rotate: 0 })
    .to(`#${uid} .half.l`, { x: -54, rotate: -22, y: 10, duration: 0.6, ease: 'back.out(1.6)' })
    .to(`#${uid} .half.r`, { x: 54, rotate: 22, y: 10, duration: 0.6, ease: 'back.out(1.6)' }, '<')
    .fromTo(`#${uid} .drop`, { y: 0, opacity: 1 }, { y: 70, opacity: 0, duration: 0.8, stagger: 0.08, ease: 'power2.in' }, '<')
}

function again() {
  reset()
  nextTick(crack)
}
const pl = usePlaces()
function show() {
  // The pick is a guide restaurant, so leave a list that hides them.
  if (pl.listOpen.value) nav.go('explore')
  if (pick.value) atlas.select(pick.value.id)
  nav.kismetOpen.value = false
  nav.snap.value = 'half'
}
</script>

<template>
  <Transition name="fade">
    <div v-if="nav.kismetOpen.value" ref="root" class="kismet-overlay" @click.self="nav.kismetOpen.value = false">
      <div class="card dotted">
        <button class="close" :aria-label="t('close')" @click="nav.kismetOpen.value = false"><Icon name="ph:x-bold" /></button>
        <p class="coords mono">
          {{ t('luckyCoords') }}: {{ pick && stage === 'open' ? `${pick.la.toFixed(2)} · ${pick.lo.toFixed(2)}` : '?? · ??' }}
        </p>

        <button class="ball" :class="stage" :aria-label="t('kismetTap')" @click="crack">
          <svg :id="uid" viewBox="0 0 240 200" width="240" height="200">
            <defs>
              <clipPath :id="`${uid}-l`"><path d="M0 0H122C114 40 128 70 116 100S126 160 118 200H0Z" /></clipPath>
              <clipPath :id="`${uid}-r`"><path d="M240 0H122C114 40 128 70 116 100S126 160 118 200H240Z" /></clipPath>
              <g :id="`${uid}-ball`">
                <circle cx="120" cy="104" r="70" fill="#c07f22" />
                <circle cx="108" cy="92" r="66" fill="#e6a63c" />
                <path d="M52 90c10-42 126-42 136 0-6 7-13 4-19 7-2 20-17 20-18 0-16 5-34 1-47 4-2 27-20 27-21 1-12 1-23-3-31-12Z" fill="#b8651a" opacity=".92" />
                <ellipse cx="92" cy="64" rx="15" ry="5" fill="#fff" opacity=".7" transform="rotate(-18 92 64)" />
                <path d="M70 124a46 46 0 0 1 0-26" fill="none" stroke="#f7d58e" stroke-width="8" stroke-linecap="round" />
                <circle cx="120" cy="60" r="5.5" fill="#7fa857" stroke="#6b3d12" stroke-width="2.4" />
                <circle cx="142" cy="68" r="4.4" fill="#7fa857" stroke="#6b3d12" stroke-width="2.4" />
                <circle cx="131" cy="80" r="3.6" fill="#9cc46e" stroke="#6b3d12" stroke-width="2" />
                <circle cx="120" cy="104" r="70" fill="none" stroke="#6b3d12" stroke-width="7" />
              </g>
            </defs>
            <ellipse cx="120" cy="186" rx="58" ry="8" fill="#000" opacity=".22" />
            <!-- syrup drops that fall when it opens -->
            <circle class="drop" cx="112" cy="150" r="5" fill="#b8651a" opacity="0" />
            <circle class="drop" cx="128" cy="140" r="3.5" fill="#b8651a" opacity="0" />
            <circle class="drop" cx="120" cy="160" r="2.6" fill="#e6a63c" opacity="0" />
            <g class="half l"><g :clip-path="`url(#${uid}-l)`"><use :href="`#${uid}-ball`" /></g></g>
            <g class="half r"><g :clip-path="`url(#${uid}-r)`"><use :href="`#${uid}-ball`" /></g></g>
          </svg>
        </button>

        <Transition name="unroll">
          <div v-if="stage === 'open'" class="result">
            <div v-if="pick" class="slip big">
              <span class="pre">{{ t('kismetPre') }}</span>
              <b>{{ pick.n }}</b>
              <span class="meta mono">
                <DistinctionMark :d="pick.d" :size="11" /> {{ pick.c }}, {{ loc.country(pick.k) }}
              </span>
            </div>
            <div v-else class="slip big"><b>{{ t('kismetEmpty') }}</b></div>
            <div class="acts">
              <button class="again" @click="again"><Icon name="ph:arrows-clockwise-bold" /> {{ t('kismetAgain') }}</button>
              <button v-if="pick" class="go" @click="show">{{ t('kismetShow') }} <Icon name="ph:arrow-right-bold" /></button>
            </div>
          </div>
          <p v-else class="hint">{{ stage === 'closed' ? t('kismetTap') : '…' }}</p>
        </Transition>
        <p class="pool">{{ t('kismetPool') }}</p>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.kismet-overlay {
  position: fixed;
  inset: 0;
  z-index: 70;
  display: grid;
  place-items: center;
  padding: 20px;
  background: rgba(30, 12, 8, 0.45);
  backdrop-filter: blur(4px);
}
.card {
  position: relative;
  width: min(440px, 100%);
  display: grid;
  justify-items: center;
  gap: 8px;
  padding: 26px 24px 20px;
  border-radius: 28px;
  color: var(--brand-ink);
  box-shadow: 0 40px 100px -20px rgba(0, 0, 0, 0.6);
}
.close {
  position: absolute;
  top: 14px;
  right: 14px;
  width: 36px;
  height: 36px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  border: 1px solid rgba(246, 234, 211, 0.25);
  background: transparent;
  color: var(--brand-ink);
}
.coords { margin: 0; font-size: 12.5px; opacity: 0.7; }
.ball {
  border: 0;
  background: transparent;
  padding: 0;
  cursor: pointer;
  transition: transform 0.2s;
}
.ball.closed:hover { transform: scale(1.04) rotate(-3deg); }
.ball svg { overflow: visible; display: block; }
.half { transform-box: fill-box; transform-origin: 50% 90%; }
.hint { margin: 0; font-family: var(--serif); font-style: italic; font-size: 18px; color: var(--gold-l); }
.result { display: grid; justify-items: center; gap: 14px; width: 100%; margin-top: -30px; }
.slip.big {
  display: grid;
  justify-items: center;
  gap: 2px;
  width: 100%;
  padding: 14px 30px 12px;
  rotate: -2.5deg;
  filter: drop-shadow(0 12px 16px rgba(0, 0, 0, 0.35));
}
.pre { font-size: 15px; }
.slip b { font-size: 24px; line-height: 1.15; text-align: center; }
.meta {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-top: 4px;
  font-style: normal;
  font-size: 12px;
  color: #6b5246;
}
.acts { display: flex; gap: 8px; }
.acts button {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 11px 16px;
  border-radius: 99px;
  font-weight: 700;
  font-size: 14px;
}
.again { border: 1px solid rgba(246, 234, 211, 0.3); background: transparent; color: var(--brand-ink); }
.go { border: 0; background: var(--gold); color: var(--on-accent); }
.pool { margin: 6px 0 0; font-size: 11.5px; opacity: 0.55; text-align: center; }
.fade-enter-active, .fade-leave-active { transition: opacity 0.25s; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
.unroll-enter-active { transition: opacity 0.3s, transform 0.55s cubic-bezier(0.3, 1.5, 0.5, 1); }
.unroll-enter-from { opacity: 0; transform: translateY(-30px) scaleX(0.2); }
</style>
