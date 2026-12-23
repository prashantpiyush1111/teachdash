import type { ReactNode } from 'react'
import styles from './Panel.module.css'

// The box of an inline panel: the same look as the issued-link box. The join-link panel keeps
// this one box in all its states, so a status region in it stays the same element; with a
// link, the box holds `IssuedLink` with `bare`. `reserve` is the text of the state that
// follows; it keeps the panel's height so nothing below it jumps.
export function Panel({
  children,
  reserve,
}: {
  children: ReactNode
  reserve?: string
}) {
  return (
    <section
      className={reserve ? `${styles.box} ${styles.reserve}` : styles.box}
      data-reserve={reserve}
    >
      {children}
    </section>
  )
}
