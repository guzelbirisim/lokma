// Downloads every restaurant in the MICHELIN Guide through the guide's public search index
// and writes a compact file the map loads: public/data/restaurants.json.
// Run again (pnpm fetch-data) whenever a new selection comes out.
import { readFile, writeFile } from 'node:fs/promises'

const ENDPOINT = 'https://8nvhrd7onv-dsn.algolia.net/1/indexes/prod-restaurants-en/query'
// The same restaurants with Turkish labels, used for the cuisine and theme names in Turkish.
const ENDPOINT_TR = 'https://8nvhrd7onv-dsn.algolia.net/1/indexes/prod-restaurants-tr/query'
const HEADERS = {
  'X-Algolia-Application-Id': '8NVHRD7ONV',
  'X-Algolia-API-Key': '3222e669cf890dc73fa5f38241117ba5',
  // The search key only answers requests that come from the guide's site.
  'Referer': 'https://guide.michelin.com/',
  'Content-Type': 'application/json',
}
// One query returns at most 1000 hits, so the index is read in slices that stay under that.
const PAGE_LIMIT = 1000

const FIELDS = [
  'objectID', 'name', '_geoloc', 'distinction', 'green_star', 'new_table', 'city', 'region', 'country',
  'cuisines', 'price_category', 'street', 'url', 'website', 'phone', 'guide_year', 'chef', 'main_image', 'tag_thematic',
]

async function query(params, endpoint = ENDPOINT) {
  const body = JSON.stringify({ params: new URLSearchParams(params).toString() })
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(endpoint, { method: 'POST', headers: HEADERS, body })
    if (res.ok) return res.json()
    if (attempt >= 4) throw new Error(`Search failed (${res.status}): ${await res.text()}`)
    await new Promise(r => setTimeout(r, 1000 * attempt))
  }
}

async function facetCounts(facet, filters = '') {
  const res = await query({ hitsPerPage: 0, facets: JSON.stringify([facet]), maxValuesPerFacet: 1000, filters })
  return { total: res.nbHits, counts: res.facets?.[facet] ?? {} }
}

async function hitsFor(filters) {
  const res = await query({ hitsPerPage: PAGE_LIMIT, filters, attributesToRetrieve: JSON.stringify(FIELDS), attributesToHighlight: '[]', attributesToSnippet: '[]' })
  if (res.nbHits > PAGE_LIMIT) throw new Error(`Slice "${filters}" has ${res.nbHits} hits, more than one query can return`)
  return res.hits
}

const DISTINCTIONS = {
  '3-stars-michelin': '3',
  '2-stars-michelin': '2',
  '1-star-michelin': '1',
  'bib-gourmand': 'bib',
  'the-plate-michelin': 'sel',
}

function compact(h) {
  const row = {
    id: h.objectID,
    n: h.name,
    la: +h._geoloc.lat.toFixed(5),
    lo: +h._geoloc.lng.toFixed(5),
    d: DISTINCTIONS[h.distinction?.slug] ?? 'sel',
    c: h.city?.name ?? '',
    r: h.region?.name ?? '',
    k: h.country?.slug ?? '',
    cu: (h.cuisines ?? []).map(c => c.label),
    p: Number((h.price_category?.code ?? '').replace('CAT_P0', '')) || 0,
    a: h.street ?? '',
    u: h.url ?? '',
  }
  if (h.green_star) row.g = 1
  if (h.new_table) row.nw = 1
  if (h.website) row.w = h.website
  if (h.phone) row.ph = h.phone
  if (h.chef) row.ch = h.chef
  if (h.guide_year) row.y = h.guide_year
  // Only the photo's file name is kept; the map asks the guide's image service for the size it needs.
  const photo = h.main_image?.url?.match(/\/content\/([^?]+)/)?.[1]
  if (photo) row.im = photo
  const tags = (h.tag_thematic ?? []).map(t => t.slug).filter(Boolean)
  if (tags.length) row.t = tags
  return row
}

const { total, counts: countries } = await facetCounts('country.slug')
console.log(`${total} restaurants in ${Object.keys(countries).length} countries`)

const byId = new Map()
const countryNames = {}
const countryCodes = {}
for (const [country, count] of Object.entries(countries)) {
  const slices = []
  if (count <= PAGE_LIMIT) {
    slices.push(`country.slug:"${country}"`)
  } else {
    const { counts: regions } = await facetCounts('region.slug', `country.slug:"${country}"`)
    for (const region of Object.keys(regions)) slices.push(`country.slug:"${country}" AND region.slug:"${region}"`)
    // Restaurants with no region would fall through the region slices.
    const inRegions = Object.values(regions).reduce((a, b) => a + b, 0)
    if (inRegions < count) console.warn(`  ${country}: ${count - inRegions} restaurants have no region and are missed`)
  }
  for (const filters of slices) {
    for (const h of await hitsFor(filters)) {
      if (!h._geoloc) continue
      byId.set(h.objectID, compact(h))
      if (h.country) {
        countryNames[h.country.slug] = h.country.name
        countryCodes[h.country.slug] = h.country.code
      }
    }
  }
  console.log(`  ${country}: ${count}`)
}

