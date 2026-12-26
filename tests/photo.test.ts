import assert from "node:assert/strict"
import { test } from "node:test"

import { isOurPhoto, photo } from "../src/lib/photo.ts"

const shop = "https://shop.example"
const asked = (search: string, path = "/_image") => isOurPhoto(`${shop}${path}?${search}`)
const LOCAL = "href=%2Fphotos%2Fa.webp"

test("every address the shop makes is accepted", () => {
  for (const src of ["/photos/a.webp", "https://cdn.example.com/shop/a%20b.jpg", "http://localhost:9000/static/1-a.png"]) {
    const { srcSet, src: main } = photo(src, "50vw")
    for (const address of [main, ...srcSet!.split(", ").map((s) => s.split(" ")[0])]) assert.ok(isOurPhoto(shop + address), address)
  }
})

test("another size, quality, format or spelling is refused", () => {
  assert.ok(asked(`${LOCAL}&w=640&f=webp&q=75`))
  for (const w of ["99", "640abc", "0x280", "6.4e2", "640.0", "%20640", "+640", "0640", "-640", "", "640&w=960", "99&w=640"])
    assert.ok(!asked(`${LOCAL}&w=${w}&f=webp&q=75`), w)
  for (const rest of [
    "f=png&q=75",
    "f=webp&q=100",
    "f=webp&q=75.0",
    "f=webp&q=75&h=10",
    "f=webp&q=75&x=1",
    "f=webp&q=75&",
    "q=75&f=webp",
    "f=webp",
  ])
    assert.ok(!asked(`${LOCAL}&w=640&${rest}`), rest)
  for (const path of ["/_image/", "//_image", "/%5Fimage"]) assert.ok(!asked(`${LOCAL}&w=640&f=webp&q=75`, path), path)
})

test("one photo has one address", () => {
  for (const href of [
    "",
    "photos/a.webp",
    "//evil.example/a.webp",
    "/photos//a.webp",
    "/photos/../a.webp",
    "/photos/a.webp?1",
    "/photos/a.webp#1",
    "/%70hotos/a.webp",
    "https://cdn.example.com/a.jpg?1",
    "HTTPS://CDN.example.com/a.jpg",
    "https://cdn.example.com:443/a.jpg",
    "https://me@cdn.example.com/a.jpg",
    "data:image/png;base64,AAAA",
  ])
    assert.ok(!asked(String(new URLSearchParams({ href, w: "640", f: "webp", q: "75" }))), href)
})

test("a photo with a query shows as it is", () => {
  assert.deepEqual(photo("https://cdn.example.com/a.jpg?v=2", "50vw"), { src: "https://cdn.example.com/a.jpg?v=2" })
})
