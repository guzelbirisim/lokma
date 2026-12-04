<script setup lang="ts">

const atlas = useAtlas()
const loc = useLocale()
const { t, num } = loc
const pl = usePlaces()
const nav = useNav()
const toast = useToast()
const list = computed(() => pl.activeList.value)

const settingsOpen = ref(false)
const confirmDelete = ref(false)
const busy = ref<'' | 'sync' | 'settings'>('')
const form = reactive({ title: '', author: '', description: '', published: true })
watch(list, (l) => {
  if (!l) return
  form.title = l.title
  form.author = l.author
  form.description = l.description
  form.published = l.published
}, { immediate: true })
watch(() => list.value?.id, () => { settingsOpen.value = false; confirmDelete.value = false; linkUrl.value = '' })
// A freshly made list opens with its settings, so the creator sees the edit link right away.
onMounted(() => { if (pl.canEdit.value && list.value && !list.value.places.length && !list.value.source) settingsOpen.value = true })

const showFilters = computed(() => (list.value?.places.length ?? 0) > 3)

function ago(iso: string) {
  const mins = Math.round((Date.now() - Date.parse(iso)) / 60000)
  if (mins < 1) return t('justNow')
  if (mins < 60) return t('minutesAgo', { n: mins })
  if (mins < 60 * 24) return t('hoursAgo', { n: Math.round(mins / 60) })
  return loc.date(iso)
}
function errorText(e: unknown) {
  const err = e as { data?: { statusMessage?: string }, statusMessage?: string, message?: string }
  return err?.data?.statusMessage ?? err?.statusMessage ?? err?.message ?? '?'
}

async function share() {
  if (!list.value) return
  const url = pl.shareUrl(list.value.id)
  if (navigator.share && matchMedia('(hover: none)').matches) return navigator.share({ title: list.value.title, url }).catch(() => {})
  await navigator.clipboard?.writeText(url)
  toast.say(t('shareCopied'))
}
async function copyEdit() {
  if (!list.value) return
  await navigator.clipboard?.writeText(pl.editUrl(list.value.id))
  toast.say(t('copied'))
}
async function saveSettings() {
  busy.value = 'settings'
  try { await pl.updateList({ ...form }); toast.say(t('settingsSaved')) }
  catch { toast.say(t('saveFailed')) }
  finally { busy.value = '' }
}
async function togglePin() {
  if (!list.value) return
  try { await pl.updateList({ pinned: !list.value.pinned }) }
  catch { toast.say(t('saveFailed')) }
}
const linkUrl = ref('')
async function linkGoogle(url: string) {
  busy.value = 'sync'
  try {
    await pl.linkGoogle(url)
    linkUrl.value = ''
    if (url && list.value?.source?.error) toast.say(t('syncFailed', { e: list.value.source.error }))
  }
  catch (e) { toast.say(t('syncFailed', { e: errorText(e) })) }
  finally { busy.value = '' }
}
async function syncNow() {
  busy.value = 'sync'
  try { await pl.syncNow() }
  catch (e) { toast.say(t('syncFailed', { e: errorText(e) })) }
  finally { busy.value = '' }
}
async function removeList() {
  try { await pl.deleteList() }
  catch { toast.say(t('deleteFailed')) }
}
const importInput = ref<HTMLInputElement>()
async function onImport(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  try { toast.say(t('imported', { n: num(await pl.importFile(file)) })) }
  catch { toast.say(t('importFailed')) }
}
// A list waiting for Google checks back every 20 seconds while it is open.
useIntervalFn(() => {
  if (list.value?.source?.pending && !document.hidden) pl.openList(list.value.id, { fly: false }).catch(() => {})
}, 20000)

function frame() {
  const pts = (list.value?.places ?? []).map(p => [p.lng, p.lat] as [number, number])
  if (pts.length) atlas.flyToPoints(pts)
  nav.snap.value = 'peek'
}
</script>

