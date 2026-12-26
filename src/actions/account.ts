import { defineAction, type ActionAPIContext } from "astro:actions"
import type { HttpTypes } from "@medusajs/types"
import { z } from "zod"

import { isDemo, sdk, sendsPasswordLinks } from "@/lib/config"
import { getCart, isUnauthorized } from "@/lib/data/cart"
import {
  getDemoAccount,
  getDemoBag,
  removeCartId,
  removeDemoSession,
  removeSession,
  setCartId,
  setDemoAccount,
  setDemoBag,
  setDemoOrders,
  setDemoSession,
  setSession,
} from "@/lib/data/cookies"
import { authHeaders, bearer, getCustomer } from "@/lib/data/customer"
import { regionFor } from "@/lib/data/regions"
import { lock, opens, pack, readAccount, sampleAccount, sampleLogin, sampleOrders, type DemoAccount } from "@/lib/demo/account"
import { readBag } from "@/lib/demo/cart"
import * as fields from "@/lib/forms"
import { CHECK_FIELDS, localPath, parseForm, TRY_AGAIN, typed, type FormState } from "@/lib/forms"

const DEMO_FULL = "The demo keeps your account in one small cookie, and it is full. Remove an address or use shorter text."

/** Medusa keeps the address exactly as it was typed. New accounts get lower case; older ones may not have. */
const spellings = (email: string) => [...new Set([email.toLowerCase(), email])]

/** Medusa says in the token how long it is valid. The cookie goes at the same moment. */
function secondsLeft(token: string): number {
  try {
    const { exp } = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString()) as { exp?: number }
    if (exp) return Math.max(0, exp - Math.floor(Date.now() / 1000))
  } catch {}
  return 60 * 60 * 24
}

type Attempt = "in" | "wrong" | "unfinished" | "extra step"

/** Checks the password with Medusa, keeps the token in a cookie and hands the bag over to the account. */
async function openSession(visit: ActionAPIContext, email: string, password: string): Promise<Attempt> {
  for (const spelling of spellings(email)) {
    let answer: Awaited<ReturnType<typeof sdk.auth.login>>
    try {
      answer = await sdk.auth.login("customer", "emailpass", { email: spelling, password })
    } catch (error) {
      if (isUnauthorized(error)) continue
      throw error
    }
    // A backend that asks for a second step answers with more than a token. That token is not a session.
    if (typeof answer !== "string") return "extra step"
    try {
      await sdk.store.customer.retrieve({}, bearer(answer))
    } catch (error) {
      if (isUnauthorized(error)) return "unfinished"
      throw error
    }
    const cart = await getCart(visit)
    if (cart) {
      // The bag comes along. If that fails, checkout tries again; it is no reason to keep someone out.
      await sdk.store.cart.transferCart(cart.id, {}, bearer(answer)).catch((error) => console.error(error))
    }
    setSession(visit, answer, secondsLeft(answer))
    return "in"
  }
  return "wrong"
}

async function openDemoSession(visit: ActionAPIContext, email: string, password: string): Promise<Attempt> {
  if (email.toLowerCase() === sampleLogin.email && password === sampleLogin.password) {
    if (readAccount(getDemoAccount(visit))?.email !== sampleLogin.email) {
      setDemoAccount(visit, pack(sampleAccount())!)
      setDemoOrders(visit, pack(sampleOrders())!)
    }
  } else {
    const account = readAccount(getDemoAccount(visit))
    if (!account || account.email !== email.toLowerCase() || !opens(account, password)) return "wrong"
  }
  setDemoSession(visit)
  return "in"
}

const go = (to: string): FormState => ({ errors: {}, message: null, to })
const goOn = (form: FormData) => go(localPath(form.get("next")) ?? "/account")

const SignIn = z.object({ email: fields.email, password: z.string().min(1, "Enter your password.").max(200, "This is too long.") })

async function signIn(form: FormData, visit: ActionAPIContext): Promise<FormState> {
  const { data, values, state } = parseForm(SignIn, form)
  if (state) return state
  let attempt: Attempt
  try {
    attempt = await (isDemo ? openDemoSession : openSession)(visit, data.email, data.password)
  } catch (error) {
    console.error(error)
    return { errors: {}, message: TRY_AGAIN, values }
  }
  if (attempt === "in") return goOn(form)
  // One sentence for a wrong password and for an address without an account. Do not tell them apart.
  if (attempt === "wrong") return { errors: {}, message: "That email address and password do not go together. Please try again.", values }
  // These two only show after the right password.
  if (attempt === "unfinished")
    return { errors: {}, message: "Your account was not finished. Create it again with the same password.", values }
  return { errors: {}, message: "Your account needs an extra check that this shop cannot do yet. Please email us.", values }
}

