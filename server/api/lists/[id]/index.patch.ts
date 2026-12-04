// Changes a list's title, description, author name or whether it is published. Pinning is the admin's.
export default defineEventHandler(async (event) => {
  const list = await requireList(getRouterParam(event, 'id') ?? '')
  await requireEditor(event, list)
  const body = (await readBody<Record<string, unknown>>(event)) ?? {}
  applyListFields(list, body)
  if ('pinned' in body) {
    requireAdmin(event)
    list.pinned = body.pinned === true
  }
  await writeList(list)
  return { list: toPublic(list) }
})
