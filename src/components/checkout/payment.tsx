import { lazy, Suspense, useState, useTransition, type SubmitEvent } from "react"
import { CircleAlert } from "lucide-react"
import { actions } from "astro:actions"

import type { PaymentMethod } from "@/lib/payment"
import { RadioList } from "@/components/form/radio-list"
import { Button } from "@/components/ui/button"

// Stripe's code comes only when a customer gets to a Stripe payment.
const StripeForm = lazy(() => import("@/components/checkout/stripe-form"))

const FAILED = "Something went wrong on our side. Nothing has been charged. Please try again."

export function Problem({ children }: { children: string | null }) {
  return (
    <p role="alert" className="text-[15px] text-destructive">
      {children ? (
        <span className="flex items-start gap-2">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          {children}
        </span>
      ) : null}
    </p>
  )
}

/** The payment step when Stripe is one of the choices. Without Stripe, `Payment.astro` needs no JavaScript at all. */
export function Payment({ methods, total, problem }: { methods: PaymentMethod[]; total: string; problem: string | null }) {
  const [methodId, setMethodId] = useState(methods[0].id)
  const [secret, setSecret] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(problem)
  const [pending, startTransition] = useTransition()
  const method = methods.find((m) => m.id === methodId) ?? methods[0]

  const start = async () => {
    const form = new FormData()
    form.set("method", method.id)
    if (method.kind === "stripe") {
      const { data } = await actions.checkout.startPayment(form)
      if (data?.clientSecret) setSecret(data.clientSecret)
      else setError(data?.error ?? "The payment form did not load. Please try again.")
    } else {
      const { data } = await actions.checkout.pay(form)
      if (data?.to) window.location.assign(data.to)
      else setError(data?.error ?? FAILED)
    }
  }
  const submit = (e: SubmitEvent) => {
    e.preventDefault()
    if (pending) return
    setError(null)
    startTransition(() => start().catch(() => setError(FAILED)))
  }

  return (
    <div className="grid gap-6">
      {/* A real form, so that pressing the button works from the first moment. */}
      <form method="post" action={actions.checkout.pay.queryString} onSubmit={submit} className="grid gap-6">
        <div
          onChange={(e) => {
            setMethodId((e.target as unknown as HTMLInputElement).value)
            setSecret(null)
            setError(null)
          }}
        >
          <RadioList
            id="method"
            name="method"
            legend="How do you want to pay?"
            options={methods.map((m) => ({ value: m.id, title: m.title, description: m.description }))}
            defaultValue={method.id}
          />
        </div>
        {secret ? null : (
          <>
            <Problem>{error}</Problem>
            <Button type="submit" aria-disabled={pending} aria-busy={pending} className="h-12 text-[16px]">
              {pending ? "One moment…" : method.kind === "stripe" ? "Continue to payment details" : `Place order, ${total}`}
            </Button>
          </>
        )}
      </form>
      {secret ? (
        <Suspense fallback={<p role="status">The payment form is on its way…</p>}>
          <StripeForm key={secret} secret={secret} total={total} />
        </Suspense>
      ) : null}
    </div>
  )
}
