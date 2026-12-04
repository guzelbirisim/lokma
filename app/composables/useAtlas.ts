// Shared state for the whole page: the restaurant data, the filters, what the map shows and what is selected.
import { createSharedComposable, refDebounced, useLocalStorage } from '@vueuse/core'
import MiniSearch from 'minisearch'

export type Distinction = '3' | '2' | '1' | 'bib' | 'sel'
export type Basemap = 'night' | 'day' | 'satellite'
export type SortMode = 'best' | 'near' | 'az'
export type ListMode = 'all' | 'saved' | 'visited' | 'mine'

export interface Restaurant {
  id: string
  n: string // name
  la: number
  lo: number
  d: Distinction
  c: string // city
  r: string // region
  k: string // country slug
  cu: string[] // cuisines
  p: number // price category 1 to 4, 0 when unknown
  a: string // street address
  u: string // path on guide.michelin.com
  w?: string // website
  ph?: string
  ch?: string // chef
  y?: number // guide year
  nw?: 1 // newly added to the selection
  im?: string // photo file name on the guide's image service
  t?: string[] // theme tags
}

interface Dataset {
  fetchedAt: string
  countries: Record<string, string>
  countryCodes: Record<string, string>
  tags: Record<string, string>
  i18n: { tr: { cuisines: Record<string, string>, tags: Record<string, string> } }
  restaurants: Restaurant[]
}

export const DISTINCTIONS: { key: Distinction, label: string, short: string, color: string, rank: number }[] = [
  { key: '3', label: 'Three Stars', short: '3 Stars', color: '#d9a21b', rank: 4 },
  { key: '2', label: 'Two Stars', short: '2 Stars', color: '#e2702a', rank: 3 },
  { key: '1', label: 'One Star', short: '1 Star', color: '#b3262e', rank: 2 },
  { key: 'bib', label: 'Bib Gourmand', short: 'Bib Gourmand', color: '#c14f7e', rank: 1 },
  { key: 'sel', label: 'Selected', short: 'Selected', color: '#8e7f73', rank: 0 },
]
export const distinctionOf = (d: Distinction) => DISTINCTIONS.find(x => x.key === d)!
export const rankOf = (d: Distinction) => distinctionOf(d).rank

export const TAG_ICONS: Record<string, string> = {
  'inspectors-favorite': 'ph:medal-fill',
  'worth-queueing-for': 'ph:users-three-fill',
  'iconic': 'ph:crown-simple-fill',
  'trending': 'ph:trend-up-bold',
  'date-night': 'ph:heart-fill',
  'eat-like-a-local': 'ph:house-line-fill',
  'chefs-table': 'ph:chef-hat-fill',
  'farm-to-table': 'ph:plant-fill',
  'outdoor-dining': 'ph:sun-fill',
  'family-friendly': 'ph:baby-fill',
  'groups': 'ph:users-fill',
  'solo-dining': 'ph:user-fill',
}

/** Lowercase, without accents, Turkish dotless i folded, so "kofte" finds "Köfte". */
export function fold(s: string) {
  return s.toLocaleLowerCase('en').replace(/ı/g, 'i').normalize('NFD').replace(/[̀-ͯ]/g, '')
}

export const michelinUrl = (r: Restaurant) => `https://guide.michelin.com${r.u}`
const placeQuery = (r: Restaurant) => encodeURIComponent(`${r.n}, ${r.a}`)
export const googleMapsUrl = (r: Restaurant) => `https://www.google.com/maps/search/?api=1&query=${placeQuery(r)}`
export const directionsUrl = (r: Restaurant) => `https://www.google.com/maps/dir/?api=1&destination=${placeQuery(r)}`
export const appleMapsUrl = (r: Restaurant) => `https://maps.apple.com/?q=${encodeURIComponent(r.n)}&ll=${r.la},${r.lo}`
export const photoUrl = (r: Restaurant, w: number, h: number) =>
  r.im ? `https://prod-pics.guide.michelin.com/api/public/content/${r.im}?format=webp&w=${w}&h=${h}` : ''

export function priceLabel(r: Restaurant) {
  return ['', 'On a budget', 'A moderate spend', 'Special occasion', 'Spare no expense'][r.p] ?? ''
}

export function distanceKm(from: [number, number] | null, r: Restaurant) {
  if (!from) return null
  const rad = Math.PI / 180
  const dLat = (r.la - from[1]) * rad
  const dLng = (r.lo - from[0]) * rad
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(from[1] * rad) * Math.cos(r.la * rad) * Math.sin(dLng / 2) ** 2
  return 6371 * 2 * Math.asin(Math.sqrt(a))
}
export function formatKm(km: number | null) {
  if (km === null) return ''
  return km < 1 ? `${Math.round(km * 1000)} m` : km < 20 ? `${km.toFixed(1)} km` : `${Math.round(km).toLocaleString('en')} km`
}

