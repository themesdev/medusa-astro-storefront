# This project

An Astro 7 storefront for Medusa v2 on Cloudflare Workers. Server-rendered pages, Tailwind CSS v4, shadcn/ui on Base UI (style `base-nova`), and React only where something changes on the page.

## Where things are

| Path | What |
| --- | --- |
| `src/lib/shop.ts` | The shop's name, texts, photos and links. Change this first. |
| `src/lib/config.ts` | Reads the backend settings and decides once whether this is the demo shop (`isDemo`). Server only. |
| `src/lib/config-public.ts` | The two settings a browser may see. |
| `src/lib/data/` | Everything that reads from Medusa. Server only. Each function takes the visit (`Astro` in a page, the context in an action) first. |
| `src/lib/data/store.ts` | `readStore()` keeps an answer for a minute, `readLive()` never does. |
| `src/lib/data/customer.ts` | Who is signed in, and their orders. |
| `src/actions/` | Everything that changes a bag, an order or an account: Astro Actions that take a form. |
| `src/middleware.ts` | Forms without JavaScript, photo sizes, error pages and response headers. |
| `src/lib/forms.ts` | The fields and messages of every form, and where someone may go after signing in. |
| `src/lib/bag-client.ts`, `src/lib/bag-store.ts` | How the React parts and the header share the bag in the browser. |
| `src/lib/demo/` | The sample shop, in the same shape as Medusa's answers. Safe to delete together with the `isDemo` branches. |
| `src/lib/payment.ts` | Which Medusa payment providers have a form here. |
| `src/components/ui/` | shadcn/ui. |
| `src/components/blocks/` | Header, footer and breadcrumbs, from the free themes.dev library. |
| `src/components/form/`, `src/components/shop/`, `src/components/checkout/` | This storefront's own parts. `.astro` is plain HTML, `.tsx` is for the browser too. |

## Rules that keep the shop safe

- Prices, stock, delivery costs and totals come from Medusa on the server. Never accept an amount from the browser.
- Payments go through Medusa payment sessions. Do not create Stripe payments in this app, and never add a secret key to it.
- Never keep anything about a visitor in a module-level variable. One server serves many visitors. Use `once()` in `src/lib/data/request.ts`.
- `readStore()` is only for answers that are the same for everybody. The question has to hold all they depend on, such as `region_id`. Bags, customers and orders go through `readLive()`.
- With a backend set, never fall back to sample data. An error has to look like an error.
- Medusa v2 amounts are in major units: `89.5` is €89.50. Do not divide by 100.
- Pass `region_id` when you ask for products, or they come back without a price.
- Orders open by their long random id only. Do not add a lookup by order number or email without a login.
- The customer's token lives in an httpOnly cookie. Never return it from an action, pass it to a React part or put it in a page.
- `sdk` is shared by all visitors, so it must not remember a token. Send `authHeaders(visit)` with each request for a customer.
- Every account page calls `getCustomer(Astro)` itself and redirects when there is none. Every account action calls it too. A layout is not a check.
- An action answers with a sentence and never throws: Astro shows the message of a thrown error to the visitor.
- Keep actions on `accept: "form"` and `security.checkOrigin` on. Together they refuse forms that another site sends.
- Do not say whether an email address has an account: one message for a wrong password and an unknown address, one answer for a password link.
- After a form or signing in, only go to what `localPath()` lets through.
- A discount code is only a word. Medusa decides whether it counts and what it takes off.
- Photos go through `photo()` in `src/lib/photo.ts`. The Worker refuses every address that function does not make.

## Rules that keep it light

- Write new parts as `.astro`. Use React only for something that changes while someone looks at it.
- Use the weakest directive that works: none, then `client:visible`, then `client:idle`. Only the payment form uses `client:load`.
- A form has to work without JavaScript: a real `method`, `action={actions.x.y.queryString}`, and buttons of type submit. The React parts only make it faster.
- What you pass to a React part ends up in the page. Pass the few fields it shows, not a whole product or cart.
- Astro strips the space between two inline elements on separate lines. Write `{" "}` where you need it.

## Commands

`pnpm dev`, `pnpm build`, `pnpm preview`, `pnpm typecheck`, `pnpm test`, `pnpm format`. Run typecheck, test and build before you call something done. `pnpm preview` runs the build in Cloudflare's runtime, which is stricter than Node.js.

## Adding blocks

`components.json` knows the registry `@themesdev`, so `npx shadcn@latest add @themesdev/<name>` works. Answer no when it asks to overwrite a file in `src/components/ui/`. The MCP server in `.mcp.json` can search it. Blocks arrive with sample texts: pass your own props.
