import { useState, useSyncExternalStore, useTransition, type SubmitEvent } from "react"
import type { SafeResult } from "astro:actions"

import { bagStore } from "@/lib/bag-store"
import type { BagView } from "@/lib/bag-view"

export type BagAnswer = { error: string | null; bag: BagView | null }
type BagAction = (form: FormData) => Promise<SafeResult<never, BagAnswer>>

const FAILED = "That did not work. Your bag has not changed. Please try again."

/** The bag to show: the one the page came with, until something changes it. */
export const useBag = (initial: BagView) =>
  useSyncExternalStore(
    bagStore.subscribe,
    () => bagStore.get() ?? initial,
    () => initial,
  )

// One change at a time. Two at once would both start from the same bag, and one of them would be lost.
let line: Promise<unknown> = Promise.resolve()

function send(action: BagAction, form: FormData): Promise<string | null> {
  const turn = line.then(async () => {
    try {
      const { data, error } = await action(form)
      if (error) return FAILED
      if (data.bag) bagStore.set(data.bag)
      return data.error
    } catch {
      return FAILED // no connection
    }
  })
  line = turn
  return turn
}

/**
 * A form that changes the bag without loading the page again. The form keeps its own `action` address, so it also works
 * before this code has loaded, and without it.
 */
export function useBagForm(action: BagAction, { problem = null, onDone }: { problem?: string | null; onDone?: (form: FormData) => void }) {
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState(problem)
  const onSubmit = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault()
    // Buttons are not `disabled` while they wait, because that would drop the keyboard focus.
    if (pending) return
    const form = new FormData(e.currentTarget, e.nativeEvent.submitter)
    startTransition(async () => {
      const failed = await send(action, form)
      startTransition(() => setError(failed))
      if (!failed) onDone?.(form)
    })
  }
  return { pending, error, onSubmit }
}
