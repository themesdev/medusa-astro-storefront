declare namespace App {
  interface Locals {
    /** What was already looked up during this one request. See `lib/data/request.ts`. */
    memo?: Map<string, Promise<unknown>>
  }
}
