import { useEffect, useRef } from "react"
import { ShoppingBag, X } from "lucide-react"

import { useBag } from "@/lib/bag-client"
import type { BagView } from "@/lib/bag-view"
import { money } from "@/lib/money"
import { cn } from "@/lib/utils"
import { Button, buttonVariants } from "@/components/ui/button"
import { BagLines } from "@/components/shop/bag-lines"

/** What is in the bag drawer. The drawer itself is a `<dialog>` in `Header.astro`, which the browser opens and closes. */
export function BagDrawer({ initial }: { initial: BagView }) {
  const bag = useBag(initial)
  const top = useRef<HTMLDivElement>(null)
  // From now on this shows changes by itself. Until then the header hides a bag that is behind (see `Header.astro`).
  useEffect(() => top.current?.closest("dialog")?.setAttribute("data-live", ""), [])

  return (
    <>
      <div ref={top} className="flex items-center justify-between border-b border-border px-6 py-4">
        <h2 id="bag-title" tabIndex={-1} className="text-[20px] font-semibold tracking-[-0.01em] outline-none">
          Your bag{bag.count ? <span className="ml-2 font-normal text-muted-foreground tabular-nums">{bag.count}</span> : null}
        </h2>
        <form method="dialog">
          <Button type="submit" variant="ghost" className="-mr-2 size-10" aria-label="Close your bag">
            <X aria-hidden />
          </Button>
        </form>
      </div>
      {bag.totals && bag.lines.length ? (
        <>
          <BagLines
            lines={bag.lines}
            currency={bag.totals.currency}
            headingId="bag-title"
            className="min-h-0 flex-1 overflow-y-auto px-6"
          />
          <div className="border-t border-border px-6 pt-5 pb-6">
            <div className="flex items-baseline justify-between text-[17px] font-semibold">
              <p>Subtotal</p>
              <p className="tabular-nums">{money(bag.totals.items - bag.totals.discount, bag.totals.currency)}</p>
            </div>
            <p className="mt-1 text-[15px] text-muted-foreground">
              {bag.totals.taxIncluded ? "Tax included. Delivery" : "Tax and delivery"} at checkout.
            </p>
            <a href="/checkout" className={cn(buttonVariants(), "mt-4 h-12 w-full text-[16px]")}>
              Check out
            </a>
            <a href="/cart" className={cn(buttonVariants({ variant: "outline" }), "mt-2 h-12 w-full text-[16px]")}>
              View your bag
            </a>
          </div>
        </>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center px-8 pb-16 text-center">
          <span className="grid size-12 place-items-center rounded-full bg-muted">
            <ShoppingBag className="size-5" aria-hidden />
          </span>
          <p className="mt-4 text-[17px] font-semibold">Nothing in here yet</p>
          <p className="mt-1 text-[15px] text-muted-foreground">What you add shows up here.</p>
          <a href="/products" className={cn(buttonVariants(), "mt-5 h-11 px-5 text-[15px]")}>
            See all products
          </a>
        </div>
      )}
    </>
  )
}
