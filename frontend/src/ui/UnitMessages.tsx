import { FieldError } from './FieldError'
import styles from './UnitMessages.module.css'

// The messages of the units of a View: the block under a whole view, or with `inset` under
// one control of it. No element when there is no message.
export function UnitMessages({
  messages,
  inset = false,
}: {
  messages: readonly { id: string; text: string }[]
  inset?: boolean
}) {
  if (messages.length === 0) return null
  return (
    <div className={inset ? styles.inset : styles.block}>
      {messages.map((message) => (
        <FieldError key={message.id} id={message.id}>
          {message.text}
        </FieldError>
      ))}
    </div>
  )
}