// Distinctions in both languages, so "izmir 2 yıldız" or "bib istanbul" find what they mean.
const DISTINCTION_WORDS: Record<Distinction, string> = {
  3: '3 yıldız üç yıldız three stars 3 stars',
  2: '2 yıldız iki yıldız two stars 2 stars',
  1: '1 yıldız bir yıldız one star 1 star',
  bib: 'bib gourmand',
  sel: 'seçkin selected',
}

// Search: MiniSearch over names, places, cuisines (English and Turkish), chefs and addresses.
// Built on the first search, not at load, so a visit without searching does not pay for it.
interface SearchDoc { id: string, n: string, place: string, cu: string, ch: string, a: string, d: string }
let searchDocs: SearchDoc[] = []
let haystacks: string[] | null = null
let mini: MiniSearch<SearchDoc> | null = null
const scoreCache = new Map<string, Map<string, number>>()

function searchScores(q: string) {
  const key = fold(q.trim())
  const cached = scoreCache.get(key)
  if (cached) return cached
  if (!mini) {
    mini = new MiniSearch<SearchDoc>({
      fields: ['n', 'place', 'cu', 'ch', 'a', 'd'],
      processTerm: term => fold(term),
      searchOptions: {
        boost: { n: 4, ch: 2, place: 1.5 },
        prefix: true,
        fuzzy: term => (term.length > 3 ? 0.2 : false),
        combineWith: 'AND',
      },
    })
    mini.addAll(searchDocs)
  }
  const scores = new Map(mini.search(key).map(hit => [String(hit.id), hit.score]))
  // Words run together in names ("RüstemPaşa") do not split into tokens, so plain substring matches count too.
  haystacks ??= searchDocs.map(doc => fold(`${doc.n} ${doc.place} ${doc.cu} ${doc.ch} ${doc.a} ${doc.d}`))
  const terms = key.split(/\s+/).filter(Boolean)
  for (let i = 0; i < searchDocs.length; i++) {
    const id = searchDocs[i]!.id
    if (!scores.has(id) && terms.every(t => haystacks![i]!.includes(t))) scores.set(id, fold(searchDocs[i]!.n).includes(terms[0]!) ? 2 : 1)
  }
  if (scoreCache.size > 50) scoreCache.clear()
  scoreCache.set(key, scores)
  return scores
}

