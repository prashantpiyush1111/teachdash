import type { ReactNode } from 'react'
import styles from './Field.module.css'
import { AlertIcon } from './icons'

// The message under a field: the alert icon on the first line, the text beside it.
// The text sits directly in the paragraph, so the description is the message alone.
export function FieldError({
  id,
  figures,
  children,
}: {
  id: string
  // The message is a counter: its digits are tabular, like the muted counter it replaces.
  figures?: boolean
  children: ReactNode
}) {
  return (
    <p
      id={id}
      className={figures ? `${styles.error} ${styles.limits}` : styles.error}
    >
      <AlertIcon size="small" />
      {children}
    </p>
  )
}
