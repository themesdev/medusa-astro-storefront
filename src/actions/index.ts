import { account } from "@/actions/account"
import { bag } from "@/actions/bag"
import { checkout } from "@/actions/checkout"

/**
 * Everything that changes something: bags, orders and accounts. Each action takes a plain form, so a page can post to it
 * without JavaScript. `middleware.ts` runs it and sends the visitor on.
 * Actions are public addresses. Each one checks for itself what it gets and who is asking.
 */
export const server = { account, bag, checkout }
