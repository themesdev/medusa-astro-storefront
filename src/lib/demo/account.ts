// The demo account. Everything is in the visitor's own cookies: nothing about them is kept on the server.
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto"
import type { HttpTypes } from "@medusajs/types"

import { readOrder, type DemoAddress, type DemoOrder } from "@/lib/demo/cart"

/** The account that is ready to look at. */
export const sampleLogin = { email: "demo@veerhaven.example", password: "canvas-and-thread" }

export type DemoSavedAddress = DemoAddress & { id: string; is_default_shipping?: boolean }
export type DemoAccount = {
  email: string
  first_name: string
  last_name: string
  phone?: string
  /** Salt and hash. The password itself is never written down. */
  lock: string
  addresses: DemoSavedAddress[]
}

// A browser drops a cookie over 4 kB without a word.
const ROOM = 3700

/** `null` when it does not fit in a cookie. */
export function pack(value: unknown): string | null {
  const text = Buffer.from(JSON.stringify(value)).toString("base64url")
  return text.length > ROOM ? null : text
}

function unpack(text: string | undefined): unknown {
  try {
    return JSON.parse(Buffer.from(text ?? "", "base64url").toString())
  } catch {
    return null
  }
}

const hash = (password: string, salt: string) => scryptSync(password, salt, 32)

export function lock(password: string) {
  const salt = randomBytes(8).toString("hex")
  return `${salt}:${hash(password, salt).toString("hex")}`
}

export function opens(account: DemoAccount, password: string) {
  const [salt, key] = account.lock.split(":")
  const expected = Buffer.from(key ?? "", "hex")
  return expected.length === 32 && timingSafeEqual(expected, hash(password, salt))
}

export function readAccount(text: string | undefined): DemoAccount | null {
  const a = unpack(text) as DemoAccount | null
  if (!a || typeof a !== "object" || typeof a.email !== "string" || typeof a.lock !== "string" || !Array.isArray(a.addresses)) return null
  return a
}

export const sampleAccount = (): DemoAccount => ({
  email: sampleLogin.email,
  first_name: "Noor",
  last_name: "Visser",
  phone: "",
  lock: lock(sampleLogin.password),
  addresses: [
    {
      id: "addr_home",
      first_name: "Noor",
      last_name: "Visser",
      address_1: "Voorbeeldkade 12",
      address_2: "",
      postal_code: "3011 AA",
      city: "Rotterdam",
      province: "",
      country_code: "nl",
      phone: "",
      is_default_shipping: true,
    },
    {
      id: "addr_work",
      first_name: "Noor",
      last_name: "Visser",
      address_1: "Musterweg 4",
      address_2: "Studio 2",
      postal_code: "20095",
      city: "Hamburg",
      province: "",
      country_code: "de",
      phone: "",
    },
  ],
})

export function sampleOrders(now = Date.now()): DemoOrder[] {
  const [home] = sampleAccount().addresses
  const ago = (days: number) => new Date(now - days * 86_400_000).toISOString()
  const order = (o: Pick<DemoOrder, "id" | "number" | "date" | "lines" | "status" | "code">): DemoOrder => ({
    country: "nl",
    email: sampleLogin.email,
    address: home,
    delivery: "so_standard",
    ...o,
  })
  return [
    order({
      id: "demo_sample_2",
      number: 4817,
      date: ago(3),
      lines: [{ id: "variant_dock_backpack_olive_22_l", n: 1 }],
      status: "shipped",
    }),
    order({
      id: "demo_sample_1",
      number: 3962,
      date: ago(96),
      lines: [
        { id: "variant_chart_sleeve_charcoal_13_inch", n: 1 },
        { id: "variant_dock_backpack_sand_28_l", n: 1 },
      ],
      status: "delivered",
      code: "WELCOME10",
    }),
  ]
}

export function toCustomer(a: DemoAccount): HttpTypes.StoreCustomer {
  const { email, first_name, last_name, phone, addresses } = a
  return { id: "demo_customer", has_account: true, email, first_name, last_name, phone, addresses } as unknown as HttpTypes.StoreCustomer
}

export function readOrders(text: string | undefined): HttpTypes.StoreOrder[] {
  const orders = unpack(text)
  if (!Array.isArray(orders)) return []
  return (orders as (DemoOrder | null)[]).flatMap((o) => (o && readOrder(JSON.stringify(o), String(o.id))) || [])
}

/** The new order first. The oldest ones make room when the cookie is full. */
export function addOrder(text: string | undefined, order: DemoOrder): string {
  const before = unpack(text)
  const orders = [order, ...(Array.isArray(before) ? (before as DemoOrder[]) : [])]
  while (orders.length > 1 && !pack(orders)) orders.pop()
  return pack(orders) ?? ""
}
