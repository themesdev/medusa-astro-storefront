import type { HttpTypes } from "@medusajs/types"

const parts = [
  "first_name",
  "last_name",
  "address_1",
  "address_2",
  "postal_code",
  "city",
  "province",
  "country_code",
  "phone",
] as const satisfies (keyof HttpTypes.StoreCustomerAddress)[]

type Part = (typeof parts)[number]

/** An address as the fields of a form: only what the form needs, and never `null`. */
export const addressValues = (a: Partial<Record<Part, string | null>>) =>
  Object.fromEntries(parts.map((p) => [p, a[p] ?? ""])) as Record<Part, string>
