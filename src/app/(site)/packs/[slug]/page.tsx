import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { getPack } from "@/lib/packs"
import { PackBuy } from "@/components/PackBuy"
import { ProductVisual } from "@/components/ProductVisual"
import { PackVisual } from "@/components/PackVisual"
import { PackSaving } from "@/components/PackSaving"
import { ChatIcon, ShieldIcon, TruckIcon } from "@/components/icons"
import styles from "./pack.module.css"
import { Euro } from "@/components/Euro"
import { Price } from "@/components/Price"
import { Countdown } from "@/components/Countdown"

export const revalidate = 900 // 15 min: real changes are pushed at once by the web app (api/revalidate)

type Params = Promise<{ slug: string }>

// built on the first visit, then served from the cache (refreshed every 5 min, or at once by the web app)
export function generateStaticParams() {
  return []
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const p = await getPack((await params).slug)
  return p ? { title: `Pack ${p.name}`, description: p.description || undefined } : { title: "Pack introuvable" }
}

export default async function PackPage({ params }: { params: Params }) {
  const p = await getPack((await params).slug)
  if (!p) notFound()
  const count = p.items.reduce((n, i) => n + i.quantity, 0)

  return (
    <div className="container">
      <nav className={styles.crumbs} aria-label="Fil d'Ariane">
        <Link href="/">Accueil</Link><span>/</span><Link href="/packs">Nos packs</Link>
      </nav>

      <div className={styles.layout}>
        <div className={styles.gallery}>
          <div className={styles.photo}>
            <PackVisual pack={p} priority sizes="(max-width: 900px) 100vw, 620px" />
            {p.oldPrice && <span className={styles.saving}>Promo</span>}
          </div>
        </div>

        <div className={styles.info}>
          <span className="script text-gold">Le pack</span>
          <h1>{p.name}</h1>
          <p className={styles.meta}>{count} articles · {p.items.length} produit{p.items.length > 1 ? "s" : ""}</p>

          <div className={styles.priceBox}>
            <strong><Price amount={p.price} /><Euro amount={p.price} /></strong>
            {p.oldPrice && <s className={styles.oldPrice}><Price amount={p.oldPrice} /></s>}
          </div>
          {p.promoEnds && <Countdown until={p.promoEnds} className={styles.countdown} />}
          {/* separately vs the pack, the value bar, what the client saves */}
          <PackSaving value={p.value} price={p.price} large />

          {p.description && <p className={styles.about}>{p.description}</p>}

          <PackBuy pack={p} />

          <h2 className={styles.inside}>Dans ce pack</h2>
          <ul className={styles.items}>
            {p.items.map((i) => (
              <li key={i.id}>
                <Link prefetch={false} href={`/produit/${i.slug}`} className={styles.item}>
                  <span className={styles.thumb}><ProductVisual src={i.image} alt={i.name} sizes="80px" /></span>
                  <span className={styles.itemText}>
                    {i.brand && <small>{i.brand}</small>}
                    <strong>{i.name}</strong>
                    <span><Price amount={i.price} />{i.quantity > 1 ? ` × ${i.quantity}` : ""}</span>
                  </span>
                  {i.quantity > 1 && <span className={styles.qty}>× {i.quantity}</span>}
                </Link>
              </li>
            ))}
          </ul>

          <ul className={styles.promises}>
            <li><TruckIcon size={20} /> Livraison à Abidjan, paiement à la livraison</li>
            <li><ShieldIcon size={20} /> Produits authentiques, contrôlés en boutique</li>
            <li><ChatIcon size={20} /> Composé par nos conseillères</li>
          </ul>
        </div>
      </div>
    </div>
  )
}