<template>
  <div v-if="list" class="list-detail">
    <div class="scroll scroll-thin">
      <header class="head dotted">
        <button class="back" @click="nav.back()"><Icon name="ph:arrow-left-bold" /> {{ t('navLists') }}</button>
        <div class="badges">
          <span v-if="list.pinned" class="b gold"><Icon name="ph:push-pin-fill" /> {{ t('featured') }}</span>
          <span v-if="pl.canEdit.value" class="b"><Icon name="ph:pencil-simple-fill" /> {{ t('canEditBadge') }}</span>
          <span v-if="!list.published" class="b"><Icon name="ph:eye-slash-bold" /> {{ t('unlisted') }}</span>
        </div>
        <div class="title-row">
          <div class="titles">
            <h1>{{ list.title }}</h1>
            <p class="by mono">
              <template v-if="list.author">{{ list.author }} · </template>{{ t(list.places.length === 1 ? 'placeCount' : 'placesCount', { n: num(list.places.length) }) }}
            </p>
          </div>
          <button class="preview-btn" :aria-label="t('seeOnMap')" :title="t('seeOnMap')" @click="frame">
            <UiListPreview :points="list.places" tone="gold" :w="84" :h="64" />
          </button>
        </div>
        <p v-if="list.description" class="desc">{{ list.description }}</p>
        <p v-if="list.source" class="sync" :class="{ bad: list.source.error }">
          <Icon name="simple-icons:googlemaps" class="g" />
          <span>{{ list.source.pending ? t('googlePending') : list.source.error ? t('syncFailed', { e: list.source.error }) : t('googleSynced', { time: ago(list.source.syncedAt) }) }}</span>
          <button v-if="pl.canEdit.value" :disabled="busy === 'sync'" :aria-label="t('syncNow')" :title="t('syncNow')" @click="syncNow">
            <Icon name="ph:arrows-clockwise-bold" :class="{ spin: busy === 'sync' }" />
          </button>
        </p>
        <div class="acts">
          <button class="a" @click="share"><Icon name="ph:share-network-bold" /> {{ t('copyShare') }}</button>
          <button v-if="pl.canEdit.value" class="a add" @click="pl.startNew(); nav.snap.value = 'half'"><Icon name="ph:map-pin-plus-fill" /> {{ t('addPlace') }}</button>
          <button v-if="pl.canEdit.value" class="a icon" :class="{ on: settingsOpen }" :aria-label="t('listSettings')" :aria-expanded="settingsOpen" @click="settingsOpen = !settingsOpen">
            <Icon name="ph:gear-six-bold" />
          </button>
        </div>
      </header>

      <Transition name="fold">
        <section v-if="settingsOpen && pl.canEdit.value" class="settings">
          <div v-if="pl.editUrl(list.id)" class="key slip-box">
            <b><Icon name="ph:key-fill" /> {{ t('editLink') }}</b>
            <small>{{ t('editLinkHint') }}</small>
            <div class="row">
              <input :value="pl.editUrl(list.id)" readonly class="mono" @focus="($event.target as HTMLInputElement).select()">
              <button @click="copyEdit"><Icon name="ph:copy-bold" /> {{ t('copy') }}</button>
            </div>
          </div>

          <label><span>{{ t('titleLabel') }}</span><input v-model="form.title" maxlength="60"></label>
          <label><span>{{ t('authorLabel') }}</span><input v-model="form.author" maxlength="40"></label>
          <label><span>{{ t('descriptionLabel') }}</span><textarea v-model="form.description" rows="2" maxlength="280" /></label>
          <button class="switch" role="switch" :aria-checked="form.published" @click="form.published = !form.published">
            <span class="sw"><b>{{ t('publishedLabel') }}</b><small>{{ t('publishedHint') }}</small></span>
            <span class="track"><span class="knob" /></span>
          </button>
          <button class="save" :disabled="busy === 'settings'" @click="saveSettings">
            <Icon :name="busy === 'settings' ? 'ph:circle-notch-bold' : 'ph:check-bold'" :class="{ spin: busy === 'settings' }" /> {{ t('saveSettings') }}
          </button>

          <button v-if="pl.isAdmin.value" class="switch boxed" role="switch" :aria-checked="list.pinned" @click="togglePin">
            <span class="sw"><b><Icon name="ph:push-pin-fill" /> {{ t('pinnedLabel') }}</b><small>{{ t('pinnedHint') }}</small></span>
            <span class="track"><span class="knob" /></span>
          </button>

          <div class="boxed">
            <b class="bt"><Icon name="simple-icons:googlemaps" class="g" /> {{ t('linkGoogle') }}</b>
            <template v-if="list.source">
              <a :href="list.source.url" target="_blank" rel="noopener" class="src mono">{{ list.source.url.replace('https://www.', '') }}</a>
              <div class="row">
                <button :disabled="busy === 'sync'" @click="syncNow"><Icon name="ph:arrows-clockwise-bold" :class="{ spin: busy === 'sync' }" /> {{ t('syncNow') }}</button>
                <button @click="linkGoogle('')"><Icon name="ph:link-break-bold" /> {{ t('unlinkGoogle') }}</button>
              </div>
            </template>
            <form v-else class="row" @submit.prevent="linkGoogle(linkUrl)">
              <input v-model="linkUrl" :placeholder="t('googlePlaceholder')" inputmode="url">
              <button type="submit" :disabled="!linkUrl.trim() || busy === 'sync'"><Icon name="ph:link-bold" /></button>
            </form>
          </div>

          <div class="row wrap">
            <button :disabled="!list.places.length" @click="pl.exportFile()"><Icon name="ph:download-simple-bold" /> {{ t('exportPlaces') }}</button>
            <button @click="importInput?.click()"><Icon name="ph:upload-simple-bold" /> {{ t('importPlaces') }}</button>
            <input ref="importInput" type="file" accept="application/json,.json" hidden @change="onImport">
            <button v-if="pl.editUrl(list.id)" @click="pl.forget(list.id)"><Icon name="ph:sign-out-bold" /> {{ t('forgetList') }}</button>
          </div>
          <button v-if="!confirmDelete" class="danger-soft" @click="confirmDelete = true"><Icon name="ph:trash-bold" /> {{ t('deleteList') }}</button>
          <div v-else class="confirm">
            <span>{{ t('deleteListConfirm') }}</span>
            <button @click="confirmDelete = false">{{ t('keep') }}</button>
            <button class="danger" @click="removeList">{{ t('delete') }}</button>
          </div>
        </section>
      </Transition>

      <UiListFilters v-if="showFilters" />

      <div class="places">
        <UiPlaceRow v-for="p in pl.shownPlaces.value" :key="p.id" :p="p" :active="pl.placeId.value === p.id" />
        <p v-if="list.places.length && !pl.shownPlaces.value.length" class="nomatch slip">{{ t('noMatchesList') }}</p>
        <div v-if="!list.places.length" class="empty">
          <p class="slip">{{ list.source?.pending ? t('googlePendingFortune') : pl.canEdit.value ? t('emptyMineFortune') : t('emptyPicks') }}</p>
          <span v-if="list.source?.pending">{{ t('googlePending') }}</span>
          <span v-else-if="pl.canEdit.value">{{ t('emptyMine') }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.list-detail { display: flex; flex-direction: column; }
.scroll { flex: 1; min-height: 0; overflow: hidden auto; }
.head { padding: 16px 20px 16px; color: var(--brand-ink); }
.back {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin: 0 0 10px -8px;
  padding: 5px 9px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: rgba(246, 234, 211, 0.75);
  font-size: 13px;
  font-weight: 600;
}
.back:hover { background: rgba(246, 234, 211, 0.1); color: var(--brand-ink); }
.badges { display: flex; flex-wrap: wrap; gap: 5px; }
.b {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 9px;
  border-radius: 99px;
  background: rgba(246, 234, 211, 0.12);
  font-size: 11px;
  font-weight: 700;
}
.b.gold { background: var(--gold); color: var(--on-accent); }
.title-row { display: flex; align-items: center; gap: 12px; margin-top: 10px; }
.titles { flex: 1; min-width: 0; }
h1 { margin: 0; font-family: var(--serif); font-size: 30px; font-weight: 700; line-height: 1.05; letter-spacing: -0.02em; }
.by { margin: 6px 0 0; font-size: 12.5px; opacity: 0.75; }
.preview-btn { padding: 0; border: 0; background: transparent; border-radius: 12px; transition: transform 0.2s; }
.preview-btn:hover { transform: rotate(-3deg) scale(1.04); }
.desc { margin: 10px 0 0; font-size: 14px; line-height: 1.5; opacity: 0.9; }
.sync { display: flex; align-items: center; gap: 7px; margin: 10px 0 0; font-size: 12.5px; opacity: 0.85; }
.sync.bad { color: #ffb3a8; }
.sync .g { color: #fffdf4; flex-shrink: 0; }
.sync button { display: grid; padding: 4px; border: 0; border-radius: 6px; background: rgba(246, 234, 211, 0.12); color: var(--brand-ink); }
.acts { display: flex; gap: 6px; margin-top: 14px; }
.a {
  flex: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 11px 10px;
  border-radius: 12px;
  border: 1px solid rgba(246, 234, 211, 0.25);
  background: transparent;
  color: var(--brand-ink);
  font-size: 13.5px;
  font-weight: 700;
}
.a:hover { background: rgba(246, 234, 211, 0.08); }
.a.add { background: var(--gold); border-color: var(--gold); color: var(--on-accent); }
.a.icon { flex: 0 0 46px; font-size: 18px; }
.a.icon.on { background: rgba(246, 234, 211, 0.16); }

.settings { display: grid; gap: 12px; padding: 16px 20px; background: var(--bg-2); border-bottom: 1px solid var(--line); }
.slip-box {
  display: grid;
  gap: 6px;
  padding: 12px 14px;
  border-radius: 14px;
  background: color-mix(in srgb, var(--gold) 16%, var(--bg));
  border: 1.5px dashed var(--gold-d);
}
.slip-box b { display: inline-flex; align-items: center; gap: 6px; font-size: 13.5px; }
.slip-box small { font-size: 12px; color: var(--ink-2); line-height: 1.4; }
label { display: grid; gap: 5px; }
label > span { font-size: 11px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: var(--ink-3); }
input, textarea {
  width: 100%;
  min-width: 0;
  padding: 10px 12px;
  border-radius: 11px;
  border: 1.5px solid var(--line-2);
  background: var(--bg);
  outline: none;
  font-size: 14px;
  resize: vertical;
}
input:focus, textarea:focus { border-color: var(--gold-d); }
.row { display: flex; gap: 6px; align-items: center; }
.row.wrap { flex-wrap: wrap; }
.row button, .danger-soft, .confirm button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 9px 12px;
  border-radius: 10px;
  border: 1px solid var(--line-2);
  background: var(--bg);
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
}
.row button:disabled { opacity: 0.45; }
.switch { display: flex; align-items: center; gap: 12px; padding: 0; border: 0; background: transparent; text-align: left; }
.sw { flex: 1; display: grid; gap: 2px; }
.sw b { display: inline-flex; align-items: center; gap: 5px; font-size: 14px; }
.sw small { font-size: 12px; color: var(--ink-2); }
.track { position: relative; width: 38px; height: 23px; flex-shrink: 0; border-radius: 99px; background: var(--line-2); transition: background 0.25s; }
.knob { position: absolute; top: 3px; left: 3px; width: 17px; height: 17px; border-radius: 50%; background: #fff; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.3); transition: transform 0.3s cubic-bezier(0.3, 1.4, 0.5, 1); }
.switch[aria-checked='true'] .track { background: var(--pist); }
.switch[aria-checked='true'] .knob { transform: translateX(15px); }
.save { display: inline-flex; align-items: center; justify-content: center; gap: 6px; padding: 11px; border: 0; border-radius: 12px; background: var(--brand); color: var(--brand-ink); font-weight: 700; }
.boxed { display: grid; gap: 8px; padding: 12px; border-radius: 14px; background: var(--bg); border: 1px solid var(--line); }
.bt { display: inline-flex; align-items: center; gap: 6px; font-size: 13.5px; }
.g { color: #ea4335; }
.src { font-size: 11.5px; color: var(--link); word-break: break-all; }
.danger-soft { color: var(--fortune); }
.confirm { display: flex; align-items: center; gap: 6px; padding: 8px 8px 8px 12px; border-radius: 12px; background: color-mix(in srgb, var(--fortune) 10%, transparent); font-size: 13px; font-weight: 600; }
.confirm span { flex: 1; }
.confirm .danger { border: 0; background: var(--fortune); color: #fff; }
.places { padding: 6px 10px 24px; }
.nomatch { display: block; width: fit-content; margin: 26px auto; padding: 9px 26px; font-size: 15px; rotate: -2deg; }

.fold-enter-active, .fold-leave-active { transition: opacity 0.25s, transform 0.3s; }
.fold-enter-from, .fold-leave-to { opacity: 0; transform: translateY(-8px); }
</style>
