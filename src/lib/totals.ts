import type { HttpTypes } from "@medusajs/types"

type Priced = Pick<
  HttpTypes.StoreCart,
  | "currency_code"
  | "total"
  | "tax_total"
  | "item_subtotal"
  | "original_item_total"
  | "original_shipping_total"
  | "shipping_subtotal"
  | "discount_total"
> & {
  /** In the answer of the Store API, but not in its types yet. */
  discount_subtotal?: number
  items?: { is_tax_inclusive?: boolean }[] | null
}

export type Totals = {
  currency: string
  items: number
  delivery: number
  discount: number
  tax: number
  /** True when the lines above already contain the tax, as shoppers in the EU and UK expect. */
  taxIncluded: boolean
  total: number
}

/** The lines of a price summary. They always add up: items + delivery - discount (+ tax, when it is not included) = total. */
export function totals(of: Priced): Totals {
  const taxIncluded = Boolean(of.items?.length) && of.items!.every((i) => i.is_tax_inclusive)
  return {
    currency: of.currency_code,
    items: (taxIncluded ? of.original_item_total : of.item_subtotal) ?? 0,
    delivery: (taxIncluded ? of.original_shipping_total : of.shipping_subtotal) ?? 0,
    discount: (taxIncluded ? of.discount_total : of.discount_subtotal) ?? 0,
    tax: of.tax_total ?? 0,
    taxIncluded,
    total: of.total ?? 0,
  }
}
