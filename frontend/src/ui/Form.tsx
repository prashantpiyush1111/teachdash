import type { FormEventHandler, ReactNode } from 'react'
import styles from './Form.module.css'

export function Form({
  onSubmit,
  children,
}: {
  onSubmit: FormEventHandler<HTMLFormElement>
  children: ReactNode
}) {
  return (
    // The forms check their fields themselves: no untranslated browser bubble.
    <form className={styles.form} onSubmit={onSubmit} noValidate>
      {children}
    </form>
  )
}
