import type { ReactNode } from 'react'
import buttonStyles from './Button.module.css'
import styles from './ButtonRow.module.css'

// A group of buttons with a gap between them; wraps on narrow screens.
export function ButtonRow({
  children,
  flush,
  startEdge,
}: {
  children: ReactNode
  flush?: boolean
  // Quiet buttons that start on the content edge (Button's .startEdge).
  startEdge?: boolean
}) {
  const classes = [
    styles.row,
    flush ? undefined : styles.spaced,
    startEdge ? buttonStyles.startEdge : undefined,
  ]
  return <div className={classes.filter(Boolean).join(' ')}>{children}</div>
}
