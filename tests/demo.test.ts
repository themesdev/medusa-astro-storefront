import assert from "node:assert/strict"
import { registerHooks } from "node:module"
import { test } from "node:test"

// "@/…" is a path Astro knows and Node does not.
registerHooks({
  resolve: (name, context, next) =>
    next(name.startsWith("@/") ? new URL(`../src/${name.slice(2)}.ts`, import.meta.url).href : name, context),
})
const { readBag, readOrder, toCart, writeOrder } = await import("../src/lib/demo/cart.ts")
const { demoProducts, findDemoProducts } = await import("../src/lib/demo/catalog.ts")

const bag = (lines: unknown, extra: object = {}) => readBag(JSON.stringify({ country: "nl", lines, ...extra }))
const backpack = "variant_dock_backpack_olive_22_l"

test("every variant has its own id", () => {
  const ids = demoProducts("eur").flatMap((p) => p.variants!.map((v) => v.id))
  assert.equal(new Set(ids).size, ids.length)
  assert.ok(ids.includes(backpack))
})

test("prices come from the catalogue, whatever the cookie says", () => {
  const cart = toCart(bag([{ id: backpack, n: 2, price: 1, unit_price: 0.01 }]))!
  assert.equal(cart.total, 278)
  assert.equal(cart.items![0].unit_price, 139)
})

test("a broken or hostile cookie gives an empty bag, not an error", () => {
  for (const json of [undefined, "", "{", "null", "[]", '"x"', '{"lines":"x"}']) assert.equal(readBag(json), null)
  assert.deepEqual(bag([{ id: "nope", n: 1 }, { id: backpack, n: -3 }, { id: backpack, n: 1.5 }, null, 7])?.lines, [{ id: "nope", n: 1 }])
  assert.equal(toCart(bag([{ id: "nope", n: 1 }]))!.items!.length, 0)
})

test("nobody can buy more than there is", () => {
  assert.equal(toCart(bag([{ id: "variant_dock_backpack_sand_22_l", n: 50 }]))!.items![0].quantity, 3)
  assert.equal(toCart(bag([{ id: "variant_buoy_wash_bag_black", n: 1 }]))!.items!.length, 0)
})

test("delivery is free from 150 euros", () => {
  assert.equal(toCart(bag([{ id: backpack, n: 1 }], { delivery: "so_standard" }))!.total, 144)
  assert.equal(toCart(bag([{ id: backpack, n: 2 }], { delivery: "so_standard" }))!.total, 278)
})

test("a code takes its part off, and an ended or made-up one does nothing", () => {
  const cart = toCart(bag([{ id: backpack, n: 1 }], { code: "WELCOME10", delivery: "so_standard" }))!
  assert.equal(cart.original_item_total, 139)
  assert.equal(cart.discount_total, 13.9)
  assert.equal(cart.total, 130.1)
  assert.deepEqual(
    cart.promotions.map((p) => p.code),
    ["WELCOME10"],
  )
  for (const code of ["SUMMER25", "FREE", 100]) assert.equal(toCart(bag([{ id: backpack, n: 1 }], { code }))!.total, 139)
})

test("an order opens with its own id only", () => {
  const { id, json } = writeOrder(bag([{ id: backpack, n: 1 }])!)
  assert.equal(readOrder(json, id)?.total, 139)
  assert.equal(readOrder(json, "demo_other"), null)
  assert.equal(readOrder(undefined, id), null)
})

test("search, categories and pages", () => {
  const find = (q: object) => findDemoProducts({ limit: 12, offset: 0, currency: "eur", ...q })
  assert.deepEqual(
    find({ q: "felt" }).products.map((p) => p.handle),
    ["chart-sleeve"],
  )
  assert.equal(find({ q: "zzz" }).count, 0)
  assert.equal(find({ categoryId: "pcat_travel" }).count, 4)
  assert.equal(find({ limit: 3, offset: 6 }).products.length, 2)
  assert.equal(find({}).count, 8)
})