const Register = z.object({ ...fields.name, email: fields.email, password: fields.newPassword })

async function register(form: FormData, visit: ActionAPIContext): Promise<FormState> {
  const { data, values, state } = parseForm(Register, form)
  if (state) return state
  const { password, ...person } = { ...data, email: data.email.toLowerCase() }
  // Does not say that the address is taken. Whoever owns it knows what to do; anyone else learns nothing for certain.
  const refused = {
    errors: {},
    message: "We could not make an account with these details. If you have been here before, sign in or ask for a new password.",
    values,
  }
  try {
    if (isDemo) {
      if (person.email === sampleLogin.email) return refused
      const account = pack({ ...person, lock: lock(password), addresses: [] } satisfies DemoAccount)
      if (!account) return { errors: {}, message: DEMO_FULL, values }
      setDemoAccount(visit, account)
      setDemoOrders(visit, "")
      setDemoSession(visit)
    } else {
      try {
        const token = await sdk.auth.register("customer", "emailpass", { email: person.email, password })
        await sdk.store.customer.create(person, {}, bearer(token))
      } catch (error) {
        const status = (error as { status?: number }).status
        if (status && status >= 400 && status < 500 && status !== 429) return refused
        throw error
      }
      if ((await openSession(visit, person.email, password)) !== "in")
        return { errors: {}, message: "Your account needs an extra check that this shop cannot do yet. Please email us.", values }
    }
  } catch (error) {
    console.error(error)
    return { errors: {}, message: TRY_AGAIN, values }
  }
  return goOn(form)
}

/** The next person at this computer gets the bag, but not the name, the address or the account it belonged to. */
async function signOut(_: FormData, visit: ActionAPIContext): Promise<FormState> {
  if (isDemo) {
    const bag = readBag(getDemoBag(visit))
    if (bag) setDemoBag(visit, { country: bag.country, lines: bag.lines, code: bag.code })
    removeDemoSession(visit)
  } else {
    removeSession(visit)
    await removeCartIdAndKeepItems(visit)
  }
  return go("/account/sign-in?signed-out=1")
}

async function removeCartIdAndKeepItems(visit: ActionAPIContext) {
  try {
    const cart = await getCart(visit)
    removeCartId(visit)
    const items = (cart?.items ?? []).flatMap((i) => (i.variant_id ? [{ variant_id: i.variant_id, quantity: i.quantity }] : []))
    if (!cart?.region_id || !items.length) return
    const { cart: fresh } = await sdk.store.cart.create({ region_id: cart.region_id, items })
    setCartId(visit, fresh.id)
  } catch (error) {
    // Signing out always works. Then the bag starts empty.
    console.error(error)
    removeCartId(visit)
  }
}

/** The answer is the same with and without an account, so nobody can find out who shops here. */
async function requestPasswordLink(form: FormData): Promise<FormState> {
  const { data, values, state } = parseForm(z.object({ email: fields.email }), form)
  if (state) return state
  if (!sendsPasswordLinks) return { errors: {}, message: "We cannot send links yet. Please email us.", values }
  if (!isDemo) {
    try {
      for (const identifier of spellings(data.email)) await sdk.auth.resetPassword("customer", "emailpass", { identifier })
    } catch (error) {
      console.error(error)
      return { errors: {}, message: TRY_AGAIN, values }
    }
  }
  return { errors: {}, message: null, done: data.email }
}

async function setNewPassword(form: FormData, visit: ActionAPIContext): Promise<FormState> {
  const { data, state } = parseForm(z.object({ password: fields.newPassword, token: z.string().min(1).max(4000) }), form)
  const values = { token: String(form.get("token") ?? "") }
  if (state) return { ...state, values }
  try {
    if (isDemo) {
      const account = readAccount(getDemoAccount(visit))
      const next = account && pack({ ...account, lock: lock(data.password) })
      if (next) setDemoAccount(visit, next)
      removeDemoSession(visit)
    } else {
      await sdk.auth.updateProvider("customer", "emailpass", { password: data.password }, data.token)
      // Medusa refuses every token from before the change, this browser's too.
      removeSession(visit)
    }
  } catch (error) {
    if (isUnauthorized(error))
      return { errors: {}, message: "This link has been used or is too old. Ask for a new one and use it within 15 minutes.", values }
    console.error(error)
    return { errors: {}, message: TRY_AGAIN, values }
  }
  return go("/account/sign-in?new-password=1")
}

