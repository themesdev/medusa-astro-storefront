import { defineAction, type ActionAPIContext } from "astro:actions"
import { z } from "zod"

import { isDemo, sdk } from "@/lib/config"
import { getCart, listDeliveryOptions, listPaymentProviders } from "@/lib/data/cart"
import { getDemoBag, setCountryCookie, setDemoBag } from "@/lib/data/cookies"
import { authHeaders, getCustomer } from "@/lib/data/customer"
import { regionFor } from "@/lib/data/regions"
import { forget } from "@/lib/data/request"
import { readBag } from "@/lib/demo/cart"
import * as fields from "@/lib/forms"
import { CHECK_FIELDS, parseForm, type FormState } from "@/lib/forms"
import { placeOrder } from "@/lib/place-order"

const NOT_CHARGED = "Something went wrong on our side. Nothing has been charged. Please try again."
const DEMO_FULL = "The demo keeps this in one small cookie, and it does not fit. Use shorter text."

const Details = z.object({ email: fields.email, ...fields.address })

/** Step 1: who it is for and where it goes. */
async function details(form: FormData, visit: ActionAPIContext): Promise<FormState> {
  const { data, values, state } = parseForm(Details, form)
  if (state) return state
  const { email, ...address } = data
  try {
    const cart = await getCart(visit)
    if (!cart?.items?.length) return { errors: {}, message: null, to: "/cart" }
    const region = await regionFor(visit, address.country_code)
    if (!region) return { errors: { country_code: "Choose a country from the list." }, message: CHECK_FIELDS, values }
    if (isDemo) {
      const bag = readBag(getDemoBag(visit))!
      if (!setDemoBag(visit, { ...bag, email, address, country: address.country_code, delivery: undefined }))
        return { errors: {}, message: DEMO_FULL, values }
    } else {
      // Signed in after the bag was started, or the hand-over failed then: the order has to end up in the account.
      const customer = await getCustomer(visit)
      if (customer && cart.customer_id !== customer.id) await sdk.store.cart.transferCart(cart.id, {}, authHeaders(visit))
      // Another region means another currency and other taxes. Medusa works out the new prices first.
      if (region.id !== cart.region_id) await sdk.store.cart.update(cart.id, { region_id: region.id })
      await sdk.store.cart.update(cart.id, { email, shipping_address: address, billing_address: address })
    }
  } catch (error) {
    console.error(error)
    return { errors: {}, message: NOT_CHARGED, values }
  }
  setCountryCookie(visit, address.country_code)
  return { errors: {}, message: null, to: "/checkout?step=delivery" }
}

/** Step 2: how it gets there. The options come from Medusa, for this address. */
async function delivery(form: FormData, visit: ActionAPIContext): Promise<FormState> {
  const chosen = String(form.get("option") ?? "")
  try {
    const cart = await getCart(visit)
    if (!cart?.items?.length) return { errors: {}, message: null, to: "/cart" }
    const options = await listDeliveryOptions(cart)
    if (!options.some((o) => o.id === chosen)) return { errors: { option: "Choose how you want to receive your order." }, message: null }
    if (isDemo) setDemoBag(visit, { ...readBag(getDemoBag(visit))!, delivery: chosen })
    else await sdk.store.cart.addShippingMethod(cart.id, { option_id: chosen })
  } catch (error) {
    console.error(error)
    return { errors: {}, message: NOT_CHARGED }
  }
  return { errors: {}, message: null, to: "/checkout?step=payment" }
}

type PaymentStart = { clientSecret: string | null; error: string | null }

/**
 * Step 3: tell Medusa which payment provider this order uses. Medusa works out the amount from its own cart, so the
 * browser never sends a price. For Stripe this returns the secret that its payment form needs.
 */
async function startPayment(provider: string, visit: ActionAPIContext): Promise<PaymentStart> {
  try {
    const cart = await getCart(visit)
    if (!cart?.items?.length) return { clientSecret: null, error: "Your bag is empty." }
    // A discount can cover everything. Then there is nothing to pay, and Medusa asks for no payment.
    if (isDemo || cart.total === 0) return { clientSecret: null, error: null }
    const providers = await listPaymentProviders(cart)
    if (!providers.includes(provider)) return { clientSecret: null, error: "This way of paying is not available." }
    const { payment_collection } = await sdk.store.payment.initiatePaymentSession(cart, { provider_id: provider })
    const session = payment_collection.payment_sessions?.find((s) => s.provider_id === provider)
    const secret = session?.data?.client_secret
    return { clientSecret: typeof secret === "string" ? secret : null, error: null }
  } catch (error) {
    console.error(error)
    return { clientSecret: null, error: NOT_CHARGED }
  }
}

const provider = (form: FormData) => String(form.get("method") ?? "")

export const checkout = {
  details: defineAction({ accept: "form", handler: details }),
  delivery: defineAction({ accept: "form", handler: delivery }),
  /** For the Stripe form, which needs a secret before it can ask for a card. */
  startPayment: defineAction({ accept: "form", handler: (form, visit) => startPayment(provider(form), visit) }),
  /** For Stripe, after the bank said yes. Medusa checks that it really did. */
  place: defineAction({ accept: "form", handler: (_, visit) => placeOrder(visit) }),
  /** For ways of paying without a form of their own: start and finish in one go. */
  pay: defineAction({
    accept: "form",
    handler: async (form, visit) => {
      const { error, clientSecret } = await startPayment(provider(form), visit)
      if (error) return { to: null, error }
      // Pressed before the page was ready, or without JavaScript. Stripe needs its own form on the page.
      if (clientSecret) return { to: null, error: "The payment form was not there yet. Wait a moment and try again." }
      forget(visit)
      return placeOrder(visit)
    },
  }),
}
