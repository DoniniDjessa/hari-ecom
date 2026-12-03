import { NextResponse } from "next/server"
import { getProducts, withPhotosFirst } from "@/lib/catalog"
import { toCard } from "@/lib/types"

// The light catalogue (what a product card shows) for the instant search, the favourites and the products
// seen lately. Kept like the catalogue (5 min, refreshed at once by the web app: api/revalidate); the browser
// asks again each time (the server's copy answers at once), so a new product is found by the search at once.
export const revalidate = 900 // 15 min: real changes are pushed at once by the web app (api/revalidate)

export async function GET() {
  const products = withPhotosFirst(await getProducts()).map(toCard)
  return NextResponse.json(products, {
    // the browser keeps it 5 min (~650 KB)
    headers: { "Cache-Control": "public, max-age=300" },
  })
}
