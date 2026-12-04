// Tells the client whether the key it holds is the site admin key.
export default defineEventHandler(async (event) => {
  await new Promise(r => setTimeout(r, 400)) // slows down guessing
  return { admin: isAdmin(event) }
})
