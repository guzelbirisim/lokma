// Makes a new list. No account: the response carries the edit token, which only the creator ever sees.
export default defineEventHandler(async (event) => {
  const body = (await readBody<Record<string, unknown>>(event)) ?? {}
  const token = randomId(24)
  const now = new Date().toISOString()
  let id = randomId(6)
  while (await readList(id)) id = randomId(6)
  const list: StoredList = {
    id,
    title: 'Listem',
    description: '',
    author: '',
    published: true,
    pinned: false,
    tokenHash: await hashToken(token),
    createdAt: now,
    updatedAt: now,
    places: [],
  }
  applyListFields(list, body)
  // A list made with the admin key starts pinned, so the site owner's list sits on top.
  if (isAdmin(event)) list.pinned = true
  await writeList(list)
  return { list: toPublic(list), token }
})
