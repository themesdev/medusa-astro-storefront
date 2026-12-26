import type { HttpTypes } from "@medusajs/types"

import { defaultCountry, isDemo } from "@/lib/config"
import { demoRegions } from "@/lib/demo/catalog"
import { getCountryCookie } from "@/lib/data/cookies"
import { once, type Visit } from "@/lib/data/request"
import { readStore } from "@/lib/data/store"

export const listRegions = (visit: Visit) =>
  once(visit, "regions", async (): Promise<HttpTypes.StoreRegion[]> => {
    if (isDemo) return demoRegions
    const { regions } = await readStore<HttpTypes.StoreRegionListResponse>(visit, "/store/regions", {
      limit: 100,
      fields: "id,name,currency_code,*countries",
    })
    if (regions.length === 0) throw new Error("Your Medusa backend has no regions. Add one in Medusa Admin under Settings, Regions.")
    return regions
  })

export type Market = { country: string; region: HttpTypes.StoreRegion }

/** The country this visitor shops in, with the region that sets its currency, taxes and delivery. */
export async function getMarket(visit: Visit): Promise<Market> {
  const regions = await listRegions(visit)
  const wanted = [getCountryCookie(visit), defaultCountry]
  for (const country of wanted) {
    const region = country && regions.find((r) => r.countries?.some((c) => c.iso_2 === country))
    if (region) return { country, region }
  }
  const region = regions.find((r) => r.countries?.length) ?? regions[0]
  return { country: region.countries?.[0]?.iso_2 ?? defaultCountry, region }
}

/** The region that delivers to a country, if there is one. */
export const regionFor = async (visit: Visit, country: string) =>
  (await listRegions(visit)).find((r) => r.countries?.some((c) => c.iso_2 === country))

/** Every country the shop delivers to, by region, for a country list in a form. */
export type CountryGroup = { region: string; countries: { code: string; name: string }[] }

export const countryGroups = (regions: HttpTypes.StoreRegion[]): CountryGroup[] =>
  regions
    .filter((r) => r.countries?.length)
    .map((r) => ({
      region: `${r.name} (${r.currency_code.toUpperCase()})`,
      countries: r
        .countries!.map((c) => ({ code: c.iso_2!, name: c.display_name ?? c.name ?? c.iso_2! }))
        .sort((x, y) => x.name.localeCompare(y.name)),
    }))
