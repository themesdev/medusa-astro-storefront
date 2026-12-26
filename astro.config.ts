import cloudflare from "@astrojs/cloudflare"
import react from "@astrojs/react"
import tailwindcss from "@tailwindcss/vite"
import { defineConfig, envField, fontProviders } from "astro/config"
import { loadEnv } from "vite"

const env = loadEnv(process.env.NODE_ENV ?? "development", process.cwd(), "")

if (Boolean(env.MEDUSA_BACKEND_URL) !== Boolean(env.MEDUSA_PUBLISHABLE_KEY)) {
  throw new Error("Set both MEDUSA_BACKEND_URL and MEDUSA_PUBLISHABLE_KEY to use your Medusa backend, or neither to run the demo shop.")
}

// Where product photos may come from: your backend, Medusa's sample photos, and the hosts you name yourself.
const backend = env.MEDUSA_BACKEND_URL ? new URL(env.MEDUSA_BACKEND_URL) : null
const photoHosts = (env.IMAGE_HOSTS ?? "")
  .split(",")
  .map((h) => h.trim())
  .filter(Boolean)

export default defineConfig({
  site: env.SITE_URL || "http://localhost:4321",
  // Every page is made for one visitor: their country sets the prices, and the header shows their bag.
  output: "server",
  adapter: cloudflare(),
  // Bags and sign-ins live in cookies and in Medusa, so there is no session store to set up.
  session: false,
  integrations: [react()],
  image: {
    remotePatterns: [
      { protocol: "https", hostname: "medusa-public-images.s3.eu-west-1.amazonaws.com" },
      ...photoHosts.map((hostname) => ({ protocol: "https", hostname })),
      ...(backend ? [{ protocol: backend.protocol.replace(":", ""), hostname: backend.hostname, port: backend.port }] : []),
    ],
  },
  fonts: [
    {
      provider: fontProviders.fontsource(),
      name: "Geist",
      cssVariable: "--font-geist",
      weights: ["100 900"],
      styles: ["normal"],
      subsets: ["latin"],
      fallbacks: ["ui-sans-serif", "system-ui", "sans-serif"],
    },
  ],
  env: {
    schema: {
      // "server" never reaches the browser. The browser does not talk to Medusa at all.
      MEDUSA_BACKEND_URL: envField.string({ context: "server", access: "public", optional: true }),
      MEDUSA_PUBLISHABLE_KEY: envField.string({ context: "server", access: "public", optional: true }),
      DEFAULT_COUNTRY: envField.string({ context: "server", access: "public", default: "nl" }),
      PASSWORD_RESET_EMAILS: envField.boolean({ context: "server", access: "public", default: false }),
      SITE_URL: envField.string({ context: "server", access: "public", default: "http://localhost:4321" }),
      PUBLIC_LOCALE: envField.string({ context: "client", access: "public", default: "en-GB" }),
      PUBLIC_STRIPE_KEY: envField.string({ context: "client", access: "public", optional: true }),
    },
  },
  vite: {
    plugins: [tailwindcss()],
    // Vite finds the icons too late by itself. Then it loads React a second time, and the first page of `pnpm dev` fails.
    environments: { ssr: { optimizeDeps: { include: ["@lucide/astro"] } } },
  },
})
