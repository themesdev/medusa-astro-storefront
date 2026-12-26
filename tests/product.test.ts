import assert from "node:assert/strict"
import { test } from "node:test"

import type { HttpTypes } from "@medusajs/types"

import { findVariant, isSoldOut, productOptions, productPrice, variantPrice, variantStock } from "../src/lib/product.ts"

const variant = (options: Record<string, string>, extra: object = {}) =>
  ({
    options: Object.entries(options).map(([title, value]) => ({ value, option: { title } })),
    calculated_price: { currency_code: "eur", calculated_amount: 100, original_amount: 100 },
    ...extra,
  }) as unknown as HttpTypes.StoreProductVariant
const product = (...variants: HttpTypes.StoreProductVariant[]) => ({ variants }) as HttpTypes.StoreProduct

test("the price includes tax when Medusa gives it", () => {
  const v = variant(
    {},
    {
      calculated_price: {
        currency_code: "eur",
        calculated_amount: 100,
        calculated_amount_with_tax: 121,
        original_amount: 100,
        original_amount_with_tax: 121,
      },
    },
  )
  assert.deepEqual(variantPrice(v), { amount: 121, original: null, currency: "eur" })
})

test("a sale shows the old price, and only when it was higher", () => {
  const price = (calculated_amount: number, original_amount: number) =>
    variantPrice(variant({}, { calculated_price: { currency_code: "eur", calculated_amount, original_amount } }))
  assert.equal(price(80, 100)?.original, 100)
  assert.equal(price(100, 100)?.original, null)
  assert.equal(price(100, 80)?.original, null)
})

test("a free product costs 0 and is not hidden", () => {
  assert.equal(
    variantPrice(variant({}, { calculated_price: { currency_code: "eur", calculated_amount: 0, original_amount: 0 } }))?.amount,
    0,
  )
})

test("a variant without a price in this region has no price", () => {
  assert.equal(variantPrice(variant({}, { calculated_price: undefined })), null)
  assert.equal(productPrice(product(variant({}, { calculated_price: null }))), null)
})

test("different prices read as 'from' the lowest", () => {
  const cheap = variant({}, { calculated_price: { currency_code: "eur", calculated_amount: 50, original_amount: 50 } })
  assert.deepEqual(productPrice(product(variant({}), cheap)), { amount: 50, original: null, currency: "eur", from: true })
  assert.equal(productPrice(product(cheap, cheap))?.from, false)
})

test("stock is unlimited unless Medusa counts it", () => {
  assert.equal(variantStock(variant({}, { manage_inventory: false })), null)
  assert.equal(variantStock(variant({}, { manage_inventory: true, allow_backorder: true, inventory_quantity: 0 })), null)
  assert.equal(variantStock(variant({}, { manage_inventory: true, inventory_quantity: 0 })), 0)
  assert.equal(variantStock(variant({}, { manage_inventory: true, inventory_quantity: -2 })), 0)
  assert.equal(isSoldOut(product(variant({}, { manage_inventory: true, inventory_quantity: 0 }))), true)
  assert.equal(isSoldOut(product()), false)
})

test("options and variants find each other", () => {
  const p = product(
    variant({ Colour: "Olive", Size: "S" }),
    variant({ Colour: "Olive", Size: "M" }),
    variant({ Colour: "Black", Size: "M" }),
  )
  assert.deepEqual(productOptions(p), [
    { title: "Colour", values: ["Olive", "Black"] },
    { title: "Size", values: ["S", "M"] },
  ])
  assert.equal(findVariant(p, { Colour: "Black", Size: "M" }), p.variants![2])
  assert.equal(findVariant(p, { Colour: "Black", Size: "S" }), undefined)
})
