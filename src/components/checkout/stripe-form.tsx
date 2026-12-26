import { useEffect, useState, type SubmitEvent } from "react"
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js"
import { loadStripe, type Stripe } from "@stripe/stripe-js"
import { actions } from "astro:actions"

import { stripeKey } from "@/lib/config-public"
import { Problem } from "@/components/checkout/payment"
import { Button } from "@/components/ui/button"

// Loaded once per page. `null` when it does not come, because of a bad connection or a blocker.
let stripe: Promise<Stripe | null> | undefined
const getStripe = () => (stripe ??= stripeKey ? loadStripe(stripeKey).catch(() => null) : Promise.resolve(null))

/** Stripe's own form. Card numbers go from the customer to Stripe and never pass through this shop. */
export default function StripeForm({ secret, total }: { secret: string; total: string }) {
  const [missing, setMissing] = useState(false)
  useEffect(() => void getStripe().then((s) => setMissing(!s)), [])
  if (missing)
    return (
      <Problem>
        The payment form did not load. Check your connection, or switch off a blocker for this page, and load the page again.
      </Problem>
    )
  return (
    <Elements stripe={getStripe()} options={{ clientSecret: secret, appearance: { variables: { borderRadius: "10px" } } }}>
      <Pay total={total} />
    </Elements>
  )
}

function Pay({ total }: { total: string }) {
  const stripe = useStripe()
  const elements = useElements()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const pay = async () => {
    if (!stripe || !elements) return null
    // Cards stay on this page. iDEAL, Bancontact and others leave and come back to /checkout/return.
    const { error } = await stripe.confirmPayment({
      elements,
      confirmParams: { return_url: `${window.location.origin}/checkout/return` },
      redirect: "if_required",
    })
    if (error) return error.message ?? "The payment did not go through. Please try again."
    const { data } = await actions.checkout.place(new FormData())
    if (!data?.to) return data?.error ?? "We could not place your order. Your payment is kept with this bag. Please try again."
    window.location.assign(data.to)
    return null
  }

  const submit = async (e: SubmitEvent) => {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setError(null)
    const problem = await pay().catch(() => "We lost the connection. Load this page again before you pay a second time.")
    setError(problem)
    // After a payment the button stays busy until the order page is there.
    if (problem) setBusy(false)
  }

  return (
    <form onSubmit={submit} className="grid gap-6">
      <PaymentElement />
      <Problem>{error}</Problem>
      <Button type="submit" disabled={!stripe} aria-disabled={busy} aria-busy={busy} className="h-12 text-[16px]">
        {busy ? "Paying…" : `Pay ${total}`}
      </Button>
    </form>
  )
}