function useAtlasState() {
  const data = useState<Dataset | null>('data', () => null)
  const loading = useState('loading', () => true)
  const ready = useState('ready', () => false)
  const enabled = useState<Distinction[]>('enabled', () => ['3', '2', '1', 'bib', 'sel'])
  const onlyNew = useState('onlyNew', () => false)
  const country = useState<string>('country', () => '')
  const prices = useState<number[]>('prices', () => [])
  const cuisine = useState<string>('cuisine', () => '')
  const tags = useState<string[]>('tags', () => [])
  const query = useState('query', () => '')
  // The search runs a moment after typing stops, so phones do not search on every keystroke.
  const searchQuery = refDebounced(query, 160)
  const sort = useState<SortMode>('sort', () => 'best')
  const listMode = useState<ListMode>('listMode', () => 'all')
  const selectedId = useState<string | null>('selected', () => null)
  // The restaurant under the pointer in the list, highlighted on the map.
  const hoverId = useState<string | null>('hover', () => null)
  const userPos = useState<[number, number] | null>('userPos', () => null)
  // The map's current view as [west, south, east, north], set by the map. West is past east across the date line.
  const viewBounds = useState<[number, number, number, number] | null>('viewBounds', () => null)
  // A request for the map to move: a restaurant, the bounds of a set of them, or a point.
  const flyRequest = useState<{ id?: string, ids?: string[], point?: [number, number], points?: [number, number][], at: number } | null>('fly', () => null)
  // The open place from the visitor's own list, and the place being added or edited (see usePlaces).
  const placeId = useState<string | null>('placeId', () => null)
  const placeDraft = useState<unknown>('placeDraft', () => null)

  // Kept in the browser between visits.
  const savedIds = useLocalStorage<string[]>('atlas:saved', [])
  const visitedIds = useLocalStorage<string[]>('atlas:visited', [])
  const basemap = useLocalStorage<Basemap>('atlas:map-style', 'day')
  const saved = computed(() => new Set(savedIds.value))
  const visited = computed(() => new Set(visitedIds.value))

  async function load() {
    if (data.value) return
    const res = await $fetch<Dataset>('/data/restaurants.json')
    // Search finds English and Turkish names for cuisines and countries alike.
    const trCuisine = res.i18n?.tr?.cuisines ?? {}
    const trRegions = new Intl.DisplayNames(['tr'], { type: 'region' })
    const trCountry: Record<string, string> = {}
    for (const [slug, code] of Object.entries(res.countryCodes ?? {})) {
      try { trCountry[slug] = trRegions.of(code) ?? '' }
      catch { trCountry[slug] = '' }
    }
    searchDocs = res.restaurants.map(r => ({
      id: r.id,
      n: r.n,
      place: [r.c, r.r, res.countries[r.k] ?? '', trCountry[r.k] ?? ''].join(' '),
      cu: [...r.cu, ...r.cu.map(c => trCuisine[c] ?? '')].join(' '),
      ch: r.ch ?? '',
      a: r.a,
      d: DISTINCTION_WORDS[r.d],
    }))
    mini = null
    haystacks = null
    scoreCache.clear()
    data.value = markRaw(res)
    loading.value = false
  }

  const all = computed(() => data.value?.restaurants ?? [])
  const byId = computed(() => new Map(all.value.map(r => [r.id, r])))
  const indexOf = computed(() => new Map(all.value.map((r, i) => [r.id, i])))
  const selected = computed(() => (selectedId.value && byId.value.get(selectedId.value)) || null)

  const countries = computed(() => {
    if (!data.value) return []
    const counts = new Map<string, number>()
    for (const r of all.value) counts.set(r.k, (counts.get(r.k) ?? 0) + 1)
    return [...counts].map(([slug, count]) => ({ slug, name: data.value!.countries[slug] ?? slug, count }))
      .sort((a, b) => a.name.localeCompare(b.name))
  })

  const cuisines = computed(() => {
    const counts = new Map<string, number>()
    for (const r of all.value) {
      if (country.value && r.k !== country.value) continue
      for (const c of r.cu) counts.set(c, (counts.get(c) ?? 0) + 1)
    }
    return [...counts].sort((a, b) => b[1] - a[1]).map(([name, count]) => ({ name, count }))
  })

  const tagList = computed(() => {
    const names = data.value?.tags ?? {}
    return Object.keys(TAG_ICONS).filter(slug => names[slug])
      .map(slug => ({ slug, name: names[slug]!.replace('Inspectors', 'Inspectors’'), icon: TAG_ICONS[slug]! }))
  })

  const extraFilterCount = computed(() =>
    (country.value ? 1 : 0) + (cuisine.value ? 1 : 0) + (prices.value.length ? 1 : 0) + tags.value.length)

  const filtersActive = computed(() =>
    enabled.value.length < 5 || onlyNew.value || extraFilterCount.value > 0 || !!query.value.trim() || listMode.value === 'saved' || listMode.value === 'visited')

  /** All restaurants that pass every filter except the distinction chips, so each chip can show its count. */
  const filterPass = computed(() => {
    const list = all.value
    const price = new Set(prices.value)
    const q = searchQuery.value.trim()
    const hits = q ? searchScores(q) : null
    const out: Restaurant[] = []
    for (let i = 0; i < list.length; i++) {
      const r = list[i]!
      if (onlyNew.value && !r.nw) continue
      if (country.value && r.k !== country.value) continue
      if (price.size && !price.has(r.p)) continue
      if (cuisine.value && !r.cu.includes(cuisine.value)) continue
      if (tags.value.length && !tags.value.every(t => r.t?.includes(t))) continue
      if (listMode.value === 'saved' && !saved.value.has(r.id)) continue
      if (listMode.value === 'visited' && !visited.value.has(r.id)) continue
      if (hits && !hits.has(r.id)) continue
      out.push(r)
    }
    return out
  })

  /** Every restaurant that passes the filters and the search, wherever it is. */
  const filtered = computed(() => {
    const on = new Set(enabled.value)
    return filterPass.value.filter(r => on.has(r.d))
  })

  const counts = computed(() => {
    const c: Record<Distinction, number> = { 3: 0, 2: 0, 1: 0, bib: 0, sel: 0 }
    for (const r of filterPass.value) c[r.d]++
    return c
  })

  function inside(r: Restaurant) {
    const b = viewBounds.value
    if (!b) return true
    const [w, s, e, n] = b
    if (r.la < s || r.la > n) return false
    return w <= e ? r.lo >= w && r.lo <= e : r.lo >= w || r.lo <= e
  }

  function sortList(list: Restaurant[], q = '') {
    // While searching, the best matches come first.
    const scores = q ? searchScores(q) : null
    const near = sort.value === 'near' && userPos.value
    const dist = new Map<string, number>()
    if (near) for (const r of list) dist.set(r.id, distanceKm(userPos.value, r)!)
    return [...list].sort((a, b) => {
      if (scores) {
        const d = (scores.get(b.id) ?? 0) - (scores.get(a.id) ?? 0)
        if (Math.abs(d) > 0.01) return d
      }
      if (near) return dist.get(a.id)! - dist.get(b.id)!
      if (sort.value === 'az') return a.n.localeCompare(b.n)
      return rankOf(b.d) - rankOf(a.d) || (b.nw ?? 0) - (a.nw ?? 0) || a.n.localeCompare(b.n)
    })
  }

  // Any filter (beyond the defaults) is on.
  const filtering = computed(() => enabled.value.length < 5 || onlyNew.value || extraFilterCount.value > 0)
  // Searching, filtering, or a personal list shows every match worldwide; otherwise the list follows the map.
  const listsEverywhere = computed(() => !!query.value.trim() || filtering.value || listMode.value === 'saved' || listMode.value === 'visited')
  const listed = computed(() => {
    if (listsEverywhere.value) return sortList(filtered.value, searchQuery.value.trim())
    return sortList(filtered.value.filter(inside))
  })

  function select(id: string | null, fly = true) {
    if (id) {
      placeId.value = null
      placeDraft.value = null
    }
    selectedId.value = id
    if (id && fly) flyRequest.value = { id, at: Date.now() }
    const url = new URL(location.href)
    if (id) url.searchParams.set('r', id)
    else url.searchParams.delete('r')
    history.replaceState(null, '', url)
  }

  function flyToPoint(point: [number, number]) {
    flyRequest.value = { point, at: Date.now() }
  }

  /** Frames a set of [lng, lat] points, such as the places of a list. */
  function flyToPoints(points: [number, number][]) {
    if (points.length === 1) flyToPoint(points[0]!)
    else if (points.length) flyRequest.value = { points, at: Date.now() }
  }

  function flyToSet(list: Restaurant[]) {
    if (list.length) flyRequest.value = { ids: list.map(r => r.id), at: Date.now() }
  }

  /** Opens a random restaurant from the list, or from all matches when the view is empty. */
  function surprise() {
    const pool = listed.value.length ? listed.value : filtered.value
    if (!pool.length) return null
    const pick = pool[Math.floor(Math.random() * pool.length)]!
    select(pick.id)
    return pick
  }

  /** The closest other restaurants to one, best distinctions breaking ties. */
  function nearby(r: Restaurant, count = 6) {
    const out: { r: Restaurant, km: number }[] = []
    for (const o of all.value) {
      if (o.id === r.id || Math.abs(o.la - r.la) > 0.5 || Math.abs(o.lo - r.lo) > 0.7) continue
      out.push({ r: o, km: distanceKm([r.lo, r.la], o)! })
    }
    return out.sort((a, b) => a.km - b.km).slice(0, count)
  }

  function toggleIn(list: Ref<string[]>, id: string) {
    list.value = list.value.includes(id) ? list.value.filter(x => x !== id) : [...list.value, id]
  }

  function resetFilters() {
    enabled.value = ['3', '2', '1', 'bib', 'sel']
    onlyNew.value = false
    country.value = ''
    prices.value = []
    cuisine.value = ''
    tags.value = []
    query.value = ''
    listMode.value = 'all'
  }

  return {
    data, loading, ready, load, hoverId, nearby, all, byId, indexOf, selected, selectedId, countries, cuisines, tagList,
    enabled, onlyNew, country, prices, cuisine, tags, query, sort, listMode, filtered, counts, listed, listsEverywhere,
    viewBounds, userPos, filtersActive, filtering, inside, extraFilterCount, flyRequest, select, flyToSet, flyToPoint, flyToPoints, surprise, resetFilters,
    savedIds, visitedIds, saved, visited, basemap,
    toggleSaved: (id: string) => toggleIn(savedIds, id),
    toggleVisited: (id: string) => toggleIn(visitedIds, id),
  }
}

// One shared instance for the whole app: the heavy computed values (filtering 20,000 restaurants, list
// filters, guide matching) run once, not once per component that uses them.
export const useAtlas = createSharedComposable(useAtlasState)
