import { z } from "zod"

export type FormState = {
  errors: Record<string, string>
  message: string | null
  /** What was typed, so a mistake in one field does not empty the others. Never a password. */
  values?: Record<string, string>
  /** Set when it worked and the visitor stays on the page. */
  done?: string
  /** Where to go now that it worked. `middleware.ts` does it for plain forms. */
  to?: string
}

export const emptyForm: FormState = { errors: {}, message: null }

export const TRY_AGAIN = "Something went wrong on our side. Please try again."
/** What a form shows after it was sent. Pass it `Astro.getActionResult(…)`. */
export function formState(result: { data?: FormState; error?: unknown } | undefined): FormState {
  if (!result) return emptyForm
  return result.data ?? { errors: {}, message: TRY_AGAIN }
}

export const CHECK_FIELDS = "Check the fields marked below."

const line = (name: string, max = 120) => z.string().trim().min(1, `Enter ${name}.`).max(max, "This is too long.")
const optional = z.string().trim().max(120, "This is too long.").optional()

export const email = z.email("Enter an email address like name@example.com.").max(200, "This is too long.")
export const newPassword = z.string().min(8, "Use at least 8 characters.").max(200, "This is too long.")
export const name = { first_name: line("your first name"), last_name: line("your last name") }
export const phone = optional
export const address = {
  ...name,
  address_1: line("your street and house number"),
  address_2: optional,
  postal_code: line("your postcode", 16),
  city: line("your town or city"),
  province: optional,
  country_code: z.string().length(2, "Choose a country."),
  phone,
}

type Parsed<T> = { data: T; values: Record<string, string>; state: null } | { data: null; values: Record<string, string>; state: FormState }

/** What was typed, without the password. */
export const typed = (form: FormData): Record<string, string> =>
  Object.fromEntries([...form].flatMap(([k, v]) => (typeof v === "string" && k !== "password" ? [[k, v]] : [])))

/** Checks a form. With a mistake in it you get the state to show, with one message per field. */
export function parseForm<T>(schema: z.ZodType<T>, form: FormData): Parsed<T> {
  const values = typed(form)
  const parsed = schema.safeParse({ ...Object.fromEntries(form), ...(values.email ? { email: values.email.trim() } : {}) })
  if (parsed.success) return { data: parsed.data, values, state: null }
  const errors: Record<string, string> = {}
  for (const issue of parsed.error.issues) errors[String(issue.path[0])] ??= issue.message
  return { data: null, values, state: { errors, message: CHECK_FIELDS, values } }
}

/** Where to go after signing in. Only a page of this shop: an address of another site gives `null`. */
export function localPath(value: unknown): string | null {
  if (typeof value !== "string" || !value.startsWith("/")) return null
  try {
    // The same reading as a browser, so "//evil.example", "/\evil.example" and hidden tabs do not get through.
    const url = new URL(value, "http://shop.invalid")
    return url.origin === "http://shop.invalid" && !url.pathname.startsWith("//") ? url.pathname + url.search : null
  } catch {
    return null
  }
}
