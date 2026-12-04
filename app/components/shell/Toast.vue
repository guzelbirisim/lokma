<script setup lang="ts">
const toast = useToast()
</script>

<template>
  <Transition name="slip">
    <div v-if="toast.text.value" class="toast slip" role="status">{{ toast.text.value }}</div>
  </Transition>
</template>

<style scoped>
.toast {
  position: fixed;
  z-index: 60;
  left: 50%;
  bottom: 30px;
  max-width: min(520px, calc(100vw - 40px));
  padding: 11px 30px;
  font-size: 16px;
  text-align: center;
  translate: -50% 0;
  rotate: -1.5deg;
  filter: drop-shadow(0 10px 18px rgba(0, 0, 0, 0.25));
}
.slip-enter-active { transition: opacity 0.25s, transform 0.45s cubic-bezier(0.3, 1.5, 0.5, 1); }
.slip-leave-active { transition: opacity 0.2s, transform 0.2s; }
.slip-enter-from { opacity: 0; transform: translateY(20px) scaleX(0.4); }
.slip-leave-to { opacity: 0; transform: translateY(10px); }
@media (max-width: 760px) {
  .toast { bottom: auto; top: calc(70px + env(safe-area-inset-top)); }
}
</style>
