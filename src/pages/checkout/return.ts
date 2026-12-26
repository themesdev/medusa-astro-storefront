import type { APIRoute } from "astro"

import { getAnyCart } from "@/lib/data/cart"
import { placeOrder } from "@/lib/place-order"

/**
 * Where iDEAL, Bancontact and other banks send a customer back to. The payment in the address has to be the one Medusa
 * started for this visitor's own cart. Whether it was really paid is something Medusa checks with Stripe, not this page.
 * Stripe may have told Medusa first. Then the cart is an order already, and asking again gives that same order.
 */
export const GET: APIRoute = async (visit) => {
  const search = visit.url.searchParams
  const payment = search.get("payment_intent")
  const sessions = (await getAnyCart(visit))?.payment_collection?.payment_sessions ?? []
  const mine = Boolean(payment) && sessions.some((s) => s.data?.id === payment)
  if (!mine || search.get("redirect_status") === "failed") return visit.redirect("/checkout?step=payment&payment=failed")
  const { to } = await placeOrder(visit)
  return visit.redirect(to ?? "/checkout?step=payment&payment=unsure")
}
