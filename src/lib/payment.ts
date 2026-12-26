export type PaymentMethod = { id: string; title: string; description: string; kind: "manual" | "stripe" }

/** The Medusa payment providers this storefront can show. Add yours here, with a form in `components/checkout/payment.tsx`. */
export function toPaymentMethods(
  providers: string[],
  options: { isDemo: boolean; stripeKey: string | null; total: number },
): PaymentMethod[] {
  if (options.total === 0)
    return [{ id: "nothing", kind: "manual", title: "Nothing to pay", description: "Your discount covers this order." }]
  return providers.flatMap((id): PaymentMethod[] => {
    if (id === "pp_system_default") {
      return options.isDemo
        ? [{ id, kind: "manual", title: "Demo payment", description: "Nothing is charged and nothing is sent." }]
        : [{ id, kind: "manual", title: "Pay later", description: "We contact you about the payment after your order." }]
    }
    if (id === "pp_stripe_stripe") {
      if (options.stripeKey)
        return [{ id, kind: "stripe", title: "Pay now", description: "By card, or another way that works in your country." }]
      console.warn("Stripe is on in Medusa, but PUBLIC_STRIPE_KEY is empty, so customers cannot choose it.")
      return []
    }
    console.warn(`This storefront has no form for the payment provider ${id}. Add one in lib/payment.ts.`)
    return []
  })
}
