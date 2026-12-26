// The demo shop. Used only when no Medusa backend is set (see `lib/config.ts`).
// The objects have the same shape as the answers of the Medusa Store API, so the pages cannot tell the difference.
import type { HttpTypes } from "@medusajs/types"

import type { Listing, ProductQuery } from "@/lib/data/products"

const TAX_RATE = 0.21

type Colour = { name: string; photo: string; stock?: number }
type Item = {
  handle: string
  title: string
  subtitle: string
  category: string
  collection?: string
  colours: Colour[]
  sizes?: { name: string; price: number }[]
  price: number
  was?: number
  scene?: string
  description: string
  specs: Record<string, string>
}

const items: Item[] = [
  {
    handle: "dock-backpack",
    title: "Dock Backpack",
    subtitle: "Roll-top backpack in waxed canvas",
    category: "backpacks",
    collection: "carry-every-day",
    colours: [
      { name: "Olive", photo: "dock-backpack-olive" },
      { name: "Black", photo: "dock-backpack-black" },
      { name: "Sand", photo: "dock-backpack-sand", stock: 3 },
    ],
    sizes: [
      { name: "22 L", price: 139 },
      { name: "28 L", price: 159 },
    ],
    price: 139,
    scene: "scene-backpack",
    description:
      "The bag we started with. The top rolls down to close around a small load and opens up when you pass the market on the way home. The laptop sleeve hangs clear of the bottom, so nothing hits the floor when you put it down.",
    specs: {
      Material: "Waxed cotton canvas, 500 g/m²",
      Laptop: "Up to 15 inch",
      Weight: "1,050 g",
      Rain: "Keeps out a shower; roll the top twice in heavy rain",
      Care: "Wipe clean and re-wax once a year",
    },
  },
  {
    handle: "ferry-carryall",
    title: "Ferry Carryall",
    subtitle: "Zipped tote with a leather base",
    category: "travel",
    collection: "a-night-away",
    colours: [
      { name: "Rust", photo: "ferry-weekender-rust" },
      { name: "Black", photo: "ferry-weekender-black" },
    ],
    price: 189,
    scene: "scene-weekender",
    description:
      "Room for one night away, in a shape that still looks right at the office. The base is a single piece of leather, so it stands up by itself and the corners do not wear through.",
    specs: {
      Material: "Cotton canvas with vegetable-tanned leather",
      Volume: "32 litres",
      Size: "42 × 40 × 18 cm",
      Weight: "1,240 g",
      Care: "Spot clean; feed the leather twice a year",
    },
  },
  {
    handle: "quay-tote",
    title: "Quay Tote",
    subtitle: "Heavy canvas shopper",
    category: "everyday",
    collection: "carry-every-day",
    colours: [
      { name: "Natural", photo: "quay-tote-natural" },
      { name: "Black", photo: "quay-tote-black" },
    ],
    price: 39,
    scene: "scene-tote",
    description:
      "A plain bag that carries 15 kilos of groceries without complaint. The handles are long enough for a winter coat and stitched through to the bottom.",
    specs: {
      Material: "Cotton canvas, 600 g/m²",
      Volume: "18 litres",
      Size: "38 × 42 × 12 cm",
      Weight: "340 g",
      Care: "Machine wash at 30 °C",
    },
  },
  {
    handle: "pier-sling",
    title: "Pier Sling",
    subtitle: "Small cross-body bag",
    category: "everyday",
    colours: [
      { name: "Black", photo: "pier-sling-black" },
      { name: "Olive", photo: "pier-sling-olive" },
    ],
    price: 49,
    was: 65,
    scene: "scene-sling",
    description:
      "Phone, keys, wallet and a paperback. The strap adjusts with one hand and the back pocket sits against your body, which is where your passport belongs.",
    specs: { Material: "Recycled nylon, 420 denier", Volume: "2.5 litres", Size: "17 × 23 × 6 cm", Weight: "260 g", Care: "Wipe clean" },
  },
  {
    handle: "locker-duffel",
    title: "Locker Duffel",
    subtitle: "Barrel bag for sport and short trips",
    category: "travel",
    collection: "a-night-away",
    colours: [
      { name: "Navy", photo: "locker-duffel-navy" },
      { name: "Olive", photo: "locker-duffel-olive" },
    ],
    price: 99,
    scene: "scene-duffel",
    description:
      "Fits a standard gym locker lengthways and the overhead rack of a train. A wet pocket at one end keeps your towel away from the rest.",
    specs: {
      Material: "Cotton canvas, coated inside",
      Volume: "35 litres",
      Size: "50 × 30 × 30 cm",
      Weight: "820 g",
      Care: "Wipe clean; air the wet pocket",
    },
  },
  {
    handle: "chart-sleeve",
    title: "Chart Sleeve",
    subtitle: "Laptop sleeve in wool felt",
    category: "everyday",
    colours: [
      { name: "Grey", photo: "chart-sleeve-grey" },
      { name: "Charcoal", photo: "chart-sleeve-charcoal" },
    ],
    sizes: [
      { name: "13 inch", price: 55 },
      { name: "14 inch", price: 55 },
      { name: "16 inch", price: 62 },
    ],
    price: 55,
    scene: "scene-sleeve",
    description:
      "Five millimetres of pressed wool with a leather flap that tucks in, so there is no zip to scratch the lid. Slides into the Dock Backpack in one move.",
    specs: { Material: "Pressed wool felt, leather flap", Thickness: "5 mm", Weight: "210 g (14 inch)", Care: "Brush when dry" },
  },
  {
    handle: "berth-packing-cubes",
    title: "Berth Packing Cubes",
    subtitle: "Set of three",
    category: "travel",
    collection: "a-night-away",
    colours: [
      { name: "Sand", photo: "berth-cubes-sand" },
      { name: "Black", photo: "berth-cubes-black" },
    ],
    price: 45,
    description:
      "A large one for clothes, a medium one for underwear and a small one for cables. The mesh lid shows what is inside, and together they fill the Locker Duffel exactly.",
    specs: {
      Material: "Ripstop nylon with a mesh lid",
      Contents: "3 cubes: 11, 6 and 3 litres",
      Weight: "240 g for the set",
      Care: "Machine wash at 30 °C",
    },
  },
  {
    handle: "buoy-wash-bag",
    title: "Buoy Wash Bag",
    subtitle: "Stands up beside the basin",
    category: "travel",
    colours: [
      { name: "Olive", photo: "buoy-washbag-olive" },
      { name: "Black", photo: "buoy-washbag-black", stock: 0 },
    ],
    price: 35,
    scene: "scene-washbag",
    description:
      "Tall enough for a full-size shampoo bottle and lined, so a leak stays inside. The side loop hangs it on a hook when there is no shelf.",
    specs: { Material: "Waxed canvas, coated lining", Volume: "4 litres", Size: "17 × 25 × 9 cm", Weight: "190 g", Care: "Wipe clean" },
  },
]

