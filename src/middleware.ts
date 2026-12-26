import { getActionContext } from "astro:actions"
import { defineMiddleware } from "astro:middleware"

import { isOurPhoto } from "@/lib/photo"

// The address of these pages is a key: to an order, or to a new password. No other site gets to see it.
const SECRET = /^\/(orders|account\/reset-password)(\/|$)/

export const onRequest = defineMiddleware(async (context, next) => {
  // By route and not by path: Astro finds the same route for "/_image/" and other spellings.
  if (context.routePattern === "/_image" && !isOurPhoto(context.request.url)) return new Response("Unknown photo or size", { status: 400 })

  // A form that was sent without JavaScript. When it worked the visitor goes on to a new page, so that reloading it does
  // not send the form again. When it did not, the same page shows what was typed and what is wrong.
  const { action, setActionResult, serializeActionResult } = getActionContext(context)
  if (action?.calledFrom === "form") {
    const result = await action.handler()
    const to = (result.data as { to?: string | null } | undefined)?.to
    if (to) return context.redirect(to, 303)
    setActionResult(action.name, serializeActionResult(result))
  }

  const response = await next()
  if (!response.headers.get("content-type")?.startsWith("text/html")) return response

  // Astro sends a page while it is still being made. Here it waits for the end: if Medusa stops answering halfway, the
  // visitor gets the error page and not half a shop that says "200 OK".
  const page = new Response(await response.text(), response)
  // Every page holds somebody's bag, prices and name.
  page.headers.set("Cache-Control", "private, no-store")
  page.headers.set("X-Content-Type-Options", "nosniff")
  page.headers.set("Content-Security-Policy", "frame-ancestors 'none'; base-uri 'self'; object-src 'none'")
  // "same-origin" and not "no-referrer", because then a browser would no longer say where a form comes from.
  page.headers.set("Referrer-Policy", SECRET.test(context.url.pathname) ? "same-origin" : "strict-origin-when-cross-origin")
  return page
})
