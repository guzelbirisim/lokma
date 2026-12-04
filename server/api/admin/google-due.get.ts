// For the sync job: the Google-linked lists that are waiting, or were last read more than an hour ago. Admin only.
export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const now = Date.now()
  const due = (await allLists())
    .filter(l => l.source && (l.source.pending || now - Date.parse(l.source.syncedAt) > REMOTE_SYNC_EVERY_MS))
    .map(l => ({ id: l.id, listId: l.source!.listId, pending: !!l.source!.pending }))
  return { due }
})