export const demoCategories: Listing[] = [
  {
    id: "pcat_backpacks",
    handle: "backpacks",
    title: "Backpacks",
    description: "Made for the train, the bike and the walk in between.",
    image: "/photos/scene-backpack.webp",
  },
  {
    id: "pcat_travel",
    handle: "travel",
    title: "Travel",
    description: "Bags for one night, one week, and everything that goes in them.",
    image: "/photos/scene-duffel.webp",
  },
  {
    id: "pcat_everyday",
    handle: "everyday",
    title: "Everyday",
    description: "Small bags you reach for without thinking.",
    image: "/photos/scene-tote.webp",
  },
]

export const demoCollections: Listing[] = [
  {
    id: "pcol_every_day",
    handle: "carry-every-day",
    title: "Carry every day",
    description: "The bags our customers use five days a week.",
  },
  { id: "pcol_night_away", handle: "a-night-away", title: "A night away", description: "One bag, and the pieces that keep it tidy." },
]

const country = (iso_2: string, display_name: string) =>
  ({ id: `ctr_${iso_2}`, iso_2, display_name, name: display_name.toUpperCase() }) as HttpTypes.StoreRegionCountry

export const demoRegions = [
  {
    id: "reg_eu",
    name: "European Union",
    currency_code: "eur",
    countries: [
      country("at", "Austria"),
      country("be", "Belgium"),
      country("dk", "Denmark"),
      country("fr", "France"),
      country("de", "Germany"),
      country("ie", "Ireland"),
      country("it", "Italy"),
      country("nl", "Netherlands"),
      country("es", "Spain"),
      country("se", "Sweden"),
    ],
  },
  { id: "reg_uk", name: "United Kingdom", currency_code: "gbp", countries: [country("gb", "United Kingdom")] },
] as HttpTypes.StoreRegion[]

