import { locale } from "@/lib/config-public"

/** Medusa v2 stores amounts in major units: 89.5 is €89.50. */
export function money(amount: number, currency: string) {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    trailingZeroDisplay: "stripIfInteger",
  } as Intl.NumberFormatOptions).format(amount)
}
