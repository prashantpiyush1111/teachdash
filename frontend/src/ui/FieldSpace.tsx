import type { ReactNode } from 'react'
import styles from './FieldSpace.module.css'

// Keeps one height for a field (label and control) and for what stands in its place.
export function FieldSpace({ children }: { children: ReactNode }) {
  return <div className={styles.space}>{children}</div>
}
