import assert from "node:assert/strict"
import { test } from "node:test"

import { totals } from "../src/lib/totals.ts"

const cents = (n: number) => Math.round(n * 100)
const adds = (t: ReturnType<typeof totals>) => cents(t.items + t.delivery - t.discount + (t.taxIncluded ? 0 : t.tax)) === cents(t.total)

test("tax inclusive: the lines add up to the total", () => {
  const t = totals({
    currency_code: "eur",
    total: 113.9,
    tax_total: 19.77,
    discount_total: 12.1,
    discount_subtotal: 10,
    item_subtotal: 100,
    original_item_total: 121,
    shipping_subtotal: 4.13,
    original_shipping_total: 5,
    items: [{ is_tax_inclusive: true }],
  })
  assert.equal(t.items, 121)
  assert.equal(t.taxIncluded, true)
  assert.ok(adds(t))
})

test("tax exclusive: tax is its own line", () => {
  const t = totals({
    currency_code: "usd",
    total: 104.5,
    tax_total: 9.5,
    discount_total: 11,
    discount_subtotal: 10,
    item_subtotal: 100,
    original_item_total: 110,
    shipping_subtotal: 5,
    original_shipping_total: 5.5,
    items: [{ is_tax_inclusive: false }],
  })
  assert.equal(t.items, 100)
  assert.equal(t.taxIncluded, false)
  assert.ok(adds(t))
})
