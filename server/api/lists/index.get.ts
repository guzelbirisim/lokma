// The directory: pinned lists first, then published lists, most recently changed first.
export default defineEventHandler(async (event) => {
  const lists = (await allLists()).filter(l => l.pinned || (l.published && l.places.length > 0))
  lists.sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt))
  setHeader(event, 'cache-control', 'public, max-age=30')
  return { lists: lists.slice(0, 200).map(toSummary) }
})
