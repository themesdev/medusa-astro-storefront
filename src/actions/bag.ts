import { defineAction, type ActionAPIContext } from "astro:actions"
import { z } from "zod"

import { bagView } from "@/lib/bag-view"
import { isDemo, sdk } from "@/lib/config"
import { CART_FIELDS, getCart, isNotFound } from "@/lib/data/cart"
import { getCartId, getDemoBag, removeCartId, setCartId, setCountryCookie, setDemoBag } from "@/lib/data/cookies"
import { authHeaders, getCustomer } from "@/lib/data/customer"
import { getProduct } from "@/lib/data/products"
import { getMarket, regionFor } from "@/lib/data/regions"
import { forget } from "@/lib/data/request"
import { demoCodes, demoStock, readBag, type DemoBag } from "@/lib/demo/cart"
import { localPath } from "@/lib/forms"
import { matching, productView } from "@/lib/product-view"

const MOST = 99
const TOO_MANY = "We do not have that many in stock. Try a lower quantity."
const NOTHING_CHANGED = "That did not work. Your bag has not changed. Please try again."
const DEMO_FULL = "The demo keeps your bag in one small cookie, and it is full."

/** A sentence for the customer. Anything else that goes wrong is an error, and gets a general one. */
class Refused extends Error {}

type Work = (form: FormData, visit: ActionAPIContext) => Promise<void>

/** Runs a change and answers with the bag as it is now, or with what went wrong. `next` is for a form without JavaScript. */
const change = (work: Work, next?: string) =>
  defineAction({
    accept: "form",
    handler: async (form, visit) => {
      try {
        await work(form, visit)
        forget(visit)
        const bag = bagView(await getCart(visit))
        return { error: null, bag, to: next ?? localPath(form.get("back")) ?? "/cart" }
      } catch (error) {
        forget(visit)
        const message = error instanceof Error ? error.message : ""
        if (error instanceof Refused) return { error: message, bag: null }
        // Medusa explains what is wrong ("... does not have the required inventory").
        if (/inventory/i.test(message)) return { error: TOO_MANY, bag: null }
        console.error(error)
        return { error: NOTHING_CHANGED, bag: null }
      }
    },
  })

/** The fields of a form, checked. Text that a visitor cannot have typed gets the general sentence. */
function read<T>(schema: z.ZodType<T>, form: FormData): T {
  const { data, error } = schema.safeParse(Object.fromEntries(form))
  if (error) throw new Refused(error.issues[0]?.path[0] === "quantity" ? `Choose a quantity between 1 and ${MOST}.` : NOTHING_CHANGED)
  return data
}

/** An id of Medusa. It becomes part of an address there, so it may not hold a slash or a dot. */
const id = z.string().regex(/^[\w-]{1,200}$/)
const amount = z
  .string()
  .regex(/^\d{1,2}$/)
  .transform(Number)

function saveDemoBag(visit: ActionAPIContext, bag: DemoBag) {
  if (!setDemoBag(visit, bag)) throw new Refused(DEMO_FULL)
}

const OPTION = "option."

/** The page says which variant it is. Before its code has loaded it cannot, and then the chosen options decide. */
async function variantIn(form: FormData, visit: ActionAPIContext): Promise<string> {
  const { variant, product } = read(z.object({ variant: id.optional(), product: z.string().max(200).optional() }), form)
  if (variant) return variant
  const found = product && (await getProduct(visit, product))
  if (!found) throw new Refused(NOTHING_CHANGED)
  const chosen = [...form].flatMap(([k, v]) => (k.startsWith(OPTION) ? [[k.slice(OPTION.length), String(v)]] : []))
  const match = matching(productView(found), Object.fromEntries(chosen))
  if (!match) throw new Refused("We do not make that combination. Choose another one.")
  return match.id
}

const add: Work = async (form, visit) => {
  const { quantity } = read(z.object({ quantity: amount.pipe(z.number().min(1).max(MOST)) }), form)
  const variantId = await variantIn(form, visit)
  const { country, region } = await getMarket(visit)
  if (isDemo) {
    const bag = readBag(getDemoBag(visit)) ?? { country, lines: [] }
    const line = bag.lines.find((l) => l.id === variantId)
    const wanted = (line?.n ?? 0) + quantity
    const stock = demoStock(variantId)
    if (stock === null) throw new Refused(NOTHING_CHANGED)
    if (wanted > stock) throw new Refused(TOO_MANY)
    if (line) line.n = wanted
    else bag.lines.push({ id: variantId, n: quantity })
    return saveDemoBag(visit, bag)
  }
  // The saved cart can be gone or already ordered. Then this starts a new one.
  let cartId = (await getCart(visit))?.id
  if (!cartId) {
    // A signed-in customer's bag is theirs from the start, and so is the order.
    const headers = (await getCustomer(visit)) ? authHeaders(visit) : {}
    const { cart } = await sdk.store.cart.create({ region_id: region.id }, {}, headers)
    cartId = cart.id
    setCartId(visit, cartId)
  }
  await sdk.store.cart.createLineItem(cartId, { variant_id: variantId, quantity })
}

