// Adds many places at once (an export file, or places kept in the browser before lists existed).
// Places whose id is already in the list are skipped.
export default defineEventHandler(async (event) => {
  const list = await requireList(getRouterParam(event, 'id') ?? '')
  await requireEditor(event, list)
  const body = await readBody<{ places?: Record<string, unknown>[] }>(event)
  const incoming = Array.isArray(body?.places) ? body.places : []
  const have = new Set(list.places.map(p => p.id))
  let added = 0
  for (const raw of incoming) {
    if (list.places.length >= MAX_PLACES) break
    const id = typeof raw.id === 'string' && /^[\w-]{4,40}$/.test(raw.id) ? raw.id : `p${randomId(6)}`
    if (have.has(id)) continue
    try {
      list.places.push(cleanPlace(raw, id))
      have.add(id)
      added++
    }
    catch {}
  }
  if (added) await writeList(list)
  return { added, list: toPublic(list) }
})
