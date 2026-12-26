/** The sizes a photo comes in. The Worker makes each one once, when it is first asked for, and refuses any other. */
const WIDTHS = [160, 320, 640, 960, 1280, 1920]

const sized = (href: string, width: number) => `/_image?${new URLSearchParams({ href, w: String(width), f: "webp", q: "75" })}`

/**
 * Whether this is the one way to write the address of a picture: no query, no `%70` for a "p", no `//` or `/../`.
 * Otherwise one photo has endless addresses, and each would be resized again.
 */
function isPlain(href: string) {
  try {
    const url = new URL(href, "https://here.invalid")
    const local = url.origin === "https://here.invalid"
    const parts = url.pathname.slice(1).split("/")
    return (
      href === (local ? "" : url.origin) + url.pathname &&
      parts.every((part) => part && part === encodeURIComponent(decodeURIComponent(part)))
    )
  } catch {
    return false
  }
}

/** The addresses of one photo for an `<img>`. `sizes` tells the browser how wide it will be on the page. */
export function photo(src: string, sizes: string) {
  // An address with a query in it, for example. That photo shows too, only not made smaller.
  if (!isPlain(src)) return { src }
  return { src: sized(src, 960), srcSet: WIDTHS.map((w) => `${sized(src, w)} ${w}w`).join(", "), sizes }
}

/**
 * Whether the shop itself could have asked for this. Resizing costs money above a free amount, so nobody else gets to
 * choose. The address has to be letter for letter one that `photo` makes: comparing numbers instead would also let
 * "640abc" and "0x280" in, as new addresses of the same size.
 */
export function isOurPhoto(address: string) {
  const { pathname, search, searchParams } = new URL(address)
  const href = searchParams.get("href") ?? ""
  return isPlain(href) && WIDTHS.some((w) => pathname + search === sized(href, w))
}
