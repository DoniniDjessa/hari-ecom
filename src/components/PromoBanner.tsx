import Link from "next/link"
import styles from "./PromoBanner.module.css"

// The promotion banner at the very top of every page, while a promotion with a banner text runs (web app ›
// Paramètres › Ventes flash › Bannière défilante): its messages scroll endlessly from right to left (paused on
// hover, still with reduced motion). It disappears on its own at the end of the promotion (5 min cache).
// inline: the band repeated between the sections of the home page (after every three), in the page's flow.
export function PromoBanner({ messages, endsAt, inline = false }: { messages: string[]; endsAt: string; inline?: boolean }) {
  const until = new Date(endsAt).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "Africa/Abidjan" })
  const all = [...messages, `Jusqu'au ${until}`]
  // speed: the same pace whatever the length of the texts
  const duration = Math.max(18, Math.round(all.join("").length * 0.32))
  const run = (hidden: boolean) => (
    <ul className={styles.run} aria-hidden={hidden || undefined}>
      {all.map((m, i) => <li key={i}><span className={styles.star} aria-hidden="true">✦</span>{m}</li>)}
    </ul>
  )
  return (
    <>
      {/* the hero keeps fitting the screen under the top banner */}
      {!inline && <style>{":root{--promo-bar:38px}"}</style>}
      <Link href="/boutique" className={`${styles.bar} ${inline ? styles.inline : ""}`} aria-label={`Promotion : ${all.join(", ")}`}>
        <span className={styles.track} style={{ ["--duration" as string]: `${duration}s` }}>
          {run(false)}
          {run(true)}
        </span>
      </Link>
    </>
  )
}
