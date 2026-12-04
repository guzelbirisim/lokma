<script setup lang="ts">
// The top of every pane: an optional back link, a small kicker, the title in Georgia, and actions on the right.
defineProps<{ title?: string, kicker?: string, back?: string }>()
defineEmits<{ back: [] }>()
</script>

<template>
  <header class="ph">
    <button v-if="back" class="back" @click="$emit('back')"><Icon name="ph:arrow-left-bold" /> {{ back }}</button>
    <div class="row">
      <div class="titles">
        <span v-if="kicker" class="kicker"><slot name="kicker-icon" />{{ kicker }}</span>
        <h1 v-if="title">{{ title }}</h1>
        <slot name="sub" />
      </div>
      <div v-if="$slots.actions" class="actions"><slot name="actions" /></div>
    </div>
  </header>
</template>

<style scoped>
.ph { padding: 18px 20px 10px; flex-shrink: 0; }
.back {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin: -4px 0 10px -8px;
  padding: 5px 9px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: var(--ink-2);
  font-size: 13px;
  font-weight: 600;
}
.back:hover { background: var(--bg-2); color: var(--ink); }
.row { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.titles { min-width: 0; }
.kicker {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--ink-3);
}
h1 {
  margin: 2px 0 0;
  font-family: var(--serif);
  font-size: 30px;
  font-weight: 700;
  line-height: 1.06;
  letter-spacing: -0.02em;
}
.actions { display: flex; gap: 6px; flex-shrink: 0; padding-top: 2px; }
</style>
