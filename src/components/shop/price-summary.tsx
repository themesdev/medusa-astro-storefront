import { money } from "@/lib/money"
import type { Totals } from "@/lib/totals"

/** Subtotal, delivery, discount, tax and total. `pending` is what stands at "Delivery" while the customer has not chosen one. */
export function PriceSummary({ totals: t, pending }: { totals: Totals; pending?: string | false }) {
  const row = "flex items-baseline justify-between gap-4"
  return (
    <dl className="flex flex-col gap-2.5 text-[15px]">
      <div className={row}>
        <dt>Subtotal</dt>
        <dd className="tabular-nums">{money(t.items, t.currency)}</dd>
      </div>
      {t.discount > 0 ? (
        <div className={row}>
          <dt>Discount</dt>
          <dd className="tabular-nums text-success">
            <span className="sr-only">minus </span>
            <span aria-hidden>−</span>
            {money(t.discount, t.currency)}
          </dd>
        </div>
      ) : null}
      <div className={row}>
        <dt>Delivery</dt>
        <dd className={pending ? "text-muted-foreground" : "tabular-nums"}>
          {pending ? pending : t.delivery === 0 ? "Free" : money(t.delivery, t.currency)}
        </dd>
      </div>
      {!t.taxIncluded && t.tax > 0 ? (
        <div className={row}>
          <dt>Tax</dt>
          <dd className="tabular-nums">{money(t.tax, t.currency)}</dd>
        </div>
      ) : null}
      <div className={`${row} mt-2 border-t border-border pt-4`}>
        <dt className="text-[17px] font-semibold">Total</dt>
        <dd className="text-right">
          <span className="text-[22px] leading-none font-semibold tracking-[-0.01em] tabular-nums">{money(t.total, t.currency)}</span>
          {t.taxIncluded && t.tax > 0 ? (
            <span className="mt-1 block text-[13px] text-muted-foreground tabular-nums">Including {money(t.tax, t.currency)} tax</span>
          ) : null}
        </dd>
      </div>
    </dl>
  )
}
