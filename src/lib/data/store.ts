import { MEDUSA_BACKEND_URL, MEDUSA_PUBLISHABLE_KEY } from "astro:env/server"

import { sdk } from "@/lib/config"
import type { Visit } from "@/lib/data/request"

/** How often the shop picks up changes from Medusa, in seconds. */
const FRESH = 60

/** How long a visitor waits for Medusa before they see the error page, in milliseconds. */
const PATIENCE = 10_000

type Query = Record<string, unknown>

/** Asks Medusa something about this visitor. The answer is never kept. */
export const readLive = <T>(path: string, query: Query = {}, headers: Record<string, string> = {}): Promise<T> =>
  sdk.client.fetch<T>(path, { query, headers, signal: AbortSignal.timeout(PATIENCE) })

/**
 * Reads something from the Store API that is the same for every visitor, and keeps the answer for a minute in
 * Cloudflare's cache. Only for products, categories, collections and regions: the question has to hold everything
 * the answer depends on, such as the region, and nothing about who is asking.
 */
export async function readStore<T>(visit: Visit, path: string, query: Query): Promise<T> {
  // Only Cloudflare has this one. Anywhere else, and on a workers.dev address, every visit asks Medusa.
  const cache = (globalThis as { caches?: { default?: Cache } }).caches?.default
  if (!cache) return readLive<T>(path, query)

  // Every Worker on your domain shares this cache, so another shop or a test version must not find these answers.
  const key = new URL(path, MEDUSA_BACKEND_URL)
  key.searchParams.set("shop", MEDUSA_PUBLISHABLE_KEY ?? "")
  for (const [name, value] of Object.entries(query)) key.searchParams.set(name, String(value))
  const kept = await cache.match(key)
  if (kept) return kept.json()

  const answer = await readLive<T>(path, query)
  const keep = cache.put(key, new Response(JSON.stringify(answer), { headers: { "Cache-Control": `max-age=${FRESH}` } }))
  visit.locals.cfContext.waitUntil(keep.catch((error) => console.error(error)))
  return answer
}
