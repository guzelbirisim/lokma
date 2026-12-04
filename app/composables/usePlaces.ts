// Lists of places anyone can make and share, kept on the server.
// No accounts: creating a list hands this browser an edit token. The edit link carries the token
// (after #, so it never reaches a server) to edit from another device. The share link has no token.
import { createSharedComposable, useLocalStorage } from '@vueuse/core'
import { distanceKm, type Restaurant } from './useAtlas'

export interface MyPlace {
  id: string
  name: string
  lat: number
  lng: number
  cat: PlaceCategory
  note: string
  rating: number // 0 when not rated, otherwise 1 to 5
  address: string
  createdAt: string
  updatedAt?: string
  src?: 'google' // kept in step with a linked Google Maps list
  url?: string // the place's own Google Maps page, for places from Google
}
export type PlaceDraft = Omit<MyPlace, 'id' | 'createdAt' | 'updatedAt' | 'lat' | 'lng' | 'src' | 'url'> & { id?: string, lat: number | null, lng: number | null }

export interface PlaceList {
  id: string
  title: string
  description: string
  author: string
  published: boolean
  pinned: boolean
  createdAt: string
  updatedAt: string
  places: MyPlace[]
  source?: { kind: 'google', listId: string, url: string, owner: string, syncedAt: string, error?: string, pending?: boolean }
}
export interface ListSummary {
  id: string
  title: string
  author: string
  pinned: boolean
  count: number
  updatedAt: string
  preview: { lat: number, lng: number }[]
  google: boolean
}
interface OwnedList { id: string, token: string, title: string }

export type ListSort = 'newest' | 'nearest' | 'name' | 'rating'
export type PlaceCategory = 'food' | 'kebab' | 'cafe' | 'bakery' | 'sweet' | 'bar' | 'street' | 'other'
export const PLACE_CATEGORIES: { key: PlaceCategory, icon: string }[] = [
  { key: 'food', icon: 'bowl-food-fill' },
  { key: 'kebab', icon: 'fire-fill' },
  { key: 'street', icon: 'hamburger-fill' },
  { key: 'cafe', icon: 'coffee-fill' },
  { key: 'bakery', icon: 'bread-fill' },
  { key: 'sweet', icon: 'ice-cream-fill' },
  { key: 'bar', icon: 'martini-fill' },
  { key: 'other', icon: 'map-pin-fill' },
]
export const PLACE_COLOR = '#4e7d4a'
export const placeIcon = (cat: PlaceCategory) => `ph:${PLACE_CATEGORIES.find(c => c.key === cat)?.icon ?? 'map-pin-fill'}`

export const placeMapsUrl = (p: MyPlace) => p.url || `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`
export const placeDirectionsUrl = (p: MyPlace) => `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`
export const placeAppleUrl = (p: MyPlace) => `https://maps.apple.com/?q=${encodeURIComponent(p.name)}&ll=${p.lat},${p.lng}`

export interface GeoResult { name: string, detail: string, lat: number, lng: number }

// ── Helpers for the list filters ──

const foldText = (s: string) => s.toLocaleLowerCase('tr').replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '')

/**
 * The city in an address. Turkish addresses end "…, 41050 İzmit/Kocaeli": the part after the slash is the province.
 * Without a slash, the last part (minus the postcode) is used. Returns '' when nothing usable is there.
 */
export function cityFromAddress(address: string) {
  const parts = address.split(',').map(x => x.trim()).filter(Boolean)
  if (!parts.length) return ''
  let last = parts[parts.length - 1]!.replace(/^\d{4,6}\s*/, '')
  const slash = last.lastIndexOf('/')
  if (slash >= 0 && /[A-Za-zÇĞİÖŞÜçğıöşü]{3}/.test(last.slice(slash + 1))) last = last.slice(slash + 1)
  last = last.replace(/[\u0307]/g, '').replace(/\s+Merkez$/i, '').trim()
  if (!last || /^\d|no[:.]/i.test(last) || last.length > 30) return ''
  return last.charAt(0).toLocaleUpperCase('tr') + last.slice(1)
}

