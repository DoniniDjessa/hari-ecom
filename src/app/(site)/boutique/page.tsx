import type { Metadata } from "next"
import { getProducts, getUniverseCards, withPhotosFirst } from "@/lib/catalog"
import { toCard } from "@/lib/types"
import { Catalogue } from "@/components/Catalogue"

// A static page kept in the CDN (refreshed every 15 min, or at once by the web app): ?univers= / ?q= / ?tri=
// are read in the browser by the catalogue. Reading them here made Vercel render the whole catalogue
// (~1 MB) again at every visit and every link prefetch.
export const revalidate = 900

export const metadata: Metadata = {
  title: "Boutique : tous nos soins",
  description: "Toute la boutique Hari Store : soins visage, corps, bébé et bien-être, authentiques et livrés partout à Abidjan.",
  alternates: { canonical: "/boutique" },
}

export default async function Boutique() {
  const [all, universes] = await Promise.all([getProducts(), getUniverseCards()])
  const products = withPhotosFirst(all).map(toCard)
  return (
    <Catalogue
      products={products}
      universes={universes.map(({ name, roundImage }) => ({ name, image: roundImage }))}
    />
  )
}
