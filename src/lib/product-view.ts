import type { HttpTypes } from "@medusajs/types"

import { productOptions, variantOptions, variantPrice, variantStock, type VariantPrice } from "@/lib/product"

/** A product as the page needs it in the browser. A whole product from Medusa is many times larger. */
export type ViewVariant = {
  id: string
  title: string
  options: Record<string, string>
  price: VariantPrice | null
  /** `null` means there is no limit. */
  stock: number | null
  photo: string | null
}
export type ProductView = {
  handle: string
  title: string
  subtitle: string | null
  photos: string[]
  options: { title: string; values: string[] }[]
  variants: ViewVariant[]
}

/** The photo that belongs to a variant: its own thumbnail in Medusa, or an address in its metadata as `image`. */
function variantPhoto(variant: HttpTypes.StoreProductVariant): string | null {
  const own = (variant as { thumbnail?: string | null }).thumbnail
  const meta = variant.metadata?.image
  return own || (typeof meta === "string" ? meta : null)
}

export function productView(product: HttpTypes.StoreProduct): ProductView {
  return {
    handle: product.handle,
    title: product.title,
    subtitle: product.subtitle,
    photos: [...(product.images ?? []).map((i) => i.url), product.thumbnail].filter((u): u is string => Boolean(u)),
    options: productOptions(product),
    variants: (product.variants ?? []).map((v) => ({
      id: v.id,
      title: v.title ?? "",
      options: variantOptions(v),
      price: variantPrice(v),
      stock: variantStock(v),
      photo: variantPhoto(v),
    })),
  }
}

/** The variant that has everything that was chosen. */
export function matching(view: Pick<ProductView, "variants">, chosen: Record<string, string>): ViewVariant | undefined {
  return view.variants.find((v) => Object.entries(chosen).every(([title, value]) => v.options[title] === value))
}

/** The variant in the address, or else the first one that is in stock. */
export const firstVariant = ({ variants }: ProductView, id?: string | null): ViewVariant | undefined =>
  variants.find((v) => v.id === id) ?? variants.find((v) => v.stock !== 0) ?? variants[0]

/** This variant's photo first, then the photos that belong to no variant. Photos of the other variants stay out of the way. */
export function photosFor(view: ProductView, variant: ViewVariant | undefined): string[] {
  const own = variant?.photo ?? null
  const others = new Set(view.variants.map((v) => v.photo).filter((p) => p !== own))
  return [...new Set([own, ...view.photos])].filter((p): p is string => p !== null && !others.has(p))
}