// Turkey's 81 provinces, folded, to tell a province from a district in an address.
const PROVINCES = new Set(['adana', 'adiyaman', 'afyonkarahisar', 'agri', 'aksaray', 'amasya', 'ankara', 'antalya', 'ardahan', 'artvin', 'aydin', 'balikesir', 'bartin', 'batman', 'bayburt', 'bilecik', 'bingol', 'bitlis', 'bolu', 'burdur', 'bursa', 'canakkale', 'cankiri', 'corum', 'denizli', 'diyarbakir', 'duzce', 'edirne', 'elazig', 'erzincan', 'erzurum', 'eskisehir', 'gaziantep', 'giresun', 'gumushane', 'hakkari', 'hatay', 'igdir', 'isparta', 'istanbul', 'izmir', 'kahramanmaras', 'karabuk', 'karaman', 'kars', 'kastamonu', 'kayseri', 'kilis', 'kirikkale', 'kirklareli', 'kirsehir', 'kocaeli', 'konya', 'kutahya', 'malatya', 'manisa', 'mardin', 'mersin', 'mugla', 'mus', 'nevsehir', 'nigde', 'ordu', 'osmaniye', 'rize', 'sakarya', 'samsun', 'sanliurfa', 'siirt', 'sinop', 'sirnak', 'sivas', 'tekirdag', 'tokat', 'trabzon', 'tunceli', 'usak', 'van', 'yalova', 'yozgat', 'zonguldak'])

/** Similar enough names: one contains the other's first real word. */
function namesMatch(a: string, b: string) {
  const words = (s: string) => foldText(s).split(/[^a-z0-9]+/).filter(w => w.length > 3)
  const [wa, wb] = [words(a), words(b)]
  if (!wa.length || !wb.length) return false
  const fa = foldText(a)
  const fb = foldText(b)
  return fb.includes(wa[0]!) || fa.includes(wb[0]!)
}

// Guide restaurants bucketed by 0.01° cells, built once, so matching a list is quick.
let gridFor: Restaurant[] | null = null
let gridCache = new Map<string, Restaurant[]>()
function guideGrid(all: Restaurant[]) {
  if (gridFor === all) return gridCache
  gridCache = new Map()
  for (const r of all) {
    const key = `${Math.floor(r.la * 100)}:${Math.floor(r.lo * 100)}`
    const cell = gridCache.get(key)
    if (cell) cell.push(r)
    else gridCache.set(key, [r])
  }
  gridFor = all
  return gridCache
}

const newId = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

