// One list with all its places; `canEdit` says whether the caller's token opens it for editing.
// A list linked to Google Maps is read from Google again when its last sync is more than 10 minutes old.
export default defineEventHandler(async (event) => {
  const list = await syncIfStale(await requireList(getRouterParam(event, 'id') ?? ''), event)
  setHeader(event, 'cache-control', 'no-store')
  return { list: toPublic(list), canEdit: await canEdit(event, list) }
})
