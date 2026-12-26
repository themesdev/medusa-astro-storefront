import type { HttpTypes } from "@medusajs/types"

import { isDemo } from "@/lib/config"
import { demoCategories, demoCollections, findDemoProducts } from "@/lib/demo/catalog"
import { getMarket } from "@/lib/data/regions"
import { once, type Visit } from "@/lib/data/request"
import { readStore } from "@/lib/data/store"

const FIELDS = "*variants.calculated_price,+variants.inventory_quantity,*variants.options,*categories,*collection,*images,+metadata"

export const PAGE_SIZE = 12

/** Sort orders the Store API can do itself, so they hold for the whole catalogue and not just one page. */
export const sorts = [
  { value: "newest", label: "Newest", order: "-created_at" },
  { value: "name", label: "Name, A to Z", order: "title" },
] as const
export type Sort = (typeof sorts)[number]["value"]

export type ProductQuery = {
  q?: string
  handle?: string
  categoryId?: string
  collectionId?: string
  sort?: Sort
  page?: number
  limit?: number
}

export async function listProducts(visit: Visit, query: ProductQuery = {}): Promise<{ products: HttpTypes.StoreProduct[]; count: number }> {
  const { region, country } = await getMarket(visit)
  const limit = query.limit ?? PAGE_SIZE
  const offset = (Math.max(1, query.page ?? 1) - 1) * limit
  if (isDemo) return findDemoProducts({ ...query, limit, offset, currency: region.currency_code })

  const { products, count } = await readStore<HttpTypes.StoreProductListResponse>(visit, "/store/products", {
    limit,
    offset,
    region_id: region.id,
    country_code: country,
    fields: FIELDS,
    order: sorts.find((s) => s.value === query.sort)?.order ?? sorts[0].order,
    ...(query.q ? { q: query.q } : {}),
    ...(query.handle ? { handle: query.handle } : {}),
    ...(query.categoryId ? { category_id: query.categoryId } : {}),
    ...(query.collectionId ? { collection_id: query.collectionId } : {}),
  })
  return { products, count }
}

export const getProduct = async (visit: Visit, handle: string) => (await listProducts(visit, { handle, limit: 1 })).products[0] ?? null

export type Listing = { id: string; handle: string; title: string; description: string; image?: string }

const imageOf = (metadata: Record<string, unknown> | null | undefined) => (typeof metadata?.image === "string" ? metadata.image : undefined)

/** Top-level categories. Put an image address in a category's metadata as `image` to show it on the homepage. */
export const listCategories = (visit: Visit) =>
  once(visit, "categories", async (): Promise<Listing[]> => {
    if (isDemo) return demoCategories
    const { product_categories } = await readStore<HttpTypes.StoreProductCategoryListResponse>(visit, "/store/product-categories", {
      limit: 50,
      parent_category_id: "null",
      fields: "id,name,handle,description,rank,metadata",
      order: "rank",
    })
    return product_categories.map((c) => ({
      id: c.id,
      handle: c.handle,
      title: c.name,
      description: c.description ?? "",
      image: imageOf(c.metadata),
    }))
  })

export async function getCategory(visit: Visit, handle: string): Promise<Listing | null> {
  if (isDemo) return demoCategories.find((c) => c.handle === handle) ?? null
  const { product_categories } = await readStore<HttpTypes.StoreProductCategoryListResponse>(visit, "/store/product-categories", {
    handle,
    limit: 1,
    fields: "id,name,handle,description,metadata",
  })
  const c = product_categories[0]
  return c ? { id: c.id, handle: c.handle, title: c.name, description: c.description ?? "", image: imageOf(c.metadata) } : null
}

export async function getCollection(visit: Visit, handle: string): Promise<Listing | null> {
  if (isDemo) return demoCollections.find((c) => c.handle === handle) ?? null
  const { collections } = await readStore<HttpTypes.StoreCollectionListResponse>(visit, "/store/collections", {
    handle,
    limit: 1,
    fields: "id,title,handle,metadata",
  })
  const c = collections[0]
  if (!c) return null
  const description = typeof c.metadata?.description === "string" ? c.metadata.description : ""
  return { id: c.id, handle: c.handle, title: c.title, description, image: imageOf(c.metadata) }
}
