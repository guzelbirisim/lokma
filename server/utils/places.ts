// Lists of places anyone can make. Each list is one stored item, `list:<id>`.
// Whoever created a list holds its edit token; only a hash of the token is stored.
// The site admin (NUXT_ADMIN_KEY) can pin lists to the top of the directory and remove any list.
import type { H3Event } from 'h3'
import type { GoogleList } from './googleList'

export interface StoredPlace {
  id: string
  name: string
  lat: number
  lng: number
  cat: string
  note: string
  rating: number
  address: string
  createdAt: string
  updatedAt: string
  // Set on places that come from a linked Google Maps list: the sync keeps them up to date.
  src?: 'google'
  url?: string
}

export interface GoogleSource {
  kind: 'google'
  listId: string
  url: string
  owner: string
  syncedAt: string
  error?: string
  // Waiting for the remote sync job to read Google for the first time (or again, on request).
  pending?: boolean
}

export interface StoredList {
  id: string
  title: string
  description: string
  author: string
  published: boolean
  pinned: boolean
  tokenHash: string
  createdAt: string
  updatedAt: string
  places: StoredPlace[]
  source?: GoogleSource
}

/** What the client gets: the list without its token hash. */
export type PublicList = Omit<StoredList, 'tokenHash'>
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

const CATEGORIES = ['food', 'kebab', 'street', 'cafe', 'bakery', 'sweet', 'bar', 'other']
export const MAX_PLACES = 500
const store = () => useStorage('places')
const keyOf = (id: string) => `list:${id}`

export function assertId(id: string) {
  if (!/^[\w-]{4,40}$/.test(id)) throw createError({ statusCode: 400, statusMessage: 'Bad id' })
}

export async function readList(id: string): Promise<StoredList | null> {
  assertId(id)
  const raw = await store().getItem<StoredList | string>(keyOf(id))
  if (!raw) return null
  return typeof raw === 'string' ? JSON.parse(raw) : raw
}

export async function requireList(id: string) {
  const list = await readList(id)
  if (!list) throw createError({ statusCode: 404, statusMessage: 'No such list' })
  return list
}

/** Saves a list. `touch: false` keeps its "last changed" time, for automatic syncs nobody made by hand. */
export async function writeList(list: StoredList, { touch = true } = {}) {
  if (touch) list.updatedAt = new Date().toISOString()
  await store().setItem(keyOf(list.id), list)
}

export async function deleteList(id: string) {
  await store().removeItem(keyOf(id))
}

export async function allLists(): Promise<StoredList[]> {
  const keys = await store().getKeys('list')
  const lists = await Promise.all(keys.map(k => store().getItem<StoredList | string>(k)))
  return lists.filter(Boolean).map(l => (typeof l === 'string' ? JSON.parse(l) : l) as StoredList)
}

export function toPublic(list: StoredList): PublicList {
  const { tokenHash: _, ...rest } = list
  return rest
}

export function toSummary(list: StoredList): ListSummary {
  return {
    id: list.id,
    title: list.title,
    author: list.author,
    pinned: list.pinned,
    count: list.places.length,
    updatedAt: list.updatedAt,
    preview: list.places.slice(0, 40).map(p => ({ lat: p.lat, lng: p.lng })),
    google: !!list.source,
  }
}

// ── Tokens and keys ─────────────────────────────────────────

export function randomId(bytes: number) {
  const b = crypto.getRandomValues(new Uint8Array(bytes))
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export async function hashToken(token: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('')
}

// Compares in time that does not depend on where the strings differ.
// Plain code rather than node:crypto, so it runs unchanged on Cloudflare, Vercel and Node.
function sameText(a: string, b: string) {
  let diff = a.length ^ b.length
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0)
  return diff === 0
}

// Every endpoint accepts the admin key, so it must be too long to guess rather than relying on throttling,
// which serverless hosts cannot keep between requests. A shorter key switches admin off entirely.
const MIN_ADMIN_KEY = 24
let warned = false

