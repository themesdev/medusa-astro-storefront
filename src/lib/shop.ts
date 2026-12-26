/** Your shop's own words, links and photos. Change these first. */
export const shop = {
  name: "Veerhaven",
  title: "Bags made to be carried for years",
  description: "Backpacks, travel bags and small carry in heavy canvas, sewn in Rotterdam.",
  promise: "Returns within 30 days. Repairs free for five years.",
  email: "hello@veerhaven.example",
  /** What the page with everything you sell is called. */
  all: "All bags",
  search: "Search bags",
  home: {
    photo: { src: "/photos/hero.webp", alt: "An olive canvas backpack on a wooden bench by the harbour" },
    title: "Bags made to be carried for years",
    text: "Heavy canvas, stitched twice where it matters. We sew every bag in Rotterdam, and we repair it there too.",
    action: { label: "Shop all bags", href: "/products" },
  },
  about: {
    photo: { src: "/photos/workshop.webp", alt: "A sewing machine on a workbench, with rolls of canvas along the wall" },
    title: "Broken? Send it back and we sew it",
    text: "Straps wear, zips give up. Our workshop on the Veerhaven fixes both, for as long as we have the canvas on the shelf.",
    points: [
      "Repairs are free for the first five years",
      "Most bags are back with you within ten days",
      "Spare buckles and straps are always in stock",
    ],
    action: { label: "Delivery, returns and repairs", href: "/delivery" },
  },
  /** The small line at the bottom of every page. Set it to `null` to leave it out. */
  credit: { label: "Open-source storefront by themes.dev", href: "https://www.themes.dev/medusa-storefront/" } as {
    label: string
    href: string
  } | null,
}
