import type { APIContext } from "astro"

/** The visit that is being answered. Pages pass `Astro`, actions and endpoints pass their context. */
export type Visit = Pick<APIContext, "cookies" | "locals">

/**
 * Looks something up once per visit, however many components ask for it. The answers live in `locals`, which belongs to
 * this request only. Never put them in a variable of a module: one server answers many visitors at the same time.
 */
export function once<T>(visit: Visit, key: string, load: () => Promise<T>): Promise<T> {
  const memo = (visit.locals.memo ??= new Map())
  if (!memo.has(key)) memo.set(key, load())
  return memo.get(key) as Promise<T>
}

/** After a change to a bag, an account or a country, the next question gets a fresh answer. */
export const forget = (visit: Visit) => visit.locals.memo?.clear()
