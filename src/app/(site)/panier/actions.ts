"use server"

import { headers } from "next/headers"
import { db } from "@/lib/db"
import { formatPrice, hasPrice } from "@/lib/site"
import { flashPrices, packFlashPrices } from "@/lib/catalog"

// Places an order from the cart: it lands in the web app (Livraisons › Commandes en ligne), which calls
// the client back to confirm. Only ids and quantities come from the browser: names, prices and
// availability are read again from the catalogue here.

export type OrderInput = {
  name: string
  phone: string
  place: string
  note: string
  /** cart lines: a product id, or "pack:<id>" */
  lines: { id: string; quantity: number }[]
  /** "livraison": paid at the door (default); "wave": paid now with the Wave link (wave-actions.ts) */
  payment?: "livraison" | "wave"
}

type Row = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any
/** promo: sold at its promotion price (web app › Ventes flash): such an order is paid online only */
type Item = { kind: "product" | "pack"; id: string; code?: string; name: string; quantity: number; unitPrice: number; total: number; detail?: string; promo?: boolean }

// orders per address, kept in memory: 5 in 10 minutes at most
const recent = new Map<string, number[]>()

const uuid = /^[0-9a-f-]{36}$/i
const stockOf = (r: Row) => ((r.stock ?? []) as Row[]).reduce((n, s) => n + Number(s.quantity || 0), 0)

export async function placeOrder(input: OrderInput): Promise<
  { ok: true; id: string; number: string; total: number } | { ok: false; error: string }
