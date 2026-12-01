"use client"

import { useState } from "react"
import type { SitePack } from "@/lib/types"
import { PackVisual } from "./PackVisual"
import { PackDetails } from "./PackDetails"
import { ProductVisual } from "./ProductVisual"
import { SiteBadge } from "./SiteBadge"
import { Price } from "./Price"
import { Euro } from "./Euro"
import { ArrowIcon } from "./icons"
import styles from "./HomePacks.module.css"

// The home page's packs (3, starred in the web app). The middle one is the featured card: dark, gold-lined
// and raised above the other two. Each card: the pack's photo in a frame, "Promo" while one runs (no
// percentage: the client wants only the crossed-out price), the products inside as overlapping round
// thumbnails, the price with the old one crossed out beside it and the price in euros under them, and
// "Voir le pack". A click opens the details (what is inside, "Ajouter le pack") in a modal; the full
// cards are on /packs.
export function HomePacks({ packs }: { packs: SitePack[] }) {
  const [open, setOpen] = useState<SitePack | null>(null)
  return (
    <>
      <ul className={`${styles.grid} stagger`}>
        {packs.map((p, i) => {
          const count = p.items.reduce((n, x) => n + x.quantity, 0)
          const was = p.oldPrice ?? (p.value > p.price ? p.value : null)
          const featured = packs.length === 3 && i === 1
          return (
            <li key={p.id} className={featured ? styles.featuredItem : undefined}>
              <button type="button" className={`${styles.card} ${featured ? styles.featured : ""} ${!p.inStock ? styles.out : ""}`}
                onClick={() => setOpen(p)} aria-haspopup="dialog" aria-label={`${p.name} : voir le contenu du pack`}>
                <span className={styles.media}>
                  <span className={styles.photo}>
                    <PackVisual pack={p} sizes="(max-width: 680px) 45vw, 33vw" priority={i < 2} />
                  </span>
                  {p.oldPrice ? <span className={styles.promo}>Promo</span> : <SiteBadge label={p.badge} className={styles.badge} />}
                </span>

                <span className={styles.body}>
                  <span className={styles.kicker}>Pack · {count} article{count > 1 ? "s" : ""}</span>
                  <span className={styles.name}>{p.name}</span>

                  {p.items.length > 0 && (
                    <span className={styles.items} aria-hidden="true">
                      {p.items.slice(0, 4).map((x) => (
                        <span key={x.id} className={styles.thumb} title={x.name}>
                          <ProductVisual src={x.image} alt="" brand={x.brand} sizes="40px" />
                        </span>
                      ))}
                      {p.items.length > 4 && <span className={`${styles.thumb} ${styles.more}`}>+{p.items.length - 4}</span>}
                    </span>
                  )}

                  <span className={styles.foot}>
                    <span className={styles.price}>
                      <strong><Price amount={p.price} /></strong>
                      {was && <s><Price amount={was} /></s>}
                      <Euro amount={p.price} className={styles.euro} />
                    </span>
                    <span className={styles.cta}>
                      Voir le pack <ArrowIcon size={15} />
                    </span>
                  </span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      {open && <PackDetails pack={open} onClose={() => setOpen(null)} />}
    </>
  )
}
