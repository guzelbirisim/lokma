// Reads the Google Maps lists that Lokma lists are linked to and sends their places to the site.
// Runs in GitHub Actions (see .github/workflows/sync-google.yml): Google refuses these requests from Cloudflare,
// but answers GitHub's runners. Needs LOKMA_URL and LOKMA_ADMIN_KEY.
const SITE = (process.env.LOKMA_URL ?? 'https://lokma.guzelbirisim.com').replace(/\/$/, '')
const KEY = process.env.LOKMA_ADMIN_KEY
if (!KEY) {
  console.error('LOKMA_ADMIN_KEY is not set.')
  process.exit(1)
}

const BROWSER = {
  'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'accept': '*/*',
  'accept-language': 'tr-TR,tr;q=0.9,en;q=0.8',
  'referer': 'https://www.google.com/maps/',
}

async function site(path, init = {}) {
  const res = await fetch(`${SITE}${path}`, { ...init, headers: { 'x-lokma-key': KEY, 'content-type': 'application/json', ...init.headers } })
  if (!res.ok) throw new Error(`${path}: ${res.status} ${await res.text()}`)
  return res.json()
}

// Google's numeric place id as an unsigned decimal, for a link that opens the exact place.
function cidUrl(signed) {
  try {
    let n = BigInt(signed)
    if (n < 0n) n += 1n << 64n
    return `https://maps.google.com/?cid=${n}`
  }
  catch { return '' }
}

// The same reading as server/utils/googleList.ts, kept in step with it.
async function readGoogle(listId) {
  const pb = `!1m4!1s${listId}!2e1!3m1!1e1!2e2!3e2!4i500!16b1`
  const res = await fetch(`https://www.google.com/maps/preview/entitylist/getlist?authuser=0&hl=tr&gl=tr&pb=${encodeURIComponent(pb)}`, { headers: BROWSER })
  if (!res.ok) throw new Error(`Google Maps answered ${res.status}`)
  const list = JSON.parse((await res.text()).replace(/^\)\]\}'\s*/, ''))?.[0]
  if (!Array.isArray(list)) throw new Error('That Google Maps list is private or gone')
  const places = []
  for (const it of Array.isArray(list[8]) ? list[8] : []) {
    const p = it?.[1]
    const lat = Number(p?.[5]?.[2])
    const lng = Number(p?.[5]?.[3])
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue
    const second = String(p?.[6]?.[1] ?? '')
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
  return {
    listId,
    title: String(list[4] ?? '').trim(),
    description: String(list[5] ?? '').trim(),
    owner: Array.isArray(list[3]) ? String(list[3][0] ?? '') : '',
    places,
  }
}

const { due } = await site('/api/admin/google-due')
console.log(`${due.length} list(s) to read`)
let failed = 0
for (const item of due) {
  try {
    const g = await readGoogle(item.listId)
    const res = await site(`/api/admin/lists/${item.id}/google`, { method: 'POST', body: JSON.stringify(g) })
    console.log(`  ${item.id}: ${res.count} places`)
  }
  catch (e) {
    failed++
    console.log(`  ${item.id}: ${e.message}`)
    await site(`/api/admin/lists/${item.id}/google`, { method: 'POST', body: JSON.stringify({ error: e.message }) }).catch(() => {})
  }
  await new Promise(r => setTimeout(r, 1500)) // gentle with Google
}
if (failed && failed === due.length) process.exit(1)
