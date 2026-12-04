<script setup lang="ts">
import type { ListSummary } from '~/composables/usePlaces'

const loc = useLocale()
const { t, num } = loc
const pl = usePlaces()
const nav = useNav()
const toast = useToast()

const featured = computed(() => pl.directory.value.filter(l => l.pinned))
const mineIds = computed(() => new Set(pl.myLists.value.map(o => o.id)))
const community = computed(() => pl.directory.value.filter(l => !l.pinned && !mineIds.value.has(l.id)))
const mine = computed(() => pl.myLists.value.map(o => pl.directory.value.find(l => l.id === o.id) ?? { id: o.id, title: o.title || '…', author: '', pinned: false, count: -1, updatedAt: '', preview: [], google: false } as ListSummary))

const googleUrl = ref('')
const title = ref('')
const busy = ref<'' | 'google' | 'create'>('')
const emptyOpen = ref(false)

function errorText(e: unknown) {
  const err = e as { data?: { statusMessage?: string }, statusMessage?: string, message?: string }
  return err?.data?.statusMessage ?? err?.statusMessage ?? err?.message ?? '?'
}
async function importGoogle() {
  if (!googleUrl.value.trim()) return
  busy.value = 'google'
  try {
    const list = await pl.createFromGoogle(googleUrl.value)
    googleUrl.value = ''
    toast.say(list.source?.pending ? t('googlePending') : t('googleImported', { n: num(list.places.length) }))
  }
  catch (e) { toast.say(t('syncFailed', { e: errorText(e) })) }
  finally { busy.value = '' }
}
async function createEmpty() {
  busy.value = 'create'
  try {
    await pl.createList(title.value)
    title.value = ''
    emptyOpen.value = false
    toast.say(t('listCreated'))
  }
  catch { toast.say(t('saveFailed')) }
  finally { busy.value = '' }
}
async function open(l: ListSummary) {
  try { await pl.openList(l.id) }
  catch { toast.say(t('listMissing')); pl.forget(l.id) }
}
function ago(iso: string) {
  const mins = Math.round((Date.now() - Date.parse(iso)) / 60000)
  if (mins < 1) return t('justNow')
  if (mins < 60) return t('minutesAgo', { n: mins })
  if (mins < 60 * 24) return t('hoursAgo', { n: Math.round(mins / 60) })
  return loc.date(iso)
}
</script>

<template>
  <div class="lists-pane">
    <UiPaneHeader :kicker="t('listsKicker')" :title="t('navLists')" />
    <div class="scroll scroll-thin">
      <!-- Start a list -->
      <section class="create dotted">
        <p class="slip">{{ t('createFortune') }}</p>
        <form class="gform" @submit.prevent="importGoogle">
          <Icon name="simple-icons:googlemaps" class="g" />
          <input v-model="googleUrl" :placeholder="t('googlePlaceholder')" inputmode="url">
          <button type="submit" :disabled="!googleUrl.trim() || busy === 'google'" :aria-label="t('importGoogle')">
            <Icon :name="busy === 'google' ? 'ph:circle-notch-bold' : 'ph:arrow-right-bold'" :class="{ spin: busy === 'google' }" />
          </button>
        </form>
        <p class="hint">{{ t('googleHint') }}</p>
        <form v-if="emptyOpen" class="eform" @submit.prevent="createEmpty">
          <input v-model="title" :placeholder="t('listTitlePlaceholder')" maxlength="60" autofocus>
          <button type="submit" :disabled="busy === 'create'">{{ t('create') }}</button>
        </form>
        <button v-else class="empty-link" @click="emptyOpen = true"><Icon name="ph:plus-bold" /> {{ t('newEmptyList') }}</button>
        <p class="hint small"><Icon name="ph:key-duotone" /> {{ t('createHint') }}</p>
      </section>

      <template v-if="featured.length">
        <h2 class="label"><Icon name="ph:push-pin-fill" /> {{ t('featured') }}</h2>
        <button v-for="l in featured" :key="l.id" class="card featured dotted" @click="open(l)">
          <span class="text">
            <span class="name">{{ l.title }}</span>
            <span class="meta mono">{{ t('placesCount', { n: num(l.count) }) }}<template v-if="l.author"> · {{ l.author }}</template></span>
            <span v-if="l.google" class="gtag"><Icon name="simple-icons:googlemaps" /> {{ t('liveFromGoogle') }}</span>
          </span>
          <UiListPreview :points="l.preview" tone="gold" />
        </button>
      </template>

      <template v-if="mine.length">
        <h2 class="label"><Icon name="ph:pencil-simple-fill" /> {{ t('yourLists') }}</h2>
        <button v-for="l in mine" :key="l.id" class="card" @click="open(l)">
          <span class="text">
            <span class="name">{{ l.title }}</span>
            <span v-if="l.count >= 0" class="meta mono">{{ t('placesCount', { n: num(l.count) }) }}</span>
          </span>
          <UiListPreview :points="l.preview" />
        </button>
      </template>

      <h2 class="label"><Icon name="ph:users-three-fill" /> {{ t('community') }}</h2>
      <button v-for="l in community" :key="l.id" class="card" @click="open(l)">
        <span class="text">
          <span class="name">{{ l.title }}</span>
          <span class="meta">{{ l.author || t('anonymous') }} · <span class="mono">{{ t('placesCount', { n: num(l.count) }) }}</span> · {{ ago(l.updatedAt) }}</span>
          <span v-if="l.google" class="gtag"><Icon name="simple-icons:googlemaps" /> {{ t('liveFromGoogle') }}</span>
        </span>
        <UiListPreview :points="l.preview" />
      </button>
      <p v-if="!community.length" class="none slip">{{ t('noLists') }}</p>
    </div>
  </div>
