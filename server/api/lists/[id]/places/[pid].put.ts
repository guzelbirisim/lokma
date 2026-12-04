// Adds or updates one place in a list.
export default defineEventHandler(async (event) => {
  const list = await requireList(getRouterParam(event, 'id') ?? '')
  await requireEditor(event, list)
  const pid = getRouterParam(event, 'pid') ?? ''
  const existing = list.places.find(p => p.id === pid)
  const place = cleanPlace((await readBody<Record<string, unknown>>(event)) ?? {}, pid, existing)
  if (!existing && list.places.length >= MAX_PLACES) throw createError({ statusCode: 400, statusMessage: 'This list is full' })
  list.places = existing ? list.places.map(p => (p.id === pid ? place : p)) : [...list.places, place]
  await writeList(list)
  return { place, list: toPublic(list) }
})
