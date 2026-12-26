import type { BagView } from "@/lib/bag-view"

// The bag as this browser last heard it from the server. It lets the header, the drawer and the bag page agree after a
// change without loading the page again. Pages arrive with the right bag in them already, so this starts empty.
let latest: BagView | null = null
const listeners = new Set<() => void>()

export const bagStore = {
  get: () => latest,
  set(bag: BagView) {
    // On the server this variable would be shared by everybody who shops here.
    if (import.meta.env.SSR) throw new Error("The bag store is for the browser only.")
    latest = bag
    for (const tell of listeners) tell()
  },
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => void listeners.delete(listener)
  },
}

/** The header listens for this and opens the drawer. */
export const BAG_OPEN = "bag:open"
export const openBag = () => document.dispatchEvent(new Event(BAG_OPEN))