> {
  const wave = input.payment === "wave"
  const name = String(input.name ?? "").trim().slice(0, 120)
  const phone = String(input.phone ?? "").trim().slice(0, 40)
  const place = String(input.place ?? "").trim().slice(0, 300)
  const note = String(input.note ?? "").trim().slice(0, 1000)
  if (name.length < 2) return { ok: false, error: "Indiquez votre nom." }
  if (phone.replace(/\D/g, "").length < 8) return { ok: false, error: "Indiquez un numéro de téléphone valide." }
  if (place.length < 3) return { ok: false, error: "Indiquez votre lieu de livraison (commune, quartier, repère)." }

  const lines = (Array.isArray(input.lines) ? input.lines : [])
    .map((l) => ({ id: String(l.id ?? ""), quantity: Math.floor(Number(l.quantity)) }))
    .filter((l) => l.quantity >= 1 && l.quantity <= 99)
    .slice(0, 60)
  if (!lines.length) return { ok: false, error: "Votre panier est vide." }

  const h = await headers()
  const who = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "local"
  const times = (recent.get(who) ?? []).filter((t) => t > Date.now() - 10 * 60_000)
  if (times.length >= 5) return { ok: false, error: "Trop de commandes en peu de temps. Réessayez dans quelques minutes." }

  const productIds = lines.filter((l) => !l.id.startsWith("pack:") && uuid.test(l.id)).map((l) => l.id)
  const packIds = lines.filter((l) => l.id.startsWith("pack:")).map((l) => l.id.slice(5)).filter((id) => uuid.test(id))

  const [products, packs] = await Promise.all([
    productIds.length
      ? db().from("hari-products").select("id, code, name, price, active, on_site, stock:hari-stock(quantity)").in("id", productIds)
      : Promise.resolve({ data: [], error: null }),
    packIds.length
      ? db().from("hari-packs").select("id, name, price, active, items:hari-pack-items(quantity, product:hari-products(name, active, stock:hari-stock(quantity)))" as string).in("id", packIds)
      : Promise.resolve({ data: [], error: null }),
  ])
  if (products.error || packs.error) {
    console.error("Commande:", products.error?.message ?? packs.error?.message)
    return { ok: false, error: "La commande n'a pas pu être enregistrée. Réessayez dans un instant." }
  }
  const byProduct = new Map(((products.data ?? []) as Row[]).map((p) => [p.id, p]))
  const [flash, packFlash] = await Promise.all([flashPrices(), packFlashPrices()])
  const byPack = new Map(((packs.data ?? []) as unknown as Row[]).map((p) => [p.id, p]))

  const items: Item[] = []
  const unavailable: string[] = []
  for (const l of lines) {
    if (l.id.startsWith("pack:")) {
      const p = byPack.get(l.id.slice(5))
      const parts = ((p?.items ?? []) as Row[]).filter((i) => i.product)
      if (!p || !p.active || !parts.length || parts.some((i) => !i.product.active || stockOf(i.product) < Number(i.quantity) * l.quantity)) {
        unavailable.push(p?.name ? `Pack ${p.name}` : "un pack")
        continue
      }
      // a promotion running on the pack: its promo price (never above the pack price)
      const usual = Number(p.price) || 0
      const unit = Math.min(usual, packFlash.get(p.id)?.price ?? usual)
      items.push({
        kind: "pack", id: p.id, name: `Pack ${p.name}`, quantity: l.quantity, unitPrice: unit, total: unit * l.quantity,
        ...(unit < usual ? { promo: true } : {}),
        detail: parts.map((i) => `${Number(i.quantity) > 1 ? `${i.quantity} × ` : ""}${i.product.name}`).join(", "),
      })
    } else {
      const p = byProduct.get(l.id)
      if (!p || !p.active || !p.on_site || !hasPrice(Number(p.price)) || stockOf(p) < l.quantity) {
        unavailable.push(p?.name ?? "un produit")
        continue
      }
      const usual = Number(p.price) || 0
      const unit = Math.min(usual, flash.get(p.id)?.price ?? usual)
      items.push({ kind: "product", id: p.id, code: p.code, name: p.name, quantity: l.quantity, unitPrice: unit, total: unit * l.quantity,
        ...(unit < usual ? { promo: true } : {}) })
    }
  }
  if (unavailable.length) {
    return { ok: false, error: `Plus disponible en quantité suffisante : ${unavailable.join(", ")}. Retirez-le ou réduisez la quantité.` }
  }

  // the promotion prices are for orders paid online: paying at the door is not offered with them
  if (!wave && items.some((i) => i.promo)) {
    return { ok: false, error: "Votre panier contient des articles en promotion : ils se paient en ligne avec Wave. Choisissez « Payer maintenant avec Wave »." }
  }

  const total = items.reduce((n, i) => n + i.total, 0)
  const { data, error } = await db()
    .from("hari-web-orders")
    // payment columns only for Wave: orders paid at the door still work before add-web-payments.sql.
    // A Wave order is not an order for the shop yet (submitted_at NULL, hidden from the web app): it becomes
    // one when the client clicks "Payer … avec Wave" or "Payer à la livraison" (wave-actions.ts).
    .insert({ customer_name: name, customer_phone: phone, address: place, note, items, total,
              ...(wave ? { payment_method: "wave", payment_status: "pending", submitted_at: null } : {}) })
    .select("id, number")
    .single()
  if (error || !data) {
    console.error("Commande:", error?.message)
    return { ok: false, error: /hari-web-orders|schema cache/.test(error?.message ?? "")
      ? "Les commandes en ligne ne sont pas encore ouvertes."
      : "La commande n'a pas pu être enregistrée. Réessayez dans un instant." }
  }

  recent.set(who, [...times, Date.now()])
  // the shop sees it in the web app's notifications. A Wave order only once it becomes an order
  // (wave-actions.ts › submitOrder): leaving without paying must not bother the shop.
  if (!wave) {
    await db().from("hari-notifications").insert({
      title: "Nouvelle commande en ligne",
      message: `${data.number} · ${name} · ${items.reduce((n, i) => n + i.quantity, 0)} article(s) · ${formatPrice(total)}`,
      type: "info",
      performed_by_name: "Site e-commerce",
    }).then(({ error: e }) => e && console.error("Notification de commande:", e.message))
  }

  return { ok: true, id: data.id, number: data.number, total }
}

/** The cart lines ("<product id>" or "pack:<id>") sold at a promotion price right now: the checkout then
 *  offers only the online payment (placeOrder refuses paying at the door for them anyway) */
export async function promoLines(ids: string[]): Promise<string[]> {
  const list = (Array.isArray(ids) ? ids : []).map(String).slice(0, 60)
  if (!list.length) return []
  const [flash, packFlash] = await Promise.all([flashPrices(), packFlashPrices()])
  return list.filter((id) => id.startsWith("pack:") ? packFlash.has(id.slice(5)) : flash.has(id))
}
