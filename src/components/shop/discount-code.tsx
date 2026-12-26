import { useRef, useState } from "react"
import { CircleAlert, Tag } from "lucide-react"
import { actions } from "astro:actions"

import { useBagForm } from "@/lib/bag-client"
import type { BagCode } from "@/lib/bag-view"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

type Props = {
  /** Different for each one on a page. */
  id: string
  codes: BagCode[]
  hint?: string | null
  /** What went wrong, when the form came back from the server. */
  problem?: string | null
  /** Where a form without JavaScript goes afterwards. */
  back: string
  className?: string
}

/** Add and remove a discount code. What it takes off is worked out by Medusa and shows in the totals. */
export function DiscountCode({ id, codes, hint: tip, problem, back, className }: Props) {
  const hint = codes.length ? null : tip
  const input = useRef<HTMLInputElement>(null)
  const [news, setNews] = useState("")
  const add = useBagForm(actions.bag.addCode, {
    problem,
    onDone: () => {
      if (input.current) input.current.value = ""
      setNews("The discount is on your bag.")
    },
  })
  const remove = useBagForm(actions.bag.removeCode, { onDone: () => setNews("The discount is off your bag.") })
  const error = add.error ?? remove.error

  return (
    <div className={className} aria-busy={add.pending || remove.pending}>
      <form method="post" action={actions.bag.addCode.queryString} onSubmit={add.onSubmit} noValidate>
        <input type="hidden" name="back" value={back} />
        <Label htmlFor={id} className="text-[15px]">
          Discount code
        </Label>
        <div className="mt-2 flex gap-2">
          <Input
            ref={input}
            id={id}
            name="code"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={60}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
            className="h-11 border-input px-3.5 text-base md:text-base"
          />
          <Button type="submit" variant="outline" aria-disabled={add.pending} className="h-11 px-4 text-[15px]">
            {add.pending ? "Checking…" : "Apply"}
          </Button>
        </div>
        {error ? (
          <p id={`${id}-error`} role="alert" className="mt-2 flex items-start gap-1.5 text-sm leading-[1.45] text-destructive">
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>{error}</span>
          </p>
        ) : hint ? (
          <p id={`${id}-hint`} className="mt-2 text-sm leading-[1.45] text-muted-foreground">
            {hint}
          </p>
        ) : null}
      </form>
      {codes.length ? (
        <ul className="mt-3 grid gap-2">
          {codes.map(({ code, automatic }) => (
            <li
              key={code}
              className={cn("flex min-h-10 items-center gap-2 rounded-lg bg-muted px-3 text-[15px]", remove.pending && "opacity-60")}
            >
              <Tag className="size-4 shrink-0" aria-hidden />
              <span className="min-w-0 flex-1 truncate font-medium">{code}</span>
              {automatic ? (
                <span className="text-muted-foreground">Automatic</span>
              ) : (
                <form
                  method="post"
                  action={actions.bag.removeCode.queryString}
                  onSubmit={(e) => {
                    remove.onSubmit(e)
                    // The button goes away with the code, so the keyboard moves on to the field first.
                    input.current?.focus()
                  }}
                >
                  <input type="hidden" name="back" value={back} />
                  <input type="hidden" name="code" value={code} />
                  <button
                    type="submit"
                    aria-disabled={remove.pending}
                    aria-label={`Remove the code ${code}`}
                    className="h-10 cursor-pointer rounded-sm text-foreground/75 underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    Remove
                  </button>
                </form>
              )}
            </li>
          ))}
        </ul>
      ) : null}
      <p role="status" className="sr-only">
        {news}
      </p>
    </div>
  )
}
