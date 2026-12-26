import { siteUrl } from "@/lib/config"

export const GET = () =>
  new Response(
    [
      "User-agent: *",
      ...["/cart", "/checkout", "/orders/", "/account"].map((p) => `Disallow: ${p}`),
      "",
      `Sitemap: ${siteUrl}/sitemap.xml`,
      "",
    ].join("\n"),
  )
