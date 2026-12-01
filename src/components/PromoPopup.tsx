"use client"

import Image from "next/image"
import { useEffect, useRef, useState } from "react"
import styles from "./PromoPopup.module.css"

// Campaign visual shown once to each visitor, on their first load of the site, right after the intro
// loader lifts. Closes by itself after 4 s, or with "Fermer" / a click outside / Échap.
// New campaign: change the image and KEY so everyone sees it again.
const KEY = "hari-popup-black-friday-2026"
const VISIBLE = 4_000

export function PromoPopup() {
  const [show, setShow] = useState(false)
  const hide = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => {
    try {
      if (localStorage.getItem(KEY)) return
    } catch {}
    const html = document.documentElement
    // flagged at once, so the "install the app" card waits until this one is gone
    html.classList.add("hari-popup")
    let wait: ReturnType<typeof setTimeout> | undefined
    const open = () => {
      if (html.classList.contains("hari-intro")) { wait = setTimeout(open, 300); return }
      try { localStorage.setItem(KEY, "1") } catch {}
      setShow(true)
      hide.current = setTimeout(() => setShow(false), VISIBLE)
    }
    open()
    return () => { clearTimeout(wait); clearTimeout(hide.current); html.classList.remove("hari-popup") }
  }, [])

  useEffect(() => {
    if (!show) return
    document.documentElement.classList.add("hari-popup")
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setShow(false) }
    window.addEventListener("keydown", onKey)
    return () => {
      window.removeEventListener("keydown", onKey)
      document.documentElement.classList.remove("hari-popup")
    }
  }, [show])

  if (!show) return null

  return (
    <div className={styles.overlay} onClick={() => setShow(false)}>
      <div className={styles.box} role="dialog" aria-modal="true" aria-label="Black Friday chez Hari Store Cosmetics" onClick={(e) => e.stopPropagation()}>
        <Image src="/black-friday.webp" alt="Black Friday chez Hari Store Cosmetics" width={650} height={663} priority className={styles.image} sizes="(max-width: 520px) 92vw, 460px" />
        <button type="button" className={styles.close} onClick={() => setShow(false)} autoFocus>
          Fermer
        </button>
        <span className={styles.timer} aria-hidden="true" />
      </div>
    </div>
  )
}
