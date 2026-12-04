// Removes a whole list. Its creator or the admin.
export default defineEventHandler(async (event) => {
  const list = await requireList(getRouterParam(event, 'id') ?? '')
  await requireEditor(event, list)
  await deleteList(list.id)
  return { ok: true }
})
