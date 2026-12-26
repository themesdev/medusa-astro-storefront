import type { HttpTypes } from "@medusajs/types"

type Product = HttpTypes.StoreProduct
type Variant = HttpTypes.StoreProductVariant

export type VariantPrice = { amount: number; original: number | null; currency: string }

/** The price a customer pays in their region. Tax is included when the region says so. */
export function variantPrice(variant: Variant): VariantPrice | null {
  const p = variant.calculated_price
  if (!p?.currency_code) return null
  const amount = p.calculated_amount_with_tax ?? p.calculated_amount
  const original = p.original_amount_with_tax ?? p.original_amount
  if (typeof amount !== "number") return null
  return {
    amount,
    original: typeof original === "number" && original > amount ? original : null,
    currency: p.currency_code,
  }
}

/** The lowest price of a product, and whether its variants differ in price ("From €89"). */
export function productPrice(product: Product): (VariantPrice & { from: boolean }) | null {
  const prices = (product.variants ?? []).map(variantPrice).filter((p) => p !== null)
  if (prices.length === 0) return null
  const lowest = prices.reduce((a, b) => (b.amount < a.amount ? b : a))
  return { ...lowest, from: prices.some((p) => p.amount !== lowest.amount) }
}

/** Units that can still be ordered. `null` means Medusa does not limit it. */
export function variantStock(variant: Variant): number | null {
  if (!variant.manage_inventory || variant.allow_backorder) return null
  return Math.max(0, variant.inventory_quantity ?? 0)
}

export const isSoldOut = (product: Product) =>
  (product.variants ?? []).length > 0 && (product.variants ?? []).every((v) => variantStock(v) === 0)

/** `{ Colour: "Olive", Size: "22 L" }` */
export function variantOptions(variant: Variant): Record<string, string> {
  const pairs = (variant.options ?? []).flatMap((o) => (o.option?.title ? [[o.option.title, o.value] as const] : []))
  return Object.fromEntries(pairs)
}

/** The options a customer can choose from, in the order Medusa gives them. */
export function productOptions(product: Product): { title: string; values: string[] }[] {
  const found = new Map<string, Map<string, number>>()
  for (const variant of product.variants ?? []) {
    for (const o of variant.options ?? []) {
      if (!o.option?.title) continue
      const values = found.get(o.option.title) ?? new Map<string, number>()
      values.set(o.value, (o as { rank?: number }).rank ?? values.get(o.value) ?? values.size)
      found.set(o.option.title, values)
    }
  }
  return [...found].map(([title, values]) => ({
    title,
    values: [...values].sort((a, b) => a[1] - b[1]).map(([value]) => value),
  }))
}

export function findVariant(product: Product, chosen: Record<string, string>): Variant | undefined {
  return (product.variants ?? []).find((v) => Object.entries(variantOptions(v)).every(([title, value]) => chosen[title] === value))
}
