import { useEffect, useRef, useState, type ReactNode } from "react"
import { CircleAlert } from "lucide-react"
import { actions } from "astro:actions"

import { useBagForm } from "@/lib/bag-client"
import { openBag } from "@/lib/bag-store"
import { locale } from "@/lib/config-public"
import { money } from "@/lib/money"
import { firstVariant, matching, photosFor, type ProductView as View } from "@/lib/product-view"
import { cn } from "@/lib/utils"
import { CommerceStock } from "@/components/blocks/commerce-stock"
import { PriceSale } from "@/components/blocks/price-sale"
import { Photo } from "@/components/shop/photo"
import { Button } from "@/components/ui/button"
import { Quantity } from "@/components/ui/quantity"

type Props = {
  view: View
  /** From the address, so a link can open one colour or size. */
  variantId?: string | null
  /** What went wrong, when the form came back from the server. */
  problem?: string | null
  /** What comes under the buy button, and under the photos. Both are plain HTML from the page. */
  aside?: ReactNode
  children?: ReactNode
}

/** The photos, the choices and the buy button: the part of a product page that changes with what someone picks. */
export function ProductView({ view, variantId, problem = null, aside, children }: Props) {
  const { options, variants } = view
  const [chosen, setChosen] = useState(() => firstVariant(view, variantId)?.options ?? {})
  const { pending, error, onSubmit } = useBagForm(actions.bag.add, { problem, onDone: openBag })
  const form = useRef<HTMLFormElement>(null)

  const variant = variants.length === 1 ? variants[0] : matching(view, chosen)
  const price = variant?.price
  const stock = variant ? variant.stock : 0
  const photos = photosFor(view, variant)

  const choose = (title: string, value: string) => {
    // A combination that does not exist: keep what was just chosen and move the rest to one that does.
    const match = matching(view, { ...chosen, [title]: value }) ?? variants.find((v) => v.options[title] === value)
    if (!match) return
    setChosen(match.options)
    window.history.replaceState(window.history.state, "", `?variant=${encodeURIComponent(match.id)}`)
  }

  // Someone quick, or a browser that remembers forms, can have chosen before this code was here.
  useEffect(() => {
    const picked = Object.fromEntries(
      options.flatMap((o) => {
        const value = form.current?.querySelector<HTMLInputElement>(`input[name="${CSS.escape(`option.${o.title}`)}"]:checked`)?.value
        return value ? [[o.title, value]] : []
      }),
    )
    const match = Object.keys(picked).length ? matching(view, picked) : undefined
    if (match) setChosen(match.options)
  }, [])

  return (
    <div className="grid gap-x-14 gap-y-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:grid-rows-[auto_1fr] lg:gap-y-12">
      <ul
        aria-label="Photos"
        // Reachable with the keyboard, because on a phone this row scrolls sideways.
        tabIndex={0}
        className={cn(
          "-mx-6 flex snap-x snap-mandatory gap-3 overflow-x-auto px-6 outline-none [scrollbar-width:none] focus-visible:ring-3 focus-visible:ring-ring/50 lg:mx-0 lg:grid lg:gap-4 lg:overflow-visible lg:px-0",
          photos.length > 1 && "lg:grid-cols-2",
        )}
      >
        {(photos.length ? photos : [null]).map((url, i) => (
          <li
            key={url ?? "none"}
            className={cn(
              "relative aspect-[4/5] shrink-0 snap-center overflow-hidden rounded-2xl bg-muted lg:w-auto",
              // An odd number of photos: the first one takes the full width, as a square.
              photos.length > 1 ? "w-[86%]" : "w-full",
              photos.length > 2 && photos.length % 2 === 1 && i === 0 && "lg:col-span-2 lg:aspect-square",
            )}
          >
            <Photo
              src={url}
              alt={i === 0 ? `${view.title}${variant && variants.length > 1 ? `, ${variant.title}` : ""}` : `${view.title}, photo ${i + 1}`}
              eager={i === 0}
              sizes="(min-width: 1024px) 40vw, 86vw"
            />
          </li>
        ))}
      </ul>

      <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <div className="lg:sticky lg:top-8">
          <h1 className="text-[34px] leading-[1.06] font-semibold tracking-[-0.02em] text-balance lg:text-[42px]">{view.title}</h1>
          {view.subtitle ? <p className="mt-2 text-[17px] leading-[1.45] text-muted-foreground">{view.subtitle}</p> : null}

          <div aria-live="polite" className="mt-5">
            {!price ? (
              <p className="text-[17px] text-muted-foreground">Not sold in your country yet.</p>
            ) : price.original ? (
              <PriceSale
                amount={price.amount}
                wasAmount={price.original}
                currency={price.currency}
                locale={locale}
                saving="amount"
                note={undefined}
              />
            ) : (
              <p className="text-[28px] leading-none font-semibold tracking-[-0.015em] tabular-nums">
                {money(price.amount, price.currency)}
              </p>
            )}
          </div>

          <form ref={form} method="post" action={actions.bag.add.queryString} onSubmit={onSubmit}>
            <input type="hidden" name="product" value={view.handle} />
            {options.map((option) => {
              const photoOf = (value: string) => variants.find((v) => v.options[option.title] === value)?.photo ?? null
              const withPhotos = /^colou?r$/i.test(option.title) && option.values.every(photoOf)
              // One value is not a choice.
              if (option.values.length < 2) return null
              return (
                <fieldset key={option.title} className="mt-7">
                  <legend className="text-[15px]">
                    <span className="font-semibold">{option.title}</span>{" "}
                    <span className="text-muted-foreground">{chosen[option.title]}</span>
                  </legend>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {option.values.map((value) => {
                      const match = matching(view, { ...chosen, [option.title]: value })
                      const out = !match || match.stock === 0
                      const photo = withPhotos ? photoOf(value) : null
                      return (
                        <label
                          key={value}
                          className={cn(
                            "relative cursor-pointer rounded-lg border border-input text-[15px] font-medium transition-colors hover:border-foreground has-checked:border-foreground has-checked:ring-1 has-checked:ring-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring/50 motion-reduce:transition-none",
                            photo ? "size-[72px] overflow-hidden bg-muted" : "grid h-11 min-w-14 place-items-center px-4",
                            out && "text-muted-foreground",
                          )}
                        >
                          <input
                            type="radio"
                            name={`option.${option.title}`}
                            value={value}
                            checked={chosen[option.title] === value}
                            onChange={() => choose(option.title, value)}
                            className="sr-only"
                          />
                          {photo ? <Photo src={photo} alt="" sizes="72px" className={cn(out && "opacity-40")} /> : null}
                          <span className={cn(photo && "sr-only", out && "line-through")}>{value}</span>
                          {out ? <span className="sr-only"> (sold out)</span> : null}
                        </label>
                      )
                    })}
                  </div>
                </fieldset>
              )
            })}

            {variant && price ? (
              <>
                {stock !== null ? <CommerceStock stock={stock} lowAt={5} cutoff={null} restock={null} className="mt-7" /> : null}
                {stock !== 0 ? (
                  <div className="mt-5 flex flex-wrap items-end gap-3">
                    <Quantity
                      key={variant.id}
                      id="quantity"
                      name="quantity"
                      label="Quantity"
                      defaultValue={1}
                      min={1}
                      max={Math.min(stock ?? 99, 99)}
                      className="[&_button]:size-12 [&_input]:h-12"
                    />
                    <Button
                      type="submit"
                      aria-disabled={pending}
                      aria-busy={pending}
                      className="h-12 min-w-36 flex-1 rounded-lg px-6 text-[16px]"
                    >
                      {pending ? "Adding…" : "Add to bag"}
                    </Button>
                  </div>
                ) : (
                  <p className="mt-3 text-[15px] leading-[1.5] text-muted-foreground">
                    This one is sold out.{variants.length > 1 ? " Another colour or size may still be here." : ""}
                  </p>
                )}
              </>
            ) : null}
            <p role="alert" className="text-[15px] text-destructive">
              {error ? (
                <span className="mt-3 flex items-start gap-2">
                  <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                  {error}
                </span>
              ) : null}
            </p>
          </form>

          {aside}
        </div>
      </div>
      <div>{children}</div>
    </div>
  )
}