/** Pounds are set by hand in a real shop. The demo takes 86 pence to the euro, in whole pounds. */
export const inCurrency = (euros: number, currency: string) => (currency === "gbp" ? Math.round(euros * 0.86) : euros)

const withoutTax = (amount: number) => Math.round((amount / (1 + TAX_RATE)) * 100) / 100

function toProduct(item: Item, index: number, currency: string): HttpTypes.StoreProduct {
  const sizes = item.sizes ?? [{ name: "", price: item.price }]
  const photo = (name: string) => `/photos/${name}.webp`
  const category = demoCategories.find((c) => c.handle === item.category)!
  const collection = demoCollections.find((c) => c.handle === item.collection)

  const variants = item.colours.flatMap((colour, c) =>
    sizes.map((size, s) => {
      const amount = inCurrency(size.price, currency)
      const original = inCurrency(item.was ? item.was + size.price - item.price : size.price, currency)
      return {
        id: ["variant", item.handle, colour.name, size.name]
          .filter(Boolean)
          .join("_")
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "_"),
        title: [colour.name, size.name].filter(Boolean).join(" / "),
        sku: null,
        manage_inventory: true,
        allow_backorder: false,
        inventory_quantity: colour.stock ?? 24,
        metadata: { image: photo(colour.photo) },
        options: [
          { id: `${item.handle}-c${c}`, value: colour.name, rank: c, option: { id: `${item.handle}-colour`, title: "Colour" } },
          ...(size.name
            ? [{ id: `${item.handle}-s${s}`, value: size.name, rank: s, option: { id: `${item.handle}-size`, title: "Size" } }]
            : []),
        ],
        calculated_price: {
          calculated_amount: amount,
          calculated_amount_with_tax: amount,
          calculated_amount_without_tax: withoutTax(amount),
          original_amount: original,
          original_amount_with_tax: original,
          original_amount_without_tax: withoutTax(original),
          currency_code: currency,
          is_calculated_price_tax_inclusive: true,
        },
      }
    }),
  )

  return {
    id: `prod_${item.handle}`,
    handle: item.handle,
    title: item.title,
    subtitle: item.subtitle,
    description: item.description,
    thumbnail: photo(item.colours[0].photo),
    images: [...item.colours.map((c) => c.photo), ...(item.scene ? [item.scene] : [])].map((name, rank) => ({
      id: name,
      url: photo(name),
      rank,
    })),
    categories: [{ id: category.id, name: category.title, handle: category.handle }],
    collection: collection ? { id: collection.id, title: collection.title, handle: collection.handle } : null,
    collection_id: collection?.id ?? null,
    metadata: { specs: item.specs },
    created_at: new Date(Date.UTC(2026, 10, 30 - index)).toISOString(),
    variants,
  } as unknown as HttpTypes.StoreProduct
}

export const demoProducts = (currency: string) => items.map((item, i) => toProduct(item, i, currency))

export function findDemoProducts(query: ProductQuery & { limit: number; offset: number; currency: string }) {
  const words = (query.q ?? "").toLowerCase().split(/\s+/).filter(Boolean)
  const found = demoProducts(query.currency).filter((p) => {
    if (query.handle && p.handle !== query.handle) return false
    if (query.categoryId && !p.categories?.some((c) => c.id === query.categoryId)) return false
    if (query.collectionId && p.collection_id !== query.collectionId) return false
    const text = `${p.title} ${p.subtitle} ${p.description} ${p.categories?.map((c) => c.name).join(" ")}`.toLowerCase()
    return words.every((w) => text.includes(w))
  })
  if (query.sort === "name") found.sort((a, b) => a.title.localeCompare(b.title))
  return { products: found.slice(query.offset, query.offset + query.limit), count: found.length }
}