function usePlacesState() {
  const directory = useState<ListSummary[]>('listDirectory', () => [])
  const activeList = useState<PlaceList | null>('activeList', () => null)
  const canEdit = useState('listCanEdit', () => false)
  // Whether the open list is shown in the panel. The pinned list is on the map from the start without being opened.
  const listOpen = useState('listOpen', () => false)
  const isAdmin = useState('listAdmin', () => false)
  const saving = useState('placesSaving', () => false)
  // Lists this browser can edit, with their tokens.
  const owned = useLocalStorage<OwnedList[]>('lokma:my-lists', [])
  const adminKey = useLocalStorage('lokma:admin-key', '')
  // Places saved in this browser before lists existed; they go into the first list made here.
  const legacy = useLocalStorage<MyPlace[]>('atlas:my-places', [])
  // Shared with useAtlas, which clears them when a restaurant is opened.
  const placeId = useState<string | null>('placeId', () => null)
  const draft = useState<PlaceDraft | null>('placeDraft', () => null)
  const atlas = useAtlas()

  const places = computed(() => activeList.value?.places ?? [])

  // ── Facts about each place in the open list, used by the filters ──

  /** The city of each place, read from its address; places without one take their nearest neighbour's. */
  const placeCity = computed(() => {
    const out = new Map<string, string>()
    const known: MyPlace[] = []
    for (const p of places.value) {
      const city = cityFromAddress(p.address)
      if (city && PROVINCES.has(foldText(city))) { out.set(p.id, city); known.push(p) }
    }
    // A district ("Kadıköy") or no address at all: take the province of the nearest place that has one.
    for (const p of places.value) {
      if (out.has(p.id)) continue
      const own = cityFromAddress(p.address)
      let best: MyPlace | null = null
      let bestKm = 25
      for (const k of known) {
        const km = distanceKm([p.lng, p.lat], { la: k.lat, lo: k.lng } as Restaurant)!
        if (km < bestKm) { best = k; bestKm = km }
      }
      if (best) out.set(p.id, out.get(best.id)!)
      else if (own) out.set(p.id, own)
    }
    return out
  })

  /** Places that are also in the MICHELIN Guide: a guide restaurant within ~150 m with a similar name. */
  const guideMatch = computed(() => {
    const out = new Map<string, Restaurant>()
    const all = atlas.all.value
    if (!all.length || !places.value.length) return out
    const grid = guideGrid(all)
    for (const p of places.value) {
      const near = [] as Restaurant[]
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) near.push(...(grid.get(`${Math.floor(p.lat * 100) + dx}:${Math.floor(p.lng * 100) + dy}`) ?? []))
      let best: Restaurant | null = null
      let bestKm = 0.15
      for (const r of near) {
        const km = distanceKm([p.lng, p.lat], r)!
        if (km < bestKm && (km < 0.04 || namesMatch(p.name, r.n))) { best = r; bestKm = km }
      }
      if (best) out.set(p.id, best)
    }
    return out
  })

  // ── Filters inside the open list. The pane and the map both show `shownPlaces`. ──
  const emptyFilter = (sort: ListSort = 'newest') => ({
    q: '', cats: [] as PlaceCategory[], cities: [] as string[], minRating: 0, withNote: false,
    inView: false, guideOnly: false, radius: 0, sort,
  })
  const listFilter = useState('listFilter', () => emptyFilter())
  const filterActive = computed(() => {
    const f = listFilter.value
    return !!f.q.trim() || f.cats.length > 0 || f.cities.length > 0 || f.minRating > 0 || f.withNote || f.inView || f.guideOnly || f.radius > 0
  })

  function insideView(p: MyPlace) {
    const b = atlas.viewBounds.value
    if (!b) return true
    const [w, s, e, n] = b
    if (p.lat < s || p.lat > n) return false
    return w <= e ? p.lng >= w && p.lng <= e : p.lng >= w || p.lng <= e
  }

  const shownPlaces = computed(() => {
    const f = listFilter.value
    const terms = f.q.trim().toLocaleLowerCase('tr').split(/\s+/).filter(Boolean).map(foldText)
    const cats = new Set(f.cats)
    const cities = new Set(f.cities)
    const at = atlas.userPos.value
    const dist = (p: MyPlace) => (at ? distanceKm(at, { la: p.lat, lo: p.lng } as Restaurant)! : 0)
    const out = places.value.filter((p) => {
      if (cats.size && !cats.has(p.cat)) return false
      if (cities.size && !cities.has(placeCity.value.get(p.id) ?? '')) return false
      if (f.minRating && p.rating < f.minRating) return false
      if (f.withNote && !p.note.trim()) return false
      if (f.guideOnly && !guideMatch.value.has(p.id)) return false
      if (f.radius && at && dist(p) > f.radius) return false
      if (f.inView && !insideView(p)) return false
      if (terms.length) {
        const hay = foldText(`${p.name} ${p.note} ${p.address} ${placeCity.value.get(p.id) ?? ''}`)
        if (!terms.every(t => hay.includes(t))) return false
      }
      return true
    })
    const by: Record<ListSort, (a: MyPlace, b: MyPlace) => number> = {
      newest: (a, b) => b.createdAt.localeCompare(a.createdAt),
      nearest: (a, b) => dist(a) - dist(b),
      name: (a, b) => a.name.localeCompare(b.name, 'tr'),
      rating: (a, b) => b.rating - a.rating || a.name.localeCompare(b.name, 'tr'),
    }
    return out.sort(by[f.sort])
  })

  /** Counts for the filter menus: categories and cities in the list, most common first. */
  const categoryCounts = computed(() => {
    const c = new Map<PlaceCategory, number>()
    for (const p of places.value) c.set(p.cat, (c.get(p.cat) ?? 0) + 1)
    return c
  })
  const cityCounts = computed(() => {
    const c = new Map<string, number>()
    for (const city of placeCity.value.values()) c.set(city, (c.get(city) ?? 0) + 1)
    return [...c].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'tr')).map(([name, count]) => ({ name, count }))
  })

  function resetListFilter() {
    listFilter.value = emptyFilter(listFilter.value.sort)
  }

  const selectedPlace = computed(() => places.value.find(p => p.id === placeId.value) ?? null)
  const cardOpen = computed(() => !!selectedPlace.value || !!draft.value)
  const myLists = computed(() => owned.value)

  function headersFor(listId?: string) {
    const h: Record<string, string> = {}
    const token = listId && owned.value.find(o => o.id === listId)?.token
    if (token) h['x-lokma-token'] = token
    if (adminKey.value) h['x-lokma-key'] = adminKey.value
    return h
  }

  async function checkToken(id: string, token: string) {
    try {
      const res = await $fetch<{ canEdit: boolean }>(`/api/lists/${id}`, { headers: { 'x-lokma-token': token } })
      return res.canEdit
    }
    catch { return false }
  }

  function remember(id: string, token: string, title: string) {
    owned.value = [...owned.value.filter(o => o.id !== id), { id, token, title }]
  }
  function rememberTitle(list: PlaceList) {
    if (owned.value.some(o => o.id === list.id)) owned.value = owned.value.map(o => (o.id === list.id ? { ...o, title: list.title } : o))
  }

  function setUrl(listId: string | null) {
    const url = new URL(location.href)
    if (listId) url.searchParams.set('list', listId)
    else url.searchParams.delete('list')
    url.hash = ''
    history.replaceState(null, '', url)
  }

  async function loadDirectory() {
    const res = await $fetch<{ lists: ListSummary[] }>('/api/lists')
    directory.value = res.lists
  }

  /** Opens a list: shows its places on the map and, when this browser holds its token, allows editing. */
  async function openList(id: string, { fly = true, updateUrl = true, show = true } = {}) {
    const res = await $fetch<{ list: PlaceList, canEdit: boolean }>(`/api/lists/${id}`, { headers: headersFor(id) })
    if (activeList.value?.id !== res.list.id) resetListFilter()
    activeList.value = res.list
    canEdit.value = res.canEdit
    listOpen.value = show
    rememberTitle(res.list)
    placeId.value = null
    draft.value = null
    if (updateUrl) setUrl(id)
    if (fly && res.list.places.length) atlas.flyToPoints(res.list.places.map(p => [p.lng, p.lat]))
    return res.list
  }

  /** Back to the directory. The pinned list goes back on the map. */
  function closeList() {
    listOpen.value = false
    placeId.value = null
    draft.value = null
    setUrl(null)
    const pinned = directory.value.find(l => l.pinned)
    if (pinned && pinned.id !== activeList.value?.id) openList(pinned.id, { fly: false, updateUrl: false, show: false }).catch(() => {})
    else if (!pinned) { activeList.value = null; canEdit.value = false }
  }

  /**
   * Startup: takes a token from an edit link (#key=…), loads the directory, and opens the linked list,
   * or else the first pinned one without moving the map.
   */
  async function init() {
    const url = new URL(location.href)
    const linked = url.searchParams.get('list')
    const key = new URLSearchParams(url.hash.slice(1)).get('key')
    if (key) {
      url.hash = ''
      history.replaceState(null, '', url)
    }
    // A key from an edit link is kept only if the server confirms it opens that list,
    // and never replaces a key this browser already has that works.
    let claimed = false
    if (linked && key) {
      const have = owned.value.find(o => o.id === linked)
      const haveWorks = have ? await checkToken(linked, have.token) : false
      if (!haveWorks && await checkToken(linked, key)) {
        remember(linked, key, '')
        claimed = true
      }
    }
    if (adminKey.value) {
      const res = await $fetch<{ admin: boolean }>('/api/auth', { method: 'POST', headers: { 'x-lokma-key': adminKey.value } }).catch(() => ({ admin: false }))
      isAdmin.value = res.admin
    }
    await loadDirectory()
    if (linked) {
      await openList(linked, { fly: false }).catch(() => setUrl(null))
      return { linked: !!activeList.value, claimed: claimed && canEdit.value }
    }
    const pinned = directory.value.find(l => l.pinned)
    if (pinned) await openList(pinned.id, { fly: false, updateUrl: false, show: false }).catch(() => {})
    return { linked: false, claimed: false }
  }

  /** Makes a new list from a shared Google Maps list link; it keeps itself up to date from Google. */
  async function createFromGoogle(url: string) {
    const res = await $fetch<{ list: PlaceList, token: string }>('/api/lists/google', {
      method: 'POST',
      headers: headersFor(),
      body: { url: url.trim() },
    })
    remember(res.list.id, res.token, res.list.title)
    activeList.value = res.list
    canEdit.value = true
    listOpen.value = true
    setUrl(res.list.id)
    if (res.list.places.length) atlas.flyToPoints(res.list.places.map(p => [p.lng, p.lat]))
    loadDirectory().catch(() => {})
    return res.list
  }

  /** Links the open list to a Google Maps list (or unlinks it with an empty url). */
  async function linkGoogle(url: string) {
    const list = activeList.value
    if (!list) return
    const res = await $fetch<{ list: PlaceList }>(`/api/lists/${list.id}/google`, { method: 'POST', headers: headersFor(list.id), body: { url: url.trim() } })
    activeList.value = res.list
    loadDirectory().catch(() => {})
  }

  async function syncNow() {
    const list = activeList.value
    if (!list) return
    const res = await $fetch<{ list: PlaceList }>(`/api/lists/${list.id}/sync`, { method: 'POST', headers: headersFor(list.id) })
    activeList.value = res.list
    if (res.list.source?.error) throw new Error(res.list.source.error)
  }

  /** Makes a new list owned by this browser and opens it. Places kept from before lists existed go into it. */
  async function createList(title: string) {
    const res = await $fetch<{ list: PlaceList, token: string }>('/api/lists', {
      method: 'POST',
      headers: headersFor(),
      body: { title: title.trim() || undefined },
    })
    remember(res.list.id, res.token, res.list.title)
    activeList.value = res.list
    canEdit.value = true
    listOpen.value = true
    setUrl(res.list.id)
    if (legacy.value.length) {
      const moved = await $fetch<{ added: number, list: PlaceList }>(`/api/lists/${res.list.id}/places/import`, {
        method: 'POST',
        headers: headersFor(res.list.id),
        body: { places: legacy.value },
      })
      activeList.value = moved.list
      legacy.value = []
    }
    loadDirectory().catch(() => {})
    return res.list
  }

  async function updateList(patch: Partial<Pick<PlaceList, 'title' | 'description' | 'author' | 'published' | 'pinned'>>) {
    const list = activeList.value
    if (!list) return
    const res = await $fetch<{ list: PlaceList }>(`/api/lists/${list.id}`, { method: 'PATCH', headers: headersFor(list.id), body: patch })
    activeList.value = res.list
    rememberTitle(res.list)
    loadDirectory().catch(() => {})
  }

  async function deleteList() {
    const list = activeList.value
    if (!list) return
    await $fetch(`/api/lists/${list.id}`, { method: 'DELETE', headers: headersFor(list.id) })
    owned.value = owned.value.filter(o => o.id !== list.id)
    activeList.value = null
    canEdit.value = false
    await loadDirectory()
    closeList()
  }

  /** Forgets a list on this browser. It stays on the site; its edit link still works. */
  function forget(id: string) {
    owned.value = owned.value.filter(o => o.id !== id)
    if (activeList.value?.id === id && !isAdmin.value) canEdit.value = false
  }

  const shareUrl = (id: string) => `${location.origin}/?list=${id}`
  const editUrl = (id: string) => {
    const token = owned.value.find(o => o.id === id)?.token
    return token ? `${location.origin}/?list=${id}#key=${token}` : ''
  }

  // ── Places in the open list ───────────────────────────────

  function selectPlace(id: string | null, fly = true) {
    draft.value = null
    if (id) atlas.select(null, false)
    placeId.value = id
    const p = places.value.find(x => x.id === id)
    if (p && fly) atlas.flyToPoint([p.lng, p.lat])
  }

  /** Opens the form for a new place, optionally already placed on the map. Needs an editable list. */
  function startNew(at?: [number, number]) {
    if (!canEdit.value) return
    atlas.select(null, false)
    placeId.value = null
    draft.value = { name: '', lat: at?.[1] ?? null, lng: at?.[0] ?? null, cat: 'food', note: '', rating: 0, address: '' }
  }

  function startEdit(p: MyPlace) {
    if (canEdit.value) draft.value = { ...p }
  }

  function cancel() {
    const editing = draft.value?.id
    draft.value = null
    if (editing) placeId.value = editing
  }

  /** Sends the draft to the server. Resolves to the saved place's id; throws when the server refuses. */
  async function save() {
    const d = draft.value
    const list = activeList.value
    if (!d || !list || d.lat === null || d.lng === null || !d.name.trim()) return null
    const id = d.id ?? newId()
    saving.value = true
    try {
      const res = await $fetch<{ list: PlaceList }>(`/api/lists/${list.id}/places/${id}`, { method: 'PUT', headers: headersFor(list.id), body: d })
      activeList.value = res.list
      draft.value = null
      placeId.value = id
      return id
    }
    finally {
      saving.value = false
    }
  }

  async function remove(id: string) {
    const list = activeList.value
    if (!list) return
    const res = await $fetch<{ list: PlaceList }>(`/api/lists/${list.id}/places/${id}`, { method: 'DELETE', headers: headersFor(list.id) })
    activeList.value = res.list
    if (placeId.value === id) placeId.value = null
  }

  function exportFile() {
    const list = activeList.value
    if (!list) return
    const blob = new Blob([JSON.stringify({ kind: 'lokma-places', version: 3, title: list.title, places: list.places }, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `lokma-${list.title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-')}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }

  /** Adds the places from an exported file to the open list. Resolves to how many were added. */
  async function importFile(file: File) {
    const list = activeList.value
    if (!list) return 0
    const parsed = JSON.parse(await file.text())
    const incoming: unknown = Array.isArray(parsed) ? parsed : parsed?.places
    if (!Array.isArray(incoming)) throw new Error('not a places file')
    const res = await $fetch<{ added: number, list: PlaceList }>(`/api/lists/${list.id}/places/import`, {
      method: 'POST',
      headers: headersFor(list.id),
      body: { places: incoming },
    })
    activeList.value = res.list
    return res.added
  }

  // ── Site admin ────────────────────────────────────────────

  async function unlockAdmin(key: string) {
    const res = await $fetch<{ admin: boolean }>('/api/auth', { method: 'POST', headers: { 'x-lokma-key': key.trim() } })
    if (!res.admin) return false
    adminKey.value = key.trim()
    isAdmin.value = true
    if (activeList.value) await openList(activeList.value.id, { fly: false })
    return true
  }

  async function lockAdmin() {
    adminKey.value = ''
    isAdmin.value = false
    if (activeList.value) await openList(activeList.value.id, { fly: false })
  }

  /** Looks up places and addresses with Photon, the OpenStreetMap search, near the current view. */
  async function geocode(q: string, near: [number, number] | null): Promise<GeoResult[]> {
    const params = new URLSearchParams({ q, limit: '6' })
    if (near) {
      params.set('lon', String(near[0]))
      params.set('lat', String(near[1]))
    }
    const res = await $fetch<{ features: { geometry: { coordinates: [number, number] }, properties: Record<string, string> }[] }>(
      `https://photon.komoot.io/api/?${params}`,
    )
    return res.features.map(({ geometry, properties: p }) => ({
      name: p.name || [p.street, p.housenumber].filter(Boolean).join(' ') || p.city || q,
      detail: [p.street && p.name ? [p.street, p.housenumber].filter(Boolean).join(' ') : '', p.district, p.city, p.country].filter(Boolean).join(', '),
      lng: geometry.coordinates[0],
      lat: geometry.coordinates[1],
    }))
  }

  return {
    directory, activeList, listOpen, places, shownPlaces, listFilter, filterActive, categoryCounts, cityCounts, placeCity, guideMatch, resetListFilter, canEdit, isAdmin, saving, myLists, placeId, draft, selectedPlace, cardOpen,
    init, loadDirectory, openList, closeList, createList, createFromGoogle, linkGoogle, syncNow, updateList, deleteList, forget, shareUrl, editUrl,
    selectPlace, startNew, startEdit, cancel, save, remove, exportFile, importFile, unlockAdmin, lockAdmin, geocode,
  }
}

// One shared instance for the whole app: the heavy computed values (filtering 20,000 restaurants, list
// filters, guide matching) run once, not once per component that uses them.
export const usePlaces = createSharedComposable(usePlacesState)
