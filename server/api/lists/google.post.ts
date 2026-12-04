// Makes a new list from a shared Google Maps list link. Like any new list, the response carries the edit token.
// In remote mode (Cloudflare) Google cannot be read from here: the list is made right away and filled by the sync job.
export default defineEventHandler(async (event) => {
  const body = (await readBody<{ url?: string, author?: string }>(event)) ?? {}
  const listId = await resolveGoogleListId(String(body.url ?? ''))
  const remote = syncMode(event) === 'remote'
  const g = remote ? null : await fetchGoogleList(listId)
  const token = randomId(24)
  const now = new Date().toISOString()
  let id = randomId(6)
  while (await readList(id)) id = randomId(6)
  const list: StoredList = {
    id,
    title: (g && text(g.title, 60)) || PLACEHOLDER_TITLE,
    description: g ? g.description.slice(0, 280) : '',
    author: text(body.author ?? g?.owner ?? '', 40),
    published: true,
    pinned: isAdmin(event),
    tokenHash: await hashToken(token),
    createdAt: now,
    updatedAt: now,
    places: [],
    source: { kind: 'google', listId, url: `https://www.google.com/maps/placelists/list/${listId}`, owner: g?.owner ?? '', syncedAt: new Date(0).toISOString(), pending: remote },
  }
  await writeList(list)
  const filled = remote ? await requestRemoteSync(list, event) : await applyGoogleData(list.id, g!)
  return { list: toPublic(filled), token }
})
