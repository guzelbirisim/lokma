// Reads a shared Google Maps list ("Saved" list shared by link).
// Google has no public API for these, so this uses the endpoint the Maps website itself calls.
// If Google changes it, reading fails and lists keep the places they already have.

export interface GooglePlace {
  gid: string // stable id for the place within Lokma
  name: string
  note: string
  address: string
  lat: number
  lng: number
  url: string
}
export interface GoogleList {
  listId: string
  title: string
  description: string
  owner: string
  places: GooglePlace[]
}

const ALLOWED_HOSTS = ['maps.app.goo.gl', 'goo.gl', 'www.google.com', 'google.com', 'maps.google.com']

// Google is stricter with bare requests from data centres; send what the Maps website itself sends.
const BROWSER_HEADERS = {
  'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'accept': '*/*',
  'accept-language': 'tr-TR,tr;q=0.9,en;q=0.8',
  'referer': 'https://www.google.com/maps/',
}

function listIdFrom(url: string) {
  return url.match(/placelists\/list\/([\w-]{10,})/)?.[1]
    ?? url.match(/!2s([\w-]{20,})!3e3/)?.[1]
    ?? url.match(/!11m\d!2s([\w-]{20,})/)?.[1]
    ?? null
}

/** Finds the list id in a Google Maps link, following short links (only to Google). */
export async function resolveGoogleListId(input: string): Promise<string> {
  let url: URL
  try { url = new URL(input.trim()) }
  catch { throw createError({ statusCode: 400, statusMessage: 'That is not a link' }) }
  for (let hop = 0; hop < 4; hop++) {
    if (url.protocol !== 'https:' || !ALLOWED_HOSTS.includes(url.hostname)) {
      throw createError({ statusCode: 400, statusMessage: 'Only Google Maps list links work here' })
    }
    const id = listIdFrom(decodeURIComponent(url.href))
    if (id) return id
    const res = await fetch(url, { redirect: 'manual', headers: BROWSER_HEADERS })
    const next = res.headers.get('location')
    if (!next) break
    url = new URL(next, url)
  }
  throw createError({ statusCode: 400, statusMessage: 'Could not find a Google Maps list in that link' })
}

// Google's numeric place id ("cid") as an unsigned decimal, for a link that opens the exact place.
function cidUrl(signed: string) {
  try {
    let n = BigInt(signed)
    if (n < 0n) n += 1n << 64n
    return `https://maps.google.com/?cid=${n}`
  }
  catch { return '' }
}

export async function fetchGoogleList(listId: string): Promise<GoogleList> {
  const pb = `!1m4!1s${listId}!2e1!3m1!1e1!2e2!3e2!4i500!16b1`
  const res = await fetch(`https://www.google.com/maps/preview/entitylist/getlist?authuser=0&hl=tr&gl=tr&pb=${encodeURIComponent(pb)}`, {
    headers: BROWSER_HEADERS,
  })
  if (!res.ok) throw createError({ statusCode: 502, statusMessage: `Google Maps answered ${res.status}` })
  const raw = (await res.text()).replace(/^\)\]\}'\s*/, '')
  let list: unknown[]
  try { list = (JSON.parse(raw) as unknown[][])[0] as unknown[] }
  catch { throw createError({ statusCode: 502, statusMessage: 'Google Maps sent something unexpected' }) }
  if (!Array.isArray(list)) throw createError({ statusCode: 404, statusMessage: 'That Google Maps list is private or gone' })

  const items = Array.isArray(list[8]) ? (list[8] as unknown[][]) : []
  const places: GooglePlace[] = []
  for (const it of items) {
    const p = it?.[1] as unknown[] | undefined
    const coords = p?.[5] as number[] | undefined
    const ids = p?.[6] as string[] | undefined
    const lat = Number(coords?.[2])
    const lng = Number(coords?.[3])
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue
    const second = String(ids?.[1] ?? '')
    const gid = `g${second.replace('-', 'm')}`.slice(0, 40)
    if (!/^g[\dm]{4,}$/.test(gid)) continue
    places.push({
      gid,
      name: String(it[2] ?? '').trim() || String(p?.[4] ?? '').split(',')[0] || 'Place',
      note: String(it[3] ?? '').trim(),
      address: String(p?.[4] ?? '').trim(),
      lat,
      lng,
      url: cidUrl(second),
    })
  }
  const owner = Array.isArray(list[3]) ? String((list[3] as unknown[])[0] ?? '') : ''
  return { listId, title: String(list[4] ?? '').trim(), description: String(list[5] ?? '').trim(), owner, places }
}

/** A first guess at a category from the place's name, for places that come from Google. */
export function guessCategory(name: string) {
  const n = name.toLocaleLowerCase('tr')
  if (/kebap|kebab|köfte|kofte|ciğer|ciger|et |steak|ocakbaşı|mangal|döner|doner|tavacı|kasap/.test(n)) return 'kebab'
  if (/burger|pizza|pizzeri|chicken|street|dürüm|durum|lahmacun|pide|tost|çiğköfte|cigkofte/.test(n)) return 'street'
  if (/coffee|kahve|cafe|café|kafe|espresso/.test(n)) return 'cafe'
  if (/fırın|firin|bakery|pastane|simit|börek|borek/.test(n)) return 'bakery'
  if (/tatlı|tatli|baklava|dondurma|künefe|kunefe|dessert|gelato|çikolata/.test(n)) return 'sweet'
  if (/\bbar\b|pub|meyhane|wine|bira|cocktail/.test(n)) return 'bar'
  return 'food'
}
