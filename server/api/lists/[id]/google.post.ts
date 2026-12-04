// Links an existing list to a Google Maps list (or changes the link) and syncs it.
// With an empty url, removes the link; the places already imported stay as ordinary places.
export default defineEventHandler(async (event) => {
  const list = await requireList(getRouterParam(event, 'id') ?? '')
  await requireEditor(event, list)
  const body = (await readBody<{ url?: string }>(event)) ?? {}
  if (!body.url) {
    list.source = undefined
    list.places = list.places.map(({ src: _, ...p }) => p)
    await writeList(list)
    return { list: toPublic(list) }
  }
  const listId = await resolveGoogleListId(String(body.url))
  list.source = { kind: 'google', listId, url: `https://www.google.com/maps/placelists/list/${listId}`, owner: '', syncedAt: new Date(0).toISOString() }
  // Saved first: the sync merges into the stored copy, which must already have the link.
  await writeList(list)
  if (syncMode(event) === 'remote') return { list: toPublic(await requestRemoteSync(list, event)) }
  return { list: toPublic(await syncFromGoogle(list)) }
})