// Sorted by id so the file changes only where the guide changed.
const restaurants = [...byId.values()].sort((a, b) => Number(a.id) - Number(b.id) || a.id.localeCompare(b.id))
const { counts: tagCounts } = await facetCounts('tag_thematic.slug')
const tagNames = {}
for (const slug of Object.keys(tagCounts)) {
  const hit = (await query({ hitsPerPage: 1, filters: `tag_thematic.slug:"${slug}"`, attributesToRetrieve: '["tag_thematic"]' })).hits[0]
  tagNames[slug] = hit?.tag_thematic?.find(t => t.slug === slug)?.label ?? slug
}
// Turkish names: cuisines matched by their code, themes by their slug.
async function cuisineLabels(endpoint) {
  const res = await query({ hitsPerPage: 0, facets: '["cuisine_hierarchy"]', maxValuesPerFacet: 1000 }, endpoint)
  const byCode = {}
  for (const entry of Object.keys(res.facets?.cuisine_hierarchy ?? {})) {
    const [code, , label] = entry.split('|')
    byCode[code] = label
  }
  return byCode
}
const [cuisinesEn, cuisinesTr] = await Promise.all([cuisineLabels(ENDPOINT), cuisineLabels(ENDPOINT_TR)])
const cuisineTr = {}
for (const [code, en] of Object.entries(cuisinesEn)) if (cuisinesTr[code] && cuisinesTr[code] !== en) cuisineTr[en] = cuisinesTr[code]
const tagTr = {}
for (const slug of Object.keys(tagCounts)) {
  const hit = (await query({ hitsPerPage: 1, filters: `tag_thematic.slug:"${slug}"`, attributesToRetrieve: '["tag_thematic"]' }, ENDPOINT_TR)).hits[0]
  const label = hit?.tag_thematic?.find(t => t.slug === slug)?.label
  if (label) tagTr[slug] = label
}

// ── Compare with the file already there ──
const FILE = new URL('../public/data/restaurants.json', import.meta.url)
const previous = await readFile(FILE, 'utf8').then(JSON.parse).catch(() => null)
const meta = { countries: countryNames, countryCodes, tags: tagNames, i18n: { tr: { cuisines: cuisineTr, tags: tagTr } } }

// A guide that came back much smaller than before is more likely a failed download than a real change.
if (previous && restaurants.length < previous.restaurants.length * 0.9) {
  console.error(`Got ${restaurants.length} restaurants, the file has ${previous.restaurants.length}. Not overwriting.`)
  process.exit(1)
}

const sameData = previous
  && JSON.stringify(previous.restaurants) === JSON.stringify(restaurants)
  && JSON.stringify({ countries: previous.countries, countryCodes: previous.countryCodes, tags: previous.tags, i18n: previous.i18n }) === JSON.stringify(meta)
if (sameData) {
  console.log(`No changes in the guide (${restaurants.length} restaurants). File left as it was.`)
  process.exit(0)
}

// What changed since the last download: kept as a short log the app can talk about.
const changes = previous?.changes ?? []
if (previous) {
  const before = new Map(previous.restaurants.map(r => [r.id, r]))
  const now = new Map(restaurants.map(r => [r.id, r]))
  const RANK = { sel: 0, bib: 1, 1: 2, 2: 3, 3: 4 }
  const entry = {
    at: new Date().toISOString(),
    added: restaurants.filter(r => !before.has(r.id)).map(r => r.id),
    removed: previous.restaurants.filter(r => !now.has(r.id)).map(r => ({ id: r.id, n: r.n, k: r.k })),
    up: [],
    down: [],
  }
  for (const r of restaurants) {
    const old = before.get(r.id)
    if (!old || old.d === r.d) continue
    ;(RANK[r.d] > RANK[old.d] ? entry.up : entry.down).push({ id: r.id, from: old.d, to: r.d })
  }
  if (entry.added.length || entry.removed.length || entry.up.length || entry.down.length) changes.unshift(entry)
  console.log(`Changes: +${entry.added.length} −${entry.removed.length} ↑${entry.up.length} ↓${entry.down.length}`)
}

const out = { fetchedAt: new Date().toISOString(), ...meta, changes: changes.slice(0, 12), restaurants }
// One restaurant per line, so a day's changes are a small diff in git.
const head = JSON.stringify({ ...out, restaurants: [] }).slice(0, -3)
await writeFile(FILE, `${head}[\n${restaurants.map(r => JSON.stringify(r)).join(',\n')}\n]}\n`)
console.log(`Wrote ${restaurants.length} of ${total} restaurants`)
