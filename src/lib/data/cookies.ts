import type { Visit } from "@/lib/data/request"

const COUNTRY = "country"
const CART = "_medusa_cart_id"
const SESSION = "_medusa_jwt"
const DEMO_BAG = "demo_bag"
const DEMO_ORDER = "demo_order"
const DEMO_SESSION = "demo_session"
const DEMO_ACCOUNT = "demo_account"
const DEMO_ORDERS = "demo_orders"

const DAY = 60 * 60 * 24

// "lax", not "strict": a customer who pays with iDEAL or Bancontact comes back from another site,
// and a strict cookie would not be sent on that visit, so the order could not be finished.
const options = (days: number) => ({
  httpOnly: true,
  sameSite: "lax" as const,
  secure: import.meta.env.PROD,
  path: "/",
  maxAge: Math.floor(days * DAY),
})

const read = (visit: Visit, name: string) => visit.cookies.get(name)?.value
const write = (visit: Visit, name: string, value: string, days: number) => visit.cookies.set(name, value, options(days))
const remove = (visit: Visit, name: string) => visit.cookies.delete(name, { path: "/" })

export const getCountryCookie = (visit: Visit) => read(visit, COUNTRY)
export const setCountryCookie = (visit: Visit, country: string) => write(visit, COUNTRY, country, 365)

/** The key to the visitor's cart. It becomes part of an address in Medusa, so anything that is not an id counts as none. */
export const getCartId = (visit: Visit) => {
  const id = read(visit, CART)
  return id && /^[\w-]+$/.test(id) ? id : undefined
}
export const setCartId = (visit: Visit, id: string) => write(visit, CART, id, 30)
export const removeCartId = (visit: Visit) => remove(visit, CART)

/** Medusa's token for a signed-in customer. The browser keeps it, but no script on the page can read it. */
export const getSession = (visit: Visit) => read(visit, SESSION)
export const setSession = (visit: Visit, token: string, seconds: number) => write(visit, SESSION, token, seconds / DAY)
export const removeSession = (visit: Visit) => remove(visit, SESSION)

// Demo mode only. Everything a visitor does lives in their own cookies, never in the server's memory.

// A browser drops a cookie over 4 kB without a word, so this says so first.
const ROOM = 3700

const readJson = (visit: Visit, name: string) => {
  const text = read(visit, name)
  return text && Buffer.from(text, "base64url").toString()
}

/** `false` when it does not fit in a cookie. Then nothing has changed. */
function writeJson(visit: Visit, name: string, json: string, days: number): boolean {
  const text = Buffer.from(json).toString("base64url")
  if (text.length > ROOM) return false
  write(visit, name, text, days)
  return true
}

export const getDemoBag = (visit: Visit) => readJson(visit, DEMO_BAG)
export const setDemoBag = (visit: Visit, bag: unknown) => writeJson(visit, DEMO_BAG, JSON.stringify(bag), 7)
export const removeDemoBag = (visit: Visit) => remove(visit, DEMO_BAG)
export const getDemoOrder = (visit: Visit) => readJson(visit, DEMO_ORDER)
export const setDemoOrder = (visit: Visit, json: string) => writeJson(visit, DEMO_ORDER, json, 1)

export const getDemoSession = (visit: Visit) => read(visit, DEMO_SESSION)
export const setDemoSession = (visit: Visit) => write(visit, DEMO_SESSION, "1", 1)
export const removeDemoSession = (visit: Visit) => remove(visit, DEMO_SESSION)
export const getDemoAccount = (visit: Visit) => read(visit, DEMO_ACCOUNT)
export const setDemoAccount = (visit: Visit, value: string) => write(visit, DEMO_ACCOUNT, value, 7)
export const getDemoOrders = (visit: Visit) => read(visit, DEMO_ORDERS)
export const setDemoOrders = (visit: Visit, value: string) => write(visit, DEMO_ORDERS, value, 7)
