import { CircleAlert, ShoppingBag } from "lucide-react"

import { useBag } from "@/lib/bag-client"
import type { BagView } from "@/lib/bag-view"
import { cn } from "@/lib/utils"
import { buttonVariants } from "@/components/ui/button"
import { BagLines } from "@/components/shop/bag-lines"
import { DiscountCode } from "@/components/shop/discount-code"
import { PriceSummary } from "@/components/shop/price-summary"

type Props = {
  initial: BagView
  /** Whether a delivery was chosen at checkout already. */
  delivery: boolean
  hint: string | null
  promise: string
  /** What went wrong, when a form came back from the server. */
  problem: { line: string | null; code: string | null }
}

/** The bag as a page: the lines, the discount code and what it comes to. */
export function BagPage({ initial, delivery, hint, promise, problem }: Props) {
  const bag = useBag(initial)
  if (!bag.totals || !bag.lines.length)
    return (
      <div className="mx-auto flex w-full max-w-[1360px] flex-col items-center px-6 py-28 text-center">
        <span className="grid size-12 place-items-center rounded-full bg-muted">
          <ShoppingBag className="size-5" aria-hidden />
        </span>
        <h1 id="bag-heading" tabIndex={-1} className="mt-5 text-[32px] leading-[1.1] font-semibold tracking-[-0.018em] outline-none">
          Your bag is empty
        </h1>
        <p className="mt-2 text-[17px] text-muted-foreground">Nothing in here yet.</p>
        <a href="/products" className={cn(buttonVariants(), "mt-6 h-12 px-6 text-[16px]")}>
          See all products
        </a>
      </div>
    )
  return (
    <div className="mx-auto w-full max-w-[1360px] px-6 pt-10 pb-20 lg:px-10 lg:pt-14 lg:pb-28">
      <h1
        id="bag-heading"
        tabIndex={-1}
        className="text-[36px] leading-[1.06] font-semibold tracking-[-0.022em] outline-none lg:text-[48px]"
      >
        Your bag
      </h1>
      <div className="mt-6 grid gap-10 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start lg:gap-16">
        <div>
          {problem.line ? (
            <p role="alert" className="mb-4 flex items-start gap-2 text-[15px] text-destructive">
              <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
              {problem.line}
            </p>
          ) : null}
          <BagLines lines={bag.lines} currency={bag.totals.currency} headingId="bag-heading" className="border-y border-border" />
        </div>
        <section aria-label="Order summary" className="rounded-2xl border border-border p-6 lg:sticky lg:top-8">
          <PriceSummary totals={bag.totals} pending={!delivery && "At checkout"} />
          <DiscountCode
            id="code"
            codes={bag.codes}
            hint={hint}
            problem={problem.code}
            back="/cart"
            className="mt-5 border-t border-border pt-5"
          />
          <a href="/checkout" className={cn(buttonVariants(), "mt-6 h-12 w-full text-[16px]")}>
            Check out
          </a>
          <p className="mt-4 text-center text-[14px] leading-[1.5] text-muted-foreground">{promise}</p>
        </section>
      </div>
    </div>
  )
}
