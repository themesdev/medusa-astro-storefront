import type { FetchError } from "@medusajs/js-sdk"
import type { HttpTypes } from "@medusajs/types"

import { isDemo, sdk } from "@/lib/config"
import { getCartId, getDemoBag } from "@/lib/data/cookies"
import { once, type Visit } from "@/lib/data/request"
import { readLive } from "@/lib/data/store"
import { demoDelivery, readBag, toCart } from "@/lib/demo/cart"

export const CART_FIELDS =
  "*items,*items.product,*items.variant,*region,*shipping_address,*shipping_methods,*promotions,*payment_collection,*payment_collection.payment_sessions,+completed_at"

export const isNotFound = (error: unknown) => (error as FetchError | null)?.status === 404
export const isUnauthorized = (error: unknown) => (error as FetchError | null)?.status === 401

type Cart = HttpTypes.StoreCart & { completed_at?: string | Date | null }

/** The cart this browser holds the key to, also when it has just become an order. */
export const getAnyCart = (visit: Visit) =>
  once(visit, "cart", async (): Promise<Cart | null> => {
    if (isDemo) return toCart(readBag(getDemoBag(visit)))
    const id = getCartId(visit)
    if (!id) return null
    try {
      const { cart } = await readLive<{ cart: Cart }>(`/store/carts/${encodeURIComponent(id)}`, { fields: CART_FIELDS })
      return cart
    } catch (error) {
      if (isNotFound(error)) return null
      throw error
    }
  })

/** The visitor's bag, or `null` when they have none yet. A paid cart stays in Medusa; the visitor starts with an empty bag. */
export async function getCart(visit: Visit): Promise<HttpTypes.StoreCart | null> {
  const cart = await getAnyCart(visit)
  return cart?.completed_at ? null : cart
}

export type DeliveryOption = { id: string; name: string; amount: number }

export async function listDeliveryOptions(cart: HttpTypes.StoreCart): Promise<DeliveryOption[]> {
  if (isDemo) return demoDelivery(cart)
  const { shipping_options } = await sdk.store.fulfillment.listCartOptions({ cart_id: cart.id })
  const priced = await Promise.all(
    shipping_options.map(async (o) => {
      if (o.price_type !== "calculated") return o
      // Carriers that work out the price for this address. One that cannot is left out.
      return sdk.store.fulfillment
        .calculate(o.id, { cart_id: cart.id })
        .then((r) => r.shipping_option)
        .catch(() => null)
    }),
  )
  return priced.flatMap((o) => (o && typeof o.amount === "number" ? [{ id: o.id, name: o.name, amount: o.amount }] : []))
}

export async function listPaymentProviders(cart: HttpTypes.StoreCart): Promise<string[]> {
  if (isDemo) return ["pp_system_default"]
  if (!cart.region_id) return []
  const { payment_providers } = await sdk.store.payment.listPaymentProviders({ region_id: cart.region_id })
  return payment_providers.map((p) => p.id)
}
