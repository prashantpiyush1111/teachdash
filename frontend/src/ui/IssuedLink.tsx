import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from './Button'
import { ButtonRow } from './ButtonRow'
import styles from './IssuedLink.module.css'
import { StatusMessage } from './StatusMessage'

export type CopyStatus = 'idle' | 'copied' | 'manual'
export type IssuedLinkFocus = { link: string; index: number }

// `onClose` is optional: without it there is no Close button. `label` and `note` come from the
// owner; without them the link is a one-time link for `name` (the password links). `actions`
// are extra buttons after Copy.
// Shows a link once, as plain text in a read-only field (never as an <a>).
// When the owner moves the box (a new element), it can keep the copy status in its own state
// (`copy`, `onCopyChange`) and a `focusMemoryRef` ref. Focus transfers only if it was
// inside the old box immediately before removal and hasn't moved to another control.
export function IssuedLink({
  name = '',
  link,
  label,
  note,
  onClose,
  actions,
  disabled,
  focusOnMount,
  children,
  copy: givenCopy,
  onCopyChange,
  focusMemoryRef,
}: {
  name?: string
  link: string
  label?: string
  note?: string
  onClose?: () => void
  actions?: ReactNode
  // Copy is disabled while the owner has a request running.
  disabled?: boolean
  // The field takes focus when the box appears (after the owner created the link).
  focusOnMount?: boolean
  // Owner statuses and alerts, after the copy status.
  children?: ReactNode
  copy?: CopyStatus
  onCopyChange?: (copy: CopyStatus) => void
  focusMemoryRef?: RefObject<IssuedLinkFocus | null>
}) {
  const { t } = useTranslation()
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const box = useRef<HTMLElement>(null)
  // A newer press or a cancel drops an older press's result.
  const presses = useRef(0)
  const repeatWaiting = useRef(false)
  const [ownCopy, setOwnCopy] = useState<CopyStatus>('idle')
  const copy = givenCopy ?? ownCopy
  const setCopy = (next: CopyStatus) => {
    setOwnCopy(next)
    onCopyChange?.(next)
  }

  useEffect(() => {
    if (focusOnMount) input.current?.focus()
  }, [focusOnMount])

  useLayoutEffect(() => {
    const element = box.current
    if (!element || !focusMemoryRef) return

    const document = element.ownerDocument
    const controls = () => [
      ...element.querySelectorAll<HTMLElement>('input, button'),
    ]
    const previous = focusMemoryRef.current
    focusMemoryRef.current = null
    if (previous?.link === link && document.activeElement === document.body) {
      controls()[previous.index]?.focus()
    }

    return () => {
      // Layout cleanup runs while the old controls are still attached.
      const focused = controls().findIndex(
        (control) => control === document.activeElement,
      )
      focusMemoryRef.current = focused === -1 ? null : { link, index: focused }
    }
  }, [focusMemoryRef, link])

  useEffect(
    () => () => {
      presses.current++
      repeatWaiting.current = false
    },
    [link, disabled],
  )

  async function onCopy() {
    const press = ++presses.current
    const repeat = copy !== 'idle' || repeatWaiting.current
    repeatWaiting.current = repeat
    // The same text again is announced only after the region was empty for a moment.
    if (repeat) setCopy('idle')
    let result: CopyStatus = 'copied'
    try {
      // Called before any wait, while the click's user activation lasts.
      await navigator.clipboard.writeText(link)
    } catch {
      result = 'manual'
      if (press === presses.current) {
        input.current?.focus()
        input.current?.select()
      }
    }
    if (repeat) await new Promise((resolve) => setTimeout(resolve, 100))
    if (press !== presses.current) return
    repeatWaiting.current = false
    setCopy(result)
  }

  return (
    <section ref={box} className={styles.box}>
      <label htmlFor={id} className={styles.label}>
        {label ?? t('issuedLink.label', { name })}
      </label>
      <input
        id={id}
        ref={input}
        className={styles.input}
        type="text"
        readOnly
        value={link}
      />
      <p className={styles.note}>{note ?? t('issuedLink.note')}</p>
      <ButtonRow>
        <Button disabled={disabled} onClick={() => void onCopy()}>
          {t('issuedLink.copy')}
        </Button>
        {actions}
        {onClose ? (
          <Button variant="secondary" onClick={onClose}>
            {t('issuedLink.close')}
          </Button>
        ) : null}
      </ButtonRow>
      <StatusMessage tone={copy === 'manual' ? 'neutral' : 'success'}>
        {copy === 'idle'
          ? null
          : t(
              copy === 'copied' ? 'issuedLink.copied' : 'issuedLink.copyByHand',
            )}
      </StatusMessage>
      {children}
    </section>
  )
}
