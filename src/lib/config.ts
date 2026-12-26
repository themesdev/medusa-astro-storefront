import Medusa from "@medusajs/js-sdk"
import { DEFAULT_COUNTRY, MEDUSA_BACKEND_URL, MEDUSA_PUBLISHABLE_KEY, PASSWORD_RESET_EMAILS, SITE_URL } from "astro:env/server"

/**
 * Demo mode: no backend is set, so the shop runs on the sample catalogue in `lib/demo`.
 * The choice is made once, here. With a backend set, nothing ever falls back to sample data:
 * a failing request shows an error page instead of products you do not sell.
 */
export const isDemo = !MEDUSA_BACKEND_URL

export const sdk = new Medusa({
  baseUrl: MEDUSA_BACKEND_URL || "http://localhost:9000",
  publishableKey: MEDUSA_PUBLISHABLE_KEY,
  // One server serves many visitors, so this client never remembers who signed in.
  // Each request for a customer gets its own token, from `authHeaders()` in `lib/data/customer.ts`.
  auth: { type: "jwt", jwtTokenStorageMethod: "nostore" },
})

/** Medusa makes the password link, but your backend has to email it. Until it does, the shop says so (see the README). */
export const sendsPasswordLinks = isDemo || PASSWORD_RESET_EMAILS

/** The country a first-time visitor shops in, until they choose another one. */
export const defaultCountry = DEFAULT_COUNTRY.toLowerCase()

export const siteUrl = SITE_URL.replace(/\/$/, "")
