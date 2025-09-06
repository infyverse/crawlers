export function changeBase(originalUrl: string, newBaseUrl: string) {
  const original = new URL(originalUrl)
  const newBase = new URL(newBaseUrl)

  // Create a new URL with the original path/query/hash, but new base
  const updatedUrl = new URL(original.pathname + original.search + original.hash, newBase.origin)

  return updatedUrl.toString()
}
