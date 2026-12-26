# Medusa Astro storefront

A free, open-source storefront for [Medusa v2](https://medusajs.com). Product pages, a bag, a checkout, discount codes and customer accounts, on Astro 7, Tailwind CSS v4 and [shadcn/ui](https://ui.shadcn.com). It runs on Cloudflare Workers.

It runs without a backend. Clone it, start it, and you have a working demo shop. Add two settings and it sells what is in your own Medusa.

![The homepage of the demo shop](.github/home.webp)

| Product page | Checkout |
| --- | --- |
| ![A product page with colours, sizes and stock](.github/product.webp) | ![The checkout, at the delivery step](.github/checkout.webp) |

This is the Astro edition of our [Next.js storefront for Medusa](https://github.com/themesdev/medusa-nextjs-storefront). The shop is the same, so you can click through it in the [live demo of the Next.js edition](https://medusa.themes.dev).

## Start

```bash
git clone https://github.com/themesdev/medusa-astro-storefront.git
cd medusa-astro-storefront
corepack enable
pnpm install
pnpm dev
```

Open <http://localhost:4321>. This is the demo shop: eight bags, a real bag and checkout, a sample account, and no payment.

## How much JavaScript it sends

Pages are HTML. React loads only for the parts that change while someone uses them: the choices on a product page, the bag, and the Stripe form.

| Page | This storefront | The Next.js edition |
| --- | --- | --- |
| Homepage, list, order | 0.6 kB | 175 to 177 kB |
| Product page | 97 kB | 180 kB |
| Bag page | 97 kB | 177 kB |
| Checkout without Stripe | 0 kB | 210 kB |

These are the JavaScript files a page loads by itself, with gzip, in the demo shop. The bag drawer adds about 92 kB on the first page where someone opens it. Everything but Stripe also works with JavaScript off.

## Connect your Medusa backend

No backend yet? `npx create-medusa-app@latest` makes one, with sample products.

1. Copy `.env.example` to `.env`.
2. Fill in the address of your backend and a publishable key. You find the key in Medusa Admin under Settings, Publishable API keys.
3. Start the storefront again.

```bash
MEDUSA_BACKEND_URL=http://localhost:9000
MEDUSA_PUBLISHABLE_KEY=pk_...
```

From then on everything comes from Medusa: products, categories, stock, regions, taxes, delivery options and orders. If your backend is down, visitors see an error page. They never see the sample products, and no order is made up.

Only the server of this shop talks to Medusa, never the browser. So you do not have to add it to `STORE_CORS`.

### What is kept, and for how long

Every page is made when someone asks for it. Prices depend on the country, stock changes, and the header shows the visitor's own bag, so a page made beforehand would be wrong for somebody.

To keep that fast, Medusa's answers about products, categories, collections and regions stay in Cloudflare's cache for a minute, for each region apart. A change in Medusa Admin shows within that minute. The bag, the checkout, accounts and orders are never kept. When someone adds a product, Medusa itself sets the price and checks the stock, and it checks the stock once more when they order. You can change the minute in `src/lib/data/store.ts`. This cache needs your own domain: on a `workers.dev` address every page asks Medusa.

### Product photos from another host

Cloudflare resizes the photos, and only from hosts you name. Your backend and Medusa's sample photos are already on the list. Add others, such as your S3 bucket, in `IMAGE_HOSTS`.

A photo comes in six widths, and the shop refuses any other size, so nobody can run up your bill with odd ones. A photo with a `?` in its address shows as it is, without resizing.

### Photos for categories and colours

- Give a category a photo on the homepage: add `image` to its metadata, with the address of the photo.
- Show a photo when someone picks a colour: give the variant a thumbnail in Medusa, or add `image` to its metadata.
- Show a table of facts on a product page: add `specs` to the product's metadata, for example `{ "Material": "Cotton", "Weight": "340 g" }`.

## Put it online

```bash
pnpm run deploy
```

This builds the shop and puts it on Cloudflare Workers with the `cf` command line tool, which asks you to sign in the first time. The settings in `.env` go into the build, so build again after a change. Set `SITE_URL` to your own address first.

Resizing photos uses [Cloudflare Images](https://developers.cloudflare.com/images/pricing/), which is free up to an amount each month.

Astro also runs elsewhere, with another [adapter](https://docs.astro.build/en/guides/on-demand-rendering/). Then change `src/lib/data/store.ts`, which uses Cloudflare's cache, and the photo service. We only tested Cloudflare.

## Payments

Which payments a customer sees depends on the providers you switch on for a region in Medusa.

- **Manual payment**, the one Medusa starts with, places the order without charging anything.
- **Stripe**: add [Medusa's Stripe module](https://docs.medusajs.com/resources/commerce-modules/payment/payment-provider/stripe) to your backend and put your Stripe publishable key in `PUBLIC_STRIPE_KEY`. Your secret key stays in Medusa.

Medusa works out what a customer pays. This app never sends an amount.

## Customer accounts

Accounts use Medusa's own sign-in with an email address and a password (`emailpass`), which is on in a new Medusa. Customers can create an account, sign in, see their orders and keep addresses. A bag that was filled before signing in comes along. Nobody needs an account to order.

Medusa's token stays in a cookie that scripts on the page cannot read. It lasts as long as `jwtExpiresIn` in your Medusa settings, one day by default.

### The email for a new password

Medusa makes the link, but it does not send it. Until your backend does, the shop asks customers who forgot their password to email you. To switch the links on:

1. Set up a [notification provider](https://docs.medusajs.com/resources/infrastructure-modules/notification) that sends email, with a template that shows `link`.
2. Add this file to your Medusa backend, and set `STOREFRONT_URL` there to the address of this shop.

```ts
// src/subscribers/password-reset.ts
import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { Modules } from "@medusajs/framework/utils"

type Data = { entity_id: string; actor_type: string; token: string }

export default async function sendPasswordLink({ event: { data }, container }: SubscriberArgs<Data>) {
  if (data.actor_type !== "customer") return
  const link = new URL("/account/reset-password", process.env.STOREFRONT_URL)
  link.searchParams.set("token", data.token)
  await container.resolve(Modules.NOTIFICATION).createNotifications({
    to: data.entity_id,
    channel: "email",
    template: "password-reset",
    data: { link: link.href },
  })
}

export const config: SubscriberConfig = { event: "auth.password_reset" }
```

3. Set `PASSWORD_RESET_EMAILS=true` in `.env`, and build again.

A link works once, for 15 minutes. Test it before you open.

### Before you open

- Limit how often one visitor can post to `/account/*` and `/_actions/*`, with a rate limiting rule in Cloudflare. Neither this app nor Medusa counts wrong passwords.
- Signing in and asking for a new password never tell whether an address has an account. Creating an account cannot hide it completely, because it works or it does not.
- Do not switch off Astro's `security.checkOrigin`. It is on by itself, and refuses forms that another website sends in the name of your customer.

## Discount codes

Customers can add and remove a code in the bag and at checkout. Make codes in Medusa Admin under Promotions. Medusa decides whether a code counts and what it takes off, so all its rules work: end dates, minimum amounts, certain products. Promotions that apply by themselves show up too.

## Make it yours

- **Words, photos and links**: `src/lib/shop.ts`.
- **Colours and corners**: the variables in `src/styles/global.css`. They are the standard shadcn/ui ones, so any shadcn theme works.
- **Delivery and returns**: `src/pages/delivery.astro` has sample text. Replace it before you open.
- **Language of prices and dates**: `PUBLIC_LOCALE`.

### Add more blocks

The header, the footer and several smaller parts come from the free [themes.dev library](https://www.themes.dev/ui/?ref=github), and you can add more of it from the command line:

```bash
npx shadcn@latest add @themesdev/faq-01
```

If it asks to overwrite a file you already have, such as `button.tsx`, answer no. A block without buttons or fields needs no `client:` directive: Astro then sends it as plain HTML.

Need more? [themes.dev UI Pro](https://www.themes.dev/pricing/?ref=github) is the paid library, with more shop pages. This storefront uses none of it, and works without it.

### Build with an AI agent

`AGENTS.md` tells your agent where things are and which rules keep a shop safe. `.mcp.json` connects it to the block library and to the Medusa documentation.

## What is in it

- Homepage, all products, categories, collections, search and page links
- Product page with options, sale prices, stock, related products and structured data for Google
- Bag as a drawer and as a page
- Checkout in three steps: details, delivery, payment. Delivery options and prices come from Medusa for the address
- Customer accounts: orders, addresses, details and a new password
- Discount codes in the bag and at checkout
- Several countries and currencies, with a picker in the footer
- Sitemap, robots file and page descriptions
- Works from 320 pixels wide, with a keyboard and with a screen reader

## What is not in it yet

- Older orders that someone placed as a guest do not move into a new account
- Signing in with Google or another service, and sign-in in two steps
- Payment forms for providers other than Stripe
- Translations

## What we tested

We ran the demo shop in Cloudflare's own runtime, from the first page to an order, with and without JavaScript. The calls to Medusa are the same as in the Next.js edition, which we tested against Medusa 2.25 with manual payment. This edition has only run against a small stand-in for Medusa, not against a real one. The Stripe form has not run against a live Stripe account in either edition. Place a test order and do a test payment before you open. If something is wrong, [tell us](https://github.com/themesdev/medusa-astro-storefront/issues).

## How it relates to Medusa's own starter

Medusa has an official [DTC Starter](https://github.com/medusajs/dtc-starter), a backend and a storefront in one repository. Its storefront uses Tailwind CSS v3 without shadcn/ui. This is a storefront only. You can point it at the same backend. This project is not made by Medusa.

## Commands

| Command | What it does |
| --- | --- |
| `pnpm dev` | Starts the shop on your computer |
| `pnpm build` and `pnpm preview` | Builds it and runs it as in production |
| `pnpm run deploy` | Builds it and puts it on Cloudflare |
| `pnpm test` | Tests prices, totals, options, photos, the demo bag and the demo account |
| `pnpm typecheck`, `pnpm format` | Checks types, tidies code |

It needs Node.js 22.23 or newer.

## Licence

[MIT](LICENSE), photos included. Use it for your own shop or for a client's. A link back is welcome and not required: `credit` in `src/lib/shop.ts` switches it off.

Made by [themes.dev](https://www.themes.dev/medusa-storefront/?ref=github).
