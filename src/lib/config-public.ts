/** Settings that the browser may see too. */
import { PUBLIC_LOCALE, PUBLIC_STRIPE_KEY } from "astro:env/client"

/** Used to write prices and dates. */
export const locale = PUBLIC_LOCALE

/** The publishable key. The secret key belongs in your Medusa backend. */
export const stripeKey = PUBLIC_STRIPE_KEY || null