</template>

<style scoped>
.lists-pane { display: flex; flex-direction: column; }
.scroll { flex: 1; min-height: 0; overflow: hidden auto; padding: 4px 20px 24px; }
.create {
  display: grid;
  gap: 10px;
  padding: 18px 16px 14px;
  border-radius: 20px;
  color: var(--brand-ink);
}
.create .slip { justify-self: start; margin: 0 0 4px; padding: 7px 24px; font-size: 16px; rotate: -2deg; }
.gform {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 4px 4px 12px;
  border-radius: 14px;
  background: #fffdf4;
  color: #2a1712;
}
.gform .g { color: #ea4335; font-size: 17px; flex-shrink: 0; }
.gform input { flex: 1; min-width: 0; border: 0; background: transparent; outline: none; padding: 10px 0; font-size: 14.5px; color: #2a1712; }
.gform input::placeholder { color: #9c8576; }
.gform button {
  width: 40px;
  height: 40px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  border: 0;
  border-radius: 11px;
  background: var(--gold);
  color: #2a1712;
  font-size: 16px;
}
.gform button:disabled { opacity: 0.5; }
.hint { margin: 0; font-size: 12px; line-height: 1.45; opacity: 0.75; }
.hint.small { display: flex; gap: 6px; align-items: flex-start; font-size: 11.5px; opacity: 0.6; }
.empty-link {
  justify-self: start;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 0;
  border: 0;
  background: transparent;
  color: var(--gold-l);
  font-weight: 700;
  font-size: 13.5px;
}
.eform { display: flex; gap: 6px; }
.eform input {
  flex: 1;
  min-width: 0;
  padding: 10px 12px;
  border-radius: 11px;
  border: 0;
  background: #fffdf4;
  color: #2a1712;
  outline: none;
}
.eform button { padding: 0 16px; border-radius: 11px; border: 0; background: var(--gold); color: #2a1712; font-weight: 700; }
.label {
  display: flex;
  align-items: center;
  gap: 7px;
  margin: 24px 2px 10px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--ink-3);
}
.card {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 8px;
  padding: 12px 12px 12px 16px;
  border-radius: 16px;
  border: 1px solid var(--line);
  background: var(--bg);
  text-align: left;
  box-shadow: 0 1px 0 var(--line);
  transition: transform 0.2s, box-shadow 0.2s, background 0.2s;
  animation: rise 0.4s cubic-bezier(0.2, 0.8, 0.2, 1) both;
}
.card:hover { transform: translateY(-2px); box-shadow: var(--shadow-sm); background: var(--bg-2); }
.card.featured {
  border: 0;
  color: var(--brand-ink);
  background-color: var(--brand);
  background-image: radial-gradient(rgba(255, 255, 255, 0.075) 1.6px, transparent 1.8px);
  background-size: 22px 22px;
}
.card.featured:hover { background-color: var(--brand-2); }
.text { flex: 1; min-width: 0; display: grid; gap: 3px; }
.name { font-family: var(--serif); font-size: 18px; font-weight: 700; line-height: 1.15; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.meta { font-size: 12.5px; color: var(--ink-2); }
.featured .meta { color: rgba(246, 234, 211, 0.7); }
.gtag { display: inline-flex; align-items: center; gap: 5px; font-size: 11.5px; font-weight: 600; color: var(--ink-3); }
.featured .gtag { color: var(--gold-l); }
.gtag :first-child { color: #ea4335; }
.none { justify-self: center; display: block; width: fit-content; margin: 20px auto; padding: 9px 26px; font-size: 15px; rotate: -2deg; }
</style>
