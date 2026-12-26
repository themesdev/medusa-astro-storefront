import type { HttpTypes } from "@medusajs/types"

import { isDemo } from "@/lib/config"
import { isUnauthorized } from "@/lib/data/cart"
import { getDemoAccount, getDemoOrders, getDemoSession, getSession } from "@/lib/data/cookies"
import { getOrder } from "@/lib/data/orders"
import { once, type Visit } from "@/lib/data/request"
import { readLive } from "@/lib/data/store"
import { readAccount, readOrders, toCustomer } from "@/lib/demo/account"

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` })

/** Goes with every request that is about the signed-in customer. Never sent to the browser. */
export function authHeaders(visit: Visit): Record<string, string> {
  const token = getSession(visit)
  return token ? bearer(token) : {}
}

/** Who is signed in, or `null`. Medusa checks the token each time, so an old or made-up one is worth nothing. */
export const getCustomer = (visit: Visit) =>
  once(visit, "customer", async (): Promise<HttpTypes.StoreCustomer | null> => {
    if (isDemo) {
      const account = getDemoSession(visit) ? readAccount(getDemoAccount(visit)) : null
      return account && toCustomer(account)
    }
    if (!getSession(visit)) return null
    try {
      const { customer } = await readLive<HttpTypes.StoreCustomerResponse>(
        "/store/customers/me",
        { fields: "*addresses" },
        authHeaders(visit),
      )
      return customer
    } catch (error) {
      if (isUnauthorized(error)) return null
      throw error
    }
  })

/** Where a page that needs an account sends anyone else. After signing in they come back to `path`. */
export const signInFor = (path: string) => `/account/sign-in?next=${encodeURIComponent(path)}`

export const ORDERS_PER_PAGE = 10
// Only what the list shows. The page of one order asks for the rest.
const ORDER_FIELDS = "id,display_id,status,fulfillment_status,created_at,currency_code,total,*items,*items.variant"

type OrderQuery = { id?: string; limit: number; offset: number }

/** Medusa gives a customer their own orders only, also when asked for one by its id. */
async function findOrders(visit: Visit, query: OrderQuery): Promise<{ orders: HttpTypes.StoreOrder[]; count: number }> {
  if (isDemo) {
    const orders = readOrders(getDemoOrders(visit)).filter((o) => !query.id || o.id === query.id)
    return { orders: orders.slice(query.offset, query.offset + query.limit), count: orders.length }
  }
  const { orders, count } = await readLive<HttpTypes.StoreOrderListResponse>(
    "/store/orders",
    { ...query, order: "-created_at", fields: ORDER_FIELDS },
    authHeaders(visit),
  )
  return { orders, count }
}

export const listMyOrders = (visit: Visit, page: number) =>
  findOrders(visit, { limit: ORDERS_PER_PAGE, offset: (page - 1) * ORDERS_PER_PAGE })

/** One order with all its amounts, and only when it is in this customer's own list. */
export async function getMyOrder(visit: Visit, id: string): Promise<HttpTypes.StoreOrder | null> {
  const [mine] = (await findOrders(visit, { id, limit: 1, offset: 0 })).orders
  if (!mine || isDemo) return mine ?? null
  const order = await getOrder(visit, id)
  return order && { ...order, status: mine.status, fulfillment_status: mine.fulfillment_status }
}

/** Where an order is, in words a customer uses. */
export function orderStatus(order: HttpTypes.StoreOrder): string {
  if (order.status === "canceled") return "Cancelled"
  switch (order.fulfillment_status) {
    case "delivered":
      return "Delivered"
    case "shipped":
    case "partially_delivered":
      return "On its way"
    case "partially_shipped":
      return "Partly on its way"
    default:
      return "Received"
  }
}