/** True when the request carries the site admin key. */
export function isAdmin(event: H3Event) {
  const expected = String(useRuntimeConfig(event).adminKey ?? '')
  if (expected && expected.length < MIN_ADMIN_KEY) {
    if (!warned) console.warn(`NUXT_ADMIN_KEY is shorter than ${MIN_ADMIN_KEY} characters, so admin is off. Use a long random value.`)
    warned = true
    return false
  }
  const given = getHeader(event, 'x-lokma-key') ?? ''
  return !!expected && !!given && sameText(given, expected)
}

export function requireAdmin(event: H3Event) {
  if (!isAdmin(event)) throw createError({ statusCode: 401, statusMessage: 'Needs the admin key' })
}

/** True when the request carries this list's edit token (or the admin key). */
export async function canEdit(event: H3Event, list: StoredList) {
  if (isAdmin(event)) return true
  const token = getHeader(event, 'x-lokma-token') ?? ''
  if (!token) return false
  return sameText(await hashToken(token), list.tokenHash)
}

export async function requireEditor(event: H3Event, list: StoredList) {
  if (!(await canEdit(event, list))) throw createError({ statusCode: 401, statusMessage: 'Needs this list’s edit link' })
}

// ── Cleaning input ──────────────────────────────────────────

export const text = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '')
const longText = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

/** Checks and cleans a place sent by the client. Throws a 400 when it cannot be used. */
export function cleanPlace(input: Record<string, unknown>, id: string, existing?: StoredPlace): StoredPlace {
  const lat = Number(input.lat)
  const lng = Number(input.lng)
  const name = text(input.name, 80)
  if (!name) throw createError({ statusCode: 400, statusMessage: 'A place needs a name' })
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    throw createError({ statusCode: 400, statusMessage: 'A place needs a valid location' })
  }
  assertId(id)
  const now = new Date().toISOString()
  return {
    id,
    name,
    lat: Math.round(lat * 1e6) / 1e6,
    lng: Math.round(lng * 1e6) / 1e6,
    cat: CATEGORIES.includes(String(input.cat)) ? String(input.cat) : 'other',
    note: longText(input.note, 600),
    rating: Math.max(0, Math.min(5, Math.round(Number(input.rating) || 0))),
    address: text(input.address, 160),
    createdAt: existing?.createdAt ?? (typeof input.createdAt === 'string' && !Number.isNaN(Date.parse(input.createdAt)) ? input.createdAt : now),
    updatedAt: now,
    ...(existing?.src ? { src: existing.src } : {}),
    ...(existing?.url ? { url: existing.url } : {}),
  }
}

// ── Google Maps sync ────────────────────────────────────────
//
// Two ways to read Google, chosen by NUXT_GOOGLE_SYNC:
//   inline  the server reads Google itself (local and Node hosts);
//   remote  Google refuses data-centre requests such as Cloudflare's, so a GitHub Actions job
//           (scripts/sync-google.mjs) reads the due lists and sends the places in through /api/admin.

/** How long a synced list is trusted before it is read from Google again. */
export const SYNC_EVERY_MS = 10 * 60 * 1000
/** In remote mode lists are re-read less often: the job runs every half hour. */
export const REMOTE_SYNC_EVERY_MS = 60 * 60 * 1000
export const PLACEHOLDER_TITLE = 'Google Maps'

export const syncMode = (event?: H3Event) => (useRuntimeConfig(event).googleSync === 'remote' ? 'remote' : 'inline')

// One sync per list at a time on this server; others wait for it instead of starting their own.
const inflight = new Map<string, Promise<StoredList>>()

export function syncFromGoogle(list: StoredList, opts: { touch?: boolean } = {}) {
  const running = inflight.get(list.id)
  if (running) return running
  const job = runSync(list, opts).finally(() => inflight.delete(list.id))
  inflight.set(list.id, job)
  return job
}

async function runSync(given: StoredList, { touch = true }: { touch?: boolean }) {
  if (!given.source) return given
  try {
    return await applyGoogleData(given.id, await fetchGoogleList(given.source.listId), { touch })
  }
  catch (e) {
    const list = (await readList(given.id)) ?? given
    if (!list.source) return list
    list.source = { ...list.source, syncedAt: new Date().toISOString(), error: (e as { statusMessage?: string }).statusMessage ?? 'Sync failed' }
    await writeList(list, { touch: false })
    return list
  }
}