const SIGNED_OUT: FormState = { errors: {}, message: "You are no longer signed in. Sign in again to save this." }

/** Saves the demo account back in its cookie. `false` when it does not fit. */
function saveDemoAccount(visit: ActionAPIContext, change: (account: DemoAccount) => DemoAccount): boolean {
  const account = readAccount(getDemoAccount(visit))
  const text = account && pack(change(account))
  if (!text) return false
  setDemoAccount(visit, text)
  return true
}

async function saveProfile(form: FormData, visit: ActionAPIContext): Promise<FormState> {
  const { data, values, state } = parseForm(z.object({ ...fields.name, phone: fields.phone }), form)
  if (state) return state
  if (!(await getCustomer(visit))) return { ...SIGNED_OUT, values }
  try {
    if (isDemo) {
      if (!saveDemoAccount(visit, (a) => ({ ...a, ...data }))) return { errors: {}, message: DEMO_FULL, values }
    } else {
      await sdk.store.customer.update(data, {}, authHeaders(visit))
    }
  } catch (error) {
    console.error(error)
    return { errors: {}, message: TRY_AGAIN, values }
  }
  return { errors: {}, message: null, values, done: "Your details are saved." }
}

/** A new address, or a change to one of the customer's own. Medusa refuses the address of somebody else. */
async function saveAddress(form: FormData, visit: ActionAPIContext): Promise<FormState> {
  const { data, values, state } = parseForm(z.object(fields.address), form)
  if (state) return state
  const customer = await getCustomer(visit)
  if (!customer) return { ...SIGNED_OUT, values }
  const id = String(form.get("id") ?? "")
  // Only an address of their own. This also keeps made-up ids out of the address of the request to Medusa.
  if (id && !customer.addresses.some((a) => a.id === id)) return { errors: {}, message: TRY_AGAIN, values }
  const is_default_shipping = form.get("is_default_shipping") === "on" || !customer.addresses.some((a) => a.id !== id)
  try {
    if (!(await regionFor(visit, data.country_code)))
      return { errors: { country_code: "Choose a country from the list." }, message: CHECK_FIELDS, values }
    if (isDemo) {
      const saved = saveDemoAccount(visit, (a) => {
        const others = is_default_shipping ? a.addresses.map((x) => ({ ...x, is_default_shipping: false })) : a.addresses
        const address = { ...data, id: id || `addr_${crypto.randomUUID().slice(0, 8)}`, is_default_shipping }
        return { ...a, addresses: id ? others.map((x) => (x.id === id ? address : x)) : [...others, address] }
      })
      if (!saved) return { errors: {}, message: DEMO_FULL, values }
    } else {
      const body: HttpTypes.StoreCreateCustomerAddress = { ...data, is_default_shipping }
      if (id) await sdk.store.customer.updateAddress(id, body, {}, authHeaders(visit))
      else await sdk.store.customer.createAddress(body, {}, authHeaders(visit))
    }
  } catch (error) {
    console.error(error)
    return { errors: {}, message: TRY_AGAIN, values }
  }
  return go("/account/addresses?done=saved")
}

async function removeAddress(form: FormData, visit: ActionAPIContext): Promise<FormState> {
  const id = String(form.get("id") ?? "")
  try {
    const customer = await getCustomer(visit)
    if (!customer) return SIGNED_OUT
    if (!customer.addresses.some((a) => a.id === id)) return go("/account/addresses")
    if (isDemo) saveDemoAccount(visit, (a) => ({ ...a, addresses: a.addresses.filter((x) => x.id !== id) }))
    else await sdk.store.customer.deleteAddress(id, authHeaders(visit))
  } catch (error) {
    console.error(error)
    return { errors: {}, message: TRY_AGAIN }
  }
  return go("/account/addresses?done=removed")
}

/** Whatever goes wrong that an action does not know about, the visitor keeps what they typed and can try again. */
const form = (work: (form: FormData, visit: ActionAPIContext) => Promise<FormState>) =>
  defineAction({
    accept: "form",
    handler: async (form, visit) => {
      try {
        return await work(form, visit)
      } catch (error) {
        console.error(error)
        return { errors: {}, message: TRY_AGAIN, values: typed(form) }
      }
    },
  })

export const account = {
  signIn: form(signIn),
  signOut: form(signOut),
  register: form(register),
  requestPasswordLink: form(requestPasswordLink),
  setNewPassword: form(setNewPassword),
  saveProfile: form(saveProfile),
  saveAddress: form(saveAddress),
  removeAddress: form(removeAddress),
}
