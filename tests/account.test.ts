import assert from "node:assert/strict"
import { registerHooks } from "node:module"
import { test } from "node:test"
import { z } from "zod"

registerHooks({
  resolve: (name, context, next) =>
    next(name.startsWith("@/") ? new URL(`../src/${name.slice(2)}.ts`, import.meta.url).href : name, context),
})
const { email, localPath, newPassword, parseForm } = await import("../src/lib/forms.ts")
const account = await import("../src/lib/demo/account.ts")
const { readBag, writeOrder } = await import("../src/lib/demo/cart.ts")

test("signing in only ever leads to a page of this shop", () => {
  assert.equal(localPath("/checkout"), "/checkout")
  assert.equal(localPath("/account?page=2"), "/account?page=2")
  for (const bad of [
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "/\t/evil.example",
    "/.//evil.example",
    "javascript:alert(1)",
    "checkout",
    "",
    null,
    undefined,
    ["/a"],
  ])
    assert.equal(localPath(bad), null, String(bad))
})

test("a mistake keeps what was typed, but never the password", () => {
  const form = new FormData()
  form.set("email", " not an address ")
  form.set("password", "short")
  const { state } = parseForm(z.object({ email, password: newPassword }), form)
  assert.deepEqual(Object.keys(state!.errors), ["email", "password"])
  assert.equal(state!.values!.email, " not an address ")
  assert.ok(!JSON.stringify(state!.values).includes("short"))
})

test("the demo account opens with its own password only, and does not hold it", () => {
  const text = account.pack(account.sampleAccount())!
  const read = account.readAccount(text)!
  assert.ok(account.opens(read, account.sampleLogin.password))
  assert.ok(!account.opens(read, "something else"))
  assert.ok(!Buffer.from(text, "base64url").toString().includes(account.sampleLogin.password))
  assert.ok(!("lock" in account.toCustomer(read)))
})

test("a broken account cookie is nobody", () => {
  for (const text of [undefined, "", "x", "bnVsbA", Buffer.from('{"email":"a@b.nl"}').toString("base64url")])
    assert.equal(account.readAccount(text), null)
  assert.ok(!account.opens({ ...account.sampleAccount(), lock: "" }, ""))
})

test("the sample orders are complete", () => {
  const orders = account.readOrders(account.pack(account.sampleOrders())!)
  assert.deepEqual(
    orders.map((o) => o.items!.length),
    [1, 2],
  )
  assert.equal(orders[1].discount_total, 21.4)
})

test("the newest order comes first, and old ones make room", () => {
  let text: string | undefined
  let last = ""
  for (let i = 0; i < 30; i++) {
    const { order } = writeOrder(readBag(JSON.stringify({ country: "nl", lines: [{ id: "variant_dock_backpack_olive_22_l", n: 1 }] }))!)
    last = order.id
    text = account.addOrder(text, order)
  }
  assert.ok(text!.length < 4000)
  const orders = account.readOrders(text)
  assert.ok(orders.length > 5 && orders.length < 30)
  assert.equal(orders[0].id, last)
})
