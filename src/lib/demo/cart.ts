// The demo bag and order. A visitor's cookie holds what they chose and nothing else; prices, stock and totals are
// always worked out here, on the server, so editing the cookie cannot change what something costs.
import type { HttpTypes } from "@medusajs/types"

import { demoProducts, demoRegions, inCurrency } from "@/lib/demo/catalog"

const TAX_RATE = 0.21
const FREE_FROM = 150
const MAX_LINES = 20

/** Tells a visitor of the demo shop which codes there are to try. */
export const demoHint = "Demo shop: WELCOME10 works, SUMMER25 has ended."

/** The codes of the demo shop: one that works, and one that is over. */
export const demoCodes = [
  { code: "WELCOME10", percent: 10, ended: false },
  { code: "SUMMER25", percent: 25, ended: true },
]

export type DemoAddress = Pick<
  HttpTypes.StoreCartAddress,
  "first_name" | "last_name" | "address_1" | "address_2" | "postal_code" | "city" | "province" | "country_code" | "phone"
>
export type DemoBag = {
  country: string
  lines: { id: string; n: number }[]
  email?: string
  address?: DemoAddress
  delivery?: string
  code?: string
}
export type DemoOrder = DemoBag & { id: string; number: number; date: string; status?: string }

const delivery = [
  { id: "so_standard", name: "Standard, 1 to 3 working days", price: 5 },
  { id: "so_pickup", name: "Collect from a parcel point", price: 3 },
]

const round = (n: number) => Math.round(n * 100) / 100
const taxIn = (n: number) => round(n - n / (1 + TAX_RATE))

function parse(json: string | undefined): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(json ?? "")
    return value && typeof value === "object" ? (value as Record<string, unknown>) : null
  } catch {
    return null
  }
}

export function readBag(json: string | undefined): DemoBag | null {
  const bag = parse(json)
  if (!bag || !Array.isArray(bag.lines)) return null
  const lines = bag.lines
    .filter((l) => typeof l?.id === "string" && Number.isInteger(l.n) && l.n > 0)
    .slice(0, MAX_LINES)
    .map((l) => ({ id: l.id as string, n: l.n as number }))
  return { ...(bag as DemoBag), country: String(bag.country ?? "nl"), lines }
}

/** How many of a variant there are. `null` when there is no such variant. */
export function demoStock(id: string): number | null {
  const variant = demoProducts("eur")
    .flatMap((p) => p.variants ?? [])
    .find((v) => v.id === id)
  return variant ? (variant.inventory_quantity ?? 0) : null
}

const regionOf = (countryCode: string) => demoRegions.find((r) => r.countries?.some((c) => c.iso_2 === countryCode)) ?? demoRegions[0]

export function toCart(bag: DemoBag | null): HttpTypes.StoreCart | null {
  if (!bag) return null
  const region = regionOf(bag.country)
  const currency = region.currency_code
  const products = demoProducts(currency)
  const promo = demoCodes.find((c) => c.code === bag.code && !c.ended)

  const items = bag.lines.flatMap(({ id, n }) => {
    const product = products.find((p) => p.variants?.some((v) => v.id === id))
    const variant = product?.variants?.find((v) => v.id === id)
    if (!product || !variant) return []
    const quantity = Math.min(n, variant.inventory_quantity ?? 0)
    if (quantity < 1) return []
    const unit = variant.calculated_price!.calculated_amount!
    const original = unit * quantity
    const total = round(original * (1 - (promo?.percent ?? 0) / 100))
    return [
      {
        id: `line_${id}`,
        title: product.title,
        product_title: product.title,
        product_handle: product.handle,
        variant_id: id,
        variant_title: variant.title,
        variant,
        thumbnail: variant.metadata?.image,
        quantity,
        unit_price: unit,
        total,
        original_total: original,
        subtotal: round(total - taxIn(total)),
        is_tax_inclusive: true,
        requires_shipping: true,
      },
    ]
  })

  const itemTotal = round(items.reduce((sum, i) => sum + i.total, 0))
  const originalTotal = items.reduce((sum, i) => sum + i.original_total, 0)
  const option = delivery.find((d) => d.id === bag.delivery)
  const deliveryTotal = option ? deliveryPrice(option, originalTotal, currency) : 0
  const total = round(itemTotal + deliveryTotal)

  return {
    id: "demo",
    currency_code: currency,
    region_id: region.id,
    region,
    email: bag.email,
    items,
    shipping_address: bag.address,
    shipping_methods: option
      ? [{ id: "sm_demo", shipping_option_id: option.id, name: option.name, amount: deliveryTotal, total: deliveryTotal }]
      : [],
    promotions: promo ? [{ id: promo.code, code: promo.code, is_automatic: false }] : [],
    item_total: itemTotal,
    item_subtotal: round(itemTotal - taxIn(itemTotal)),
    original_item_total: originalTotal,
    shipping_total: deliveryTotal,
    shipping_subtotal: round(deliveryTotal - taxIn(deliveryTotal)),
    original_shipping_total: deliveryTotal,
    discount_total: round(originalTotal - itemTotal),
    discount_subtotal: round(originalTotal - itemTotal - taxIn(originalTotal - itemTotal)),
    tax_total: taxIn(total),
    total,
  } as unknown as HttpTypes.StoreCart
}

const deliveryPrice = (option: { price: number }, itemTotal: number, currency: string) =>
  itemTotal >= inCurrency(FREE_FROM, currency) ? 0 : inCurrency(option.price, currency)

export const demoDelivery = (cart: HttpTypes.StoreCart) =>
  delivery.map((o) => ({ id: o.id, name: o.name, amount: deliveryPrice(o, cart.original_item_total ?? 0, cart.currency_code) }))

export function writeOrder(bag: DemoBag): { id: string; json: string; order: DemoOrder } {
  const id = `demo_${crypto.randomUUID().replaceAll("-", "")}`
  const order: DemoOrder = { ...bag, id, number: 1000 + Math.floor(Math.random() * 9000), date: new Date().toISOString() }
  return { id, json: JSON.stringify(order), order }
}

/** The order in this visitor's cookie, and only when the id matches. */
export function readOrder(json: string | undefined, id: string): HttpTypes.StoreOrder | null {
  const order = parse(json) as DemoOrder | null
  if (!order || order.id !== id) return null
  const cart = toCart(readBag(json))
  return (
    cart &&
    ({ ...cart, id, display_id: order.number, created_at: order.date, fulfillment_status: order.status } as unknown as HttpTypes.StoreOrder)
  )
}
