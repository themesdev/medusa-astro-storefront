import type { APIRoute } from "astro"

import { siteUrl } from "@/lib/config"
import { listCategories, listProducts } from "@/lib/data/products"

const PER_REQUEST = 100
// One sitemap file holds at most 50,000 addresses. Split it before your shop gets there.
const MOST = 40_000

const escaped = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

export const GET: APIRoute = async (visit) => {
  const [categories, first] = await Promise.all([listCategories(visit), listProducts(visit, { limit: PER_REQUEST, sort: "name" })])
  const products = [...first.products]
  for (let page = 2; products.length < Math.min(first.count, MOST); page++) {
    const next = await listProducts(visit, { limit: PER_REQUEST, sort: "name", page })
    if (!next.products.length) break
    products.push(...next.products)
  }
  const pages: { path: string; changed?: string | null }[] = [
    ...["/", "/products", "/delivery"].map((path) => ({ path })),
    ...categories.map((c) => ({ path: `/categories/${c.handle}` })),
    ...products.map((p) => ({ path: `/products/${p.handle}`, changed: p.updated_at ?? p.created_at })),
  ]
  const urls = pages.map(
    ({ path, changed }) =>
      `<url><loc>${escaped(new URL(path, siteUrl).href)}</loc>${changed ? `<lastmod>${escaped(new Date(changed).toISOString())}</lastmod>` : ""}</url>`,
  )
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`,
    { headers: { "Content-Type": "application/xml" } },
  )
}
