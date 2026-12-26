import { CircleAlert, Minus, Plus } from "lucide-react"
import { actions } from "astro:actions"

import { useBagForm } from "@/lib/bag-client"
import type { BagLine } from "@/lib/bag-view"
import { money } from "@/lib/money"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Photo } from "@/components/shop/photo"

type Props = {
  lines: BagLine[]
  currency: string
  /** The heading above the bag. It gets the keyboard focus when a line, and the button that removed it, is gone. */
  headingId: string
  className?: string
}

/** The lines of the bag, with quantity and remove. */
export function BagLines({ lines, currency, headingId, className }: Props) {
  return (
    <ul className={cn("divide-y divide-border", className)}>
      {lines.map((line) => (
        <Line key={line.id} line={line} currency={currency} headingId={headingId} />
      ))}
    </ul>
  )
}

function Line({ line, currency, headingId }: { line: BagLine; currency: string; headingId: string }) {
  const { pending, error, onSubmit } = useBagForm(actions.bag.quantity, {
    onDone: (form) => form.get("quantity") === "0" && setTimeout(() => document.getElementById(headingId)?.focus()),
  })
  return (
    <li className={cn("flex gap-4 py-5 transition-opacity", pending && "opacity-60")} aria-busy={pending}>
      <a
        href={line.href}
        tabIndex={-1}
        aria-hidden
        className="relative aspect-[4/5] w-20 shrink-0 self-start overflow-hidden rounded-lg bg-muted"
      >
        <Photo src={line.image} alt="" sizes="80px" />
      </a>
      <form method="post" action={actions.bag.quantity.queryString} onSubmit={onSubmit} className="flex min-w-0 flex-1 flex-col">
        <input type="hidden" name="line" value={line.id} />
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <a
              href={line.href}
              className="rounded-sm text-[16px] leading-[1.3] font-semibold outline-none hover:underline hover:underline-offset-4 focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {line.title}
            </a>
            {line.detail ? <p className="mt-0.5 text-[15px] text-muted-foreground">{line.detail}</p> : null}
          </div>
          <p className="text-right text-[15px] font-medium tabular-nums">
            {money(line.total, currency)}
            {line.original ? (
              <del className="block font-normal text-muted-foreground">
                <span className="sr-only">Was </span>
                {money(line.original, currency)}
              </del>
            ) : null}
          </p>
        </div>
        <div className="mt-auto flex items-center justify-between gap-3 pt-3">
          <div role="group" aria-label={`Quantity of ${line.title}`} className="flex items-center rounded-lg border border-input">
            <Button
              type="submit"
              name="quantity"
              value={line.quantity - 1}
              variant="ghost"
              className="size-10"
              aria-label="One less"
              aria-disabled={pending}
            >
              <Minus aria-hidden />
            </Button>
            <span role="status" className="min-w-7 text-center text-[15px] tabular-nums">
              {line.quantity}
            </span>
            <Button
              type="submit"
              name="quantity"
              value={line.quantity + 1}
              variant="ghost"
              className="size-10"
              aria-label="One more"
              aria-disabled={pending}
            >
              <Plus aria-hidden />
            </Button>
          </div>
          <button
            type="submit"
            name="quantity"
            value={0}
            aria-disabled={pending}
            aria-label={`Remove ${line.title}`}
            className="h-10 cursor-pointer rounded-sm text-[15px] text-muted-foreground underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            Remove
          </button>
        </div>
        {error ? (
          <p role="alert" className="mt-2 flex items-start gap-1.5 text-sm text-destructive">
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            {error}
          </p>
        ) : null}
      </form>
    </li>
  )
}
