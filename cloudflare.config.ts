import { defineConfig } from "cf/config"

// The Worker this shop runs in. `astro dev`, `astro preview` and `cf deploy` all read it.
// The adapter adds the bindings for files and for resizing photos.
export default defineConfig({
  worker: {
    name: "medusa-astro-storefront",
    compatibilityDate: "2026-12-01",
    observability: { enabled: true },
  },
})