const quantity: Work = async (form, visit) => {
  const { line, quantity } = read(z.object({ line: id, quantity: amount }), form)
  if (isDemo) {
    const bag = readBag(getDemoBag(visit))
    if (!bag) return
    const variantId = line.replace(/^line_/, "")
    if (quantity > (demoStock(variantId) ?? 0)) throw new Refused(TOO_MANY)
    bag.lines = bag.lines.flatMap((l) => (l.id !== variantId ? [l] : quantity > 0 ? [{ id: l.id, n: quantity }] : []))
    return saveDemoBag(visit, bag)
  }
  const cartId = getCartId(visit)
  if (!cartId) return
  try {
    if (quantity > 0) await sdk.store.cart.updateLineItem(cartId, line, { quantity })
    else await sdk.store.cart.deleteLineItem(cartId, line)
  } catch (error) {
    // The line is gone already, for example in another tab. The answer shows the bag as it is.
    if (!isNotFound(error)) throw error
  }
}

/** Shop in another country. When its region differs, Medusa reprices the bag in that region's currency. */
const country: Work = async (form, visit) => {
  const { country } = read(z.object({ country: z.string().length(2) }), form)
  const region = await regionFor(visit, country)
  if (!region) throw new Refused("We do not deliver to that country yet.")
  if (isDemo) {
    const bag = readBag(getDemoBag(visit))
    // Another country: the old address and the price of its delivery no longer count.
    if (bag) saveDemoBag(visit, { country, lines: bag.lines, email: bag.email, code: bag.code })
  } else {
    try {
      const cart = await getCart(visit)
      if (cart && cart.region_id !== region.id) await sdk.store.cart.update(cart.id, { region_id: region.id })
    } catch (error) {
      if (!isNotFound(error)) throw error
      removeCartId(visit)
    }
  }
  setCountryCookie(visit, country)
}

/** Puts a code on Medusa's cart, and says whether Medusa took it. */
async function tryCode(cartId: string, code: string): Promise<"added" | "unknown" | "not for this bag"> {
  try {
    const { cart } = await sdk.store.cart.addPromotions(cartId, { promo_codes: [code] }, { fields: CART_FIELDS })
    // Medusa answers "fine" to a code that has ended or does not fit this bag, and leaves it off.
    return cart.promotions?.some((p) => p.code === code) ? "added" : "not for this bag"
  } catch (error) {
    if ((error as { status?: number }).status === 400 && /promotion code/i.test(String((error as Error).message))) return "unknown"
    throw error
  }
}

/** Medusa decides what a code is worth. The browser only sends the code itself. */
const addCode: Work = async (form, visit) => {
  const code = String(form.get("code") ?? "").trim()
  if (!code) throw new Refused("Enter a code first.")
  if (code.length > 60) throw new Refused("That is too long for a code. Check the spelling.")
  const cart = await getCart(visit)
  if (!cart?.items?.length) throw new Refused("Your bag is empty.")
  if (cart.promotions?.some((p) => p.code?.toUpperCase() === code.toUpperCase())) throw new Refused("That code is already on your bag.")

  let answer: Awaited<ReturnType<typeof tryCode>>
  if (isDemo) {
    const known = demoCodes.find((c) => c.code === code.toUpperCase())
    answer = !known ? "unknown" : known.ended ? "not for this bag" : "added"
    if (known && answer === "added") saveDemoBag(visit, { ...readBag(getDemoBag(visit))!, code: known.code })
  } else {
    answer = await tryCode(cart.id, code)
    // Codes are exact in Medusa, and people type them in lower case.
    if (answer === "unknown" && code !== code.toUpperCase()) answer = await tryCode(cart.id, code.toUpperCase())
  }
  if (answer === "unknown") throw new Refused(`We do not know the code ${code}. Check the spelling.`)
  if (answer !== "added") throw new Refused(`The code ${code} has ended, or it does not work for what is in your bag.`)
}

const removeCode: Work = async (form, visit) => {
  const { code } = read(z.object({ code: z.string().min(1).max(200) }), form)
  if (isDemo) {
    const bag = readBag(getDemoBag(visit))
    if (bag) saveDemoBag(visit, { ...bag, code: undefined })
    return
  }
  const cartId = getCartId(visit)
  if (cartId) await sdk.store.cart.removePromotions(cartId, { promo_codes: [code] })
}

export const bag = {
  add: change(add, "/cart"),
  quantity: change(quantity, "/cart"),
  country: change(country),
  addCode: change(addCode),
  removeCode: change(removeCode),
}
