// Removes one place from a list.
export default defineEventHandler(async (event) => {
  const list = await requireList(getRouterParam(event, 'id') ?? '')
  await requireEditor(event, list)
  const pid = getRouterParam(event, 'pid') ?? ''
  list.places = list.places.filter(p => p.id !== pid)
  await writeList(list)
  return { list: toPublic(list) }
})