/**
 * Brings a list's Google places in line with its Google Maps list: adds new ones, updates names, places and notes,
 * and drops the ones removed on Google. Places added by hand, and the category and rating set here, are kept.
 * It merges into the newest saved copy, so an editor's change made meanwhile is never overwritten.
 */
export async function applyGoogleData(listId: string, g: GoogleList, { touch = true } = {}) {
  const list = await readList(listId)
  if (!list?.source) throw createError({ statusCode: 404, statusMessage: 'No such Google-linked list' })
  const now = new Date().toISOString()
  const byId = new Map(list.places.map(p => [p.id, p]))
  const fromGoogle = new Set<string>()
  const synced: StoredPlace[] = []
  for (const gp of g.places.slice(0, MAX_PLACES)) {
    const lat = Number(gp.lat)
    const lng = Number(gp.lng)
    if (!/^g[\dm]{4,39}$/.test(String(gp.gid)) || !Number.isFinite(lat) || !Number.isFinite(lng)) continue
    fromGoogle.add(gp.gid)
    const old = byId.get(gp.gid)
    const name = text(gp.name, 80) || 'Place'
    synced.push({
      id: gp.gid,
      name,
      lat: Math.round(lat * 1e6) / 1e6,
      lng: Math.round(lng * 1e6) / 1e6,
      cat: old?.cat ?? guessCategory(name),
      note: (text(gp.note, 600) || old?.note || '').slice(0, 600),
      rating: old?.rating ?? 0,
      address: text(gp.address, 160),
      createdAt: old?.createdAt ?? now,
      updatedAt: now,
      src: 'google',
      url: /^https:\/\/maps\.google\.com\/\?cid=\d+$/.test(String(gp.url)) ? gp.url : undefined,
    })
  }
  const manual = list.places.filter(p => p.src !== 'google' && !fromGoogle.has(p.id))
  const next = [...synced, ...manual].slice(0, MAX_PLACES)
  const key = (ps: StoredPlace[]) => JSON.stringify(ps.map(p => [p.id, p.name, p.lat, p.lng, p.note, p.address]))
  const changed = key(list.places) !== key(next)
  list.places = next
  // A list made from a link before Google could be read takes its title from Google the first time.
  if (list.source.pending && list.title === PLACEHOLDER_TITLE && g.title) list.title = text(g.title, 60)
  if (list.source.pending && !list.author && g.owner) list.author = text(g.owner, 40)
  list.source = { ...list.source, owner: text(g.owner, 40), syncedAt: now, error: undefined, pending: false }
  // An automatic sync only counts as a change when Google's list actually changed.
  await writeList(list, { touch: touch && changed })
  return list
}

/** Inline mode: syncs when the last sync is older than SYNC_EVERY_MS. Never throws; a stale list is better than none. */
export async function syncIfStale(list: StoredList, event?: H3Event) {
  if (!list.source || syncMode(event) === 'remote') return list
  if (Date.now() - Date.parse(list.source.syncedAt) < SYNC_EVERY_MS) return list
  return syncFromGoogle(list, { touch: true }).catch(() => list)
}

/**
 * Remote mode: marks a list as waiting for the sync job and, if a GitHub token is configured, starts the job now
 * instead of at its next half-hour run.
 */
export async function requestRemoteSync(list: StoredList, event: H3Event) {
  if (!list.source) return list
  list.source = { ...list.source, pending: true, error: undefined }
  await writeList(list, { touch: false })
  const { githubDispatchToken, githubRepo } = useRuntimeConfig(event)
  if (githubDispatchToken && githubRepo) {
    await fetch(`https://api.github.com/repos/${githubRepo}/actions/workflows/sync-google.yml/dispatches`, {
      method: 'POST',
      headers: { 'authorization': `Bearer ${githubDispatchToken}`, 'accept': 'application/vnd.github+json', 'user-agent': 'lokma' },
      body: JSON.stringify({ ref: 'main' }),
    }).catch(() => {})
  }
  return list
}

/** Applies the list fields a client may change. */
export function applyListFields(list: StoredList, input: Record<string, unknown>) {
  if ('title' in input) list.title = text(input.title, 60) || list.title
  if ('description' in input) list.description = longText(input.description, 280)
  if ('author' in input) list.author = text(input.author, 40)
  if ('published' in input) list.published = input.published === true
}
