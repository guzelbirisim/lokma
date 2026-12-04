// Reads the linked Google Maps list again: right away here, or through the sync job in remote mode.
export default defineEventHandler(async (event) => {
  const list = await requireList(getRouterParam(event, 'id') ?? '')
  await requireEditor(event, list)
  if (!list.source) throw createError({ statusCode: 400, statusMessage: 'This list is not linked to Google Maps' })
  if (syncMode(event) === 'remote') return { list: toPublic(await requestRemoteSync(list, event)) }
  return { list: toPublic(await syncFromGoogle(list)) }
})
