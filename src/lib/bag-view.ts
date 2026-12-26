import type { HttpTypes } from "@medusajs/types"

import { totals, type Totals } from "@/lib/totals"

/** What the bag looks like on screen: only the fields the browser needs. */
export type BagLine = {
  id: string
  title: string
  href: string
  detail: string | null
  image: string | null
  quantity: number
  total: number
  original: number | null
}
/** A discount on the bag. One that Medusa adds by itself cannot be taken off. */
export type BagCode = { code: string; automatic: boolean }
export type BagView = { lines: BagLine[]; count: number; totals: Totals | null; codes: BagCode[] }

type Source = Pick<HttpTypes.StoreCart, "items"> | Pick<HttpTypes.StoreOrder, "items">

export function bagLines(source: Source): BagLine[] {
  return (source.items ?? []).map((item) => {
    // Shown with tax when the shop's prices include it, so the lines add up to the summary beside them.
    const inclusive = (item as { is_tax_inclusive?: boolean }).is_tax_inclusive
    const total = (inclusive ? item.total : item.subtotal) ?? item.unit_price * item.quantity
    const original = (inclusive ? item.original_total : item.original_subtotal) ?? total
    return {
      id: item.id,
      title: item.product_title ?? item.title,
      href: `/products/${item.product_handle}?variant=${item.variant_id}`,
      detail: item.variant_title && item.variant_title !== "Default variant" ? item.variant_title : null,
      image: (item.variant as { thumbnail?: string | null } | undefined)?.thumbnail ?? item.thumbnail ?? null,
      quantity: item.quantity,
      total,
      original: original > total ? original : null,
    }
  })
}

export function bagView(cart: HttpTypes.StoreCart | null): BagView {
  if (!cart) return { lines: [], count: 0, totals: null, codes: [] }
  const lines = bagLines(cart)
  const codes = (cart.promotions ?? []).flatMap((p) => (p.code ? [{ code: p.code, automatic: Boolean(p.is_automatic) }] : []))
  return { lines, count: lines.reduce((sum, l) => sum + l.quantity, 0), totals: totals(cart), codes }
}
