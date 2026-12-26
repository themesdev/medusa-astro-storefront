import { isDemo, sdk } from "@/lib/config"
import { getCartId, getDemoBag, getDemoOrders, removeCartId, removeDemoBag, setDemoOrder, setDemoOrders } from "@/lib/data/cookies"
import { getCustomer } from "@/lib/data/customer"
import { forget, type Visit } from "@/lib/data/request"
import { addOrder } from "@/lib/demo/account"
import { readBag, writeOrder } from "@/lib/demo/cart"

/** Set when an order is there. Otherwise `error` says what to tell the customer. */
export type Placed = { to: string; error: null } | { to: null; error: string }

const no = (error: string): Placed => ({ to: null, error })

/** The last step. Medusa checks the payment and turns the cart into an order. Asking twice gives the same order. */
export async function placeOrder(visit: Visit): Promise<Placed> {
  if (isDemo) {
    const bag = readBag(getDemoBag(visit))
    if (!bag?.lines.length || !bag.address || !bag.delivery) return no("Fill in your address and choose a delivery first.")
    const { id, json, order } = writeOrder(bag)
    if (!setDemoOrder(visit, json)) return no("The demo keeps your order in one small cookie, and it does not fit. Use shorter text.")
    if (await getCustomer(visit)) setDemoOrders(visit, addOrder(getDemoOrders(visit), order))
    removeDemoBag(visit)
    forget(visit)
    return { to: `/orders/${id}`, error: null }
  }

  const id = getCartId(visit)
  if (!id) return no("Your bag is empty.")
  try {
    const result = await sdk.store.cart.complete(id)
    if (result.type !== "order") {
      const message = result.error?.message ?? ""
      if (/inventory|stock/i.test(message)) return no("Something in your bag has just sold out. Change your bag and try again.")
      return no("Your payment did not go through. Nothing has been ordered. Please try again or pay another way.")
    }
    removeCartId(visit)
    forget(visit)
    return { to: `/orders/${result.order.id}`, error: null }
  } catch (error) {
    console.error(error)
    return no("We could not place your order. Please try again. If you have already paid, your payment is kept with this bag.")
  }
}
