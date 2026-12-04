// For the sync job: the places it read from Google for one list, merged in like any sync. Admin only.
// A failed read is reported with { error } so the list can say so.
export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const id = getRouterParam(event, 'id') ?? ''
  const body = await readBody<GoogleList & { error?: string }>(event)
  if (body?.error) {
    const list = await requireList(id)
    if (list.source) {
      list.source = { ...list.source, syncedAt: new Date().toISOString(), error: text(body.error, 120), pending: false }
      await writeList(list, { touch: false })
    }
    return { ok: true }
  }
  if (!Array.isArray(body?.places)) throw createError({ statusCode: 400, statusMessage: 'Expected places' })
  const list = await applyGoogleData(id, {
    listId: String(body.listId ?? ''),
    title: String(body.title ?? ''),
    description: String(body.description ?? ''),
    owner: String(body.owner ?? ''),
    places: body.places,
  })
  return { ok: true, count: list.places.length }
})
