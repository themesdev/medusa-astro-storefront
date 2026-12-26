/** The sizes a photo comes in. The Worker makes each one once, when it is first asked for, and refuses any other. */
const WIDTHS = [160, 320, 640, 960, 1280, 1920]
const QUALITY = "75"
const FORMAT = "webp"

const sized = (src: string, width: number) => `/_image?${new URLSearchParams({ href: src, w: String(width), f: FORMAT, q: QUALITY })}`

/** The addresses of one photo for an `<img>`. `sizes` tells the browser how wide it will be on the page. */
export function photo(src: string, sizes: string) {
  return { src: sized(src, 960), srcSet: WIDTHS.map((w) => `${sized(src, w)} ${w}w`).join(", "), sizes }
}

/** Resizing costs money above a free amount, so nobody else gets to choose the size. */
export const isOurSize = (query: URLSearchParams) =>
  WIDTHS.includes(Number(query.get("w"))) &&
  query.get("q") === QUALITY &&
  query.get("f") === FORMAT &&
  [...query.keys()].every((k) => ["href", "w", "q", "f"].includes(k))
