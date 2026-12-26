import type { HttpTypes } from "@medusajs/types"

import { isDemo } from "@/lib/config"
import { isNotFound } from "@/lib/data/cart"
import { getDemoOrder } from "@/lib/data/cookies"
import type { Visit } from "@/lib/data/request"
import { readLive } from "@/lib/data/store"
import { readOrder } from "@/lib/demo/cart"

/**
 * One order, by its Medusa id. The id is long and random, and it is the only key to this page:
 * do not make orders findable by order number or email without a login.
 */
export async function getOrder(visit: Visit, id: string): Promise<HttpTypes.StoreOrder | null> {
  if (isDemo) return readOrder(getDemoOrder(visit), id)
  try {
    const { order } = await readLive<HttpTypes.StoreOrderResponse>(`/store/orders/${encodeURIComponent(id)}`, {
      fields: "*items,*items.product,*items.variant,*shipping_address,*shipping_methods,*payment_collections",
    })
    return order
  } catch (error) {
    if (isNotFound(error)) return null
    throw error
  }
}
