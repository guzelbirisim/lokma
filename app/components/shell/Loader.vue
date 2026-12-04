<script setup lang="ts">
import gsap from 'gsap'

const atlas = useAtlas()
const loc = useLocale()
const fortune = loc.fortune(Math.floor(Math.random() * 1000))
const counter = ref<HTMLElement>()
onMounted(() => {
  gsap.from('.loader .bounce', { y: -60, duration: 0.9, ease: 'bounce.out' })
  gsap.from('.loader .word', { y: 20, opacity: 0, duration: 0.7, delay: 0.25, ease: 'power3.out' })
  gsap.from('.loader .slip', { scaleX: 0, opacity: 0, duration: 0.6, delay: 0.55, ease: 'back.out(2)' })
  const n = { v: 0 }
  gsap.to(n, { v: 20198, duration: 2, ease: 'power2.out', onUpdate: () => { if (counter.value) counter.value.textContent = loc.num(Math.round(n.v)) } })
})
watch(() => atlas.all.value.length, (n) => { if (n && counter.value) counter.value.textContent = loc.num(n) })
</script>

<template>
  <div class="loader dotted" aria-hidden="true">
    <div class="bounce"><BrandLokmaMark :size="110" /></div>
    <div class="word">lokma</div>
    <p class="slip">{{ fortune }}</p>
    <p class="nums mono">{{ loc.t('luckyNumber') }}: <b ref="counter">0</b></p>
  </div>
</template>

<style scoped>
.loader {
  position: fixed;
  inset: 0;
  z-index: 80;
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 10px;
  color: var(--brand-ink);
  pointer-events: none;
}
.bounce { animation: wobble 2.4s ease-in-out 1s infinite; }
@keyframes wobble { 0%, 100% { rotate: 0deg; } 25% { rotate: -6deg; } 75% { rotate: 6deg; } }
.word {
  font-family: var(--serif);
  font-weight: 700;
  font-size: clamp(56px, 11vw, 96px);
  letter-spacing: -0.04em;
  line-height: 1;
}
.slip { margin: 10px 0 0; padding: 9px 30px; font-size: clamp(15px, 2.6vw, 19px); rotate: -3deg; }
.nums { margin: 14px 0 0; font-size: 13px; opacity: 0.7; }
.nums b { font-weight: 700; }
</style>
