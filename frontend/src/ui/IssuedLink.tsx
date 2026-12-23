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

// A result carries the link it belongs to, so it is never shown on another link's box.
export type CopyStatus = 'idle' | { link: string; result: 'copied' | 'manual' }
export type IssuedLinkFocus = { link: string; index: number }

// Focuses the field with a caret before the first character, so the link is read from its
// start (a focused field would otherwise show its end).
function focusAtStart(field: HTMLInputElement) {
  field.setSelectionRange(0, 0)
  field.focus()
  field.scrollLeft = 0
}

// Selects the whole link for copying by hand, with its start in view. `select()` alone
// selects nothing in a read-only field on iOS Safari.
function selectFromStart(field: HTMLInputElement) {
  field.focus()
  field.select()
  field.setSelectionRange(0, field.value.length)
  field.scrollLeft = 0
}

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
  copy: givenCopy,
  onCopyChange,
  focusMemoryRef,
  bare,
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
  copy?: CopyStatus
  onCopyChange?: (copy: CopyStatus) => void
  focusMemoryRef?: RefObject<IssuedLinkFocus | null>
  // Only the box's content, for an owner that has its own box. `focusMemoryRef` does not work
  // with it: there is no box element to read.
  bare?: boolean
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
  const result = copy !== 'idle' && copy.link === link ? copy.result : undefined
  const setCopy = (next: CopyStatus) => {
    setOwnCopy(next)
    onCopyChange?.(next)
  }

  useEffect(() => {
    if (focusOnMount && input.current) focusAtStart(input.current)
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
      const control = controls()[previous.index]
      if (control instanceof HTMLInputElement) {
        // The copy-by-hand message says the link is selected, so it stays selected.
        if (result === 'manual') selectFromStart(control)
        else focusAtStart(control)
      } else control?.focus()
    }

    return () => {
      // Layout cleanup runs while the old controls are still attached.
      const focused = controls().findIndex(
        (control) => control === document.activeElement,
      )
      focusMemoryRef.current = focused === -1 ? null : { link, index: focused }
    }
  }, [focusMemoryRef, link, result])

  // A layout effect: a write that settles after the new link is on screen is already dropped.
  useLayoutEffect(
    () => () => {
      presses.current++
      repeatWaiting.current = false
    },
    [link, disabled],
  )

  async function onCopy() {
    const press = ++presses.current
    const repeat = result !== undefined || repeatWaiting.current
    repeatWaiting.current = repeat
    // The same text again is announced only after the region was empty for a moment.
    if (repeat) setCopy('idle')
    let outcome: 'copied' | 'manual' = 'copied'
    try {
      // Called before any wait, while the click's user activation lasts.
      await navigator.clipboard.writeText(link)
    } catch {
      outcome = 'manual'
      if (press === presses.current && input.current) {
        selectFromStart(input.current)
      }
    }
    if (repeat) await new Promise((resolve) => setTimeout(resolve, 100))
    if (press !== presses.current) return
    repeatWaiting.current = false
    setCopy({ link, result: outcome })
  }

  const content = (
    <>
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
      <StatusMessage tone={result === 'manual' ? 'neutral' : 'success'}>
        {result === undefined
          ? null
          : t(
              result === 'copied'
                ? 'issuedLink.copied'
                : 'issuedLink.copyByHand',
            )}
      </StatusMessage>
    </>
  )
  return bare ? (
    content
  ) : (
    <section ref={box} className={styles.box}>
      {content}
    </section>
  )
}
