import { useId, type OlHTMLAttributes, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../../ui/Button'
import { FieldErrors } from '../../ui/FieldErrors'
import { AlertIcon } from '../../ui/icons'
import { LiveStatus } from '../../ui/LiveStatus'
import { RemoveRowDialog, type RemoveRowCopy } from './RemoveRowDialog'
import { focusKey, moveTarget, type MovePart, type Removing } from './rows'
import styles from './RowList.module.css'
import type { RowFocus } from './useRowFocus'

// The words of one editor, translated by it. A function takes the row's 0-based position.
export type RowListCopy = {
  label: string
  hint: string
  add: string
  remove: string
  removeFor: (index: number) => string
  heading: (index: number) => string
  dialog: (index: number) => RemoveRowCopy
}

const classes = (...names: (string | false | undefined)[]) =>
  names.filter(Boolean).join(' ')

// The list of rows of an item editor: a group named by its legend and described by its hint,
// the rows told apart by a divider, each a group named by its heading with "Up", "Down" and
// "Remove", the Add row with its counters, the list-level messages, the hidden status and the
// "Remove ...?" dialog. The Editor owns the rows and every change of them; a row's content is
// `children`.
export function RowList<R extends { id: number }>({
  rows,
  min,
  max,
  focus,
  onMove,
  onAdd,
  onRemove,
  removing,
  setRemoving,
  copy,
  counters,
  messages,
  status,
  before,
  listProps,
  describedBy,
  endGap = 'group',
  headClassName,
  blockClassName,
  children,
}: {
  rows: readonly R[]
  min: number
  max: number
  focus: RowFocus
  // the rows in their new order, and the control that takes the focus
  onMove: (next: R[], focusName: string) => void
  onAdd: () => void
  // a confirmed removal
  onRemove: (id: number) => void
  // the Editor's state, so that its resync closes the dialog
  removing: Removing
  setRemoving: (removing: Removing) => void
  copy: RowListCopy
  counters: readonly { text: string; over?: boolean }[]
  messages: readonly string[]
  // no status region without it
  status?: string
  // between the hint and the list
  before?: ReactNode
  listProps?: OlHTMLAttributes<HTMLOListElement>
  // what describes a row's group
  describedBy?: (row: R) => string | undefined
  // between the Add row and the list-level lines
  endGap?: 'group' | 'adjacent'
  headClassName?: string
  blockClassName?: string
  children: (row: R, index: number, headingId: string) => ReactNode
}) {
  const { t } = useTranslation()
  const { register, listRef, fallbackFocus } = focus
  const base = useId()
  const hintId = `${base}-hint`
  const listId = `${base}-list`

  function move(index: number, by: -1 | 1, part: MovePart) {
    const at = index + by
    const next = [...rows]
    ;[next[index], next[at]] = [next[at], next[index]]
    onMove(next, focusKey(moveTarget(at, next.length, part), rows[index].id))
  }

  const removingAt =
    removing === null ? -1 : rows.findIndex((row) => row.id === removing.id)

  return (
    <fieldset className={styles.group} aria-describedby={hintId}>
      <legend className={styles.legend}>{copy.label}</legend>
      <div className={styles.body}>
        <p id={hintId} className={styles.hint}>
          {copy.hint}
        </p>
        {before}
        <ol {...listProps} ref={listRef} className={styles.rows}>
          {rows.map((row, index) => {
            const heading = copy.heading(index)
            const headingId = `${base}-h-${row.id}`
            return (
              <li key={row.id} className={styles.row}>
                <div
                  role="group"
                  aria-labelledby={headingId}
                  aria-describedby={describedBy?.(row)}
                  className={classes(styles.block, blockClassName)}
                >
                  <div className={classes(styles.head, headClassName)}>
                    <h3 id={headingId} className={styles.heading}>
                      {heading}
                    </h3>
                    <div className={styles.actions}>
                      <Button
                        variant="muted"
                        ref={register(focusKey('up', row.id))}
                        ariaLabel={t('items.move.upFor', { title: heading })}
                        disabled={index === 0}
                        onClick={() => move(index, -1, 'up')}
                      >
                        {t('items.move.up')}
                      </Button>
                      <Button
                        variant="muted"
                        ref={register(focusKey('down', row.id))}
                        ariaLabel={t('items.move.downFor', { title: heading })}
                        disabled={index === rows.length - 1}
                        onClick={() => move(index, 1, 'down')}
                      >
                        {t('items.move.down')}
                      </Button>
                      <Button
                        variant="muted"
                        ref={register(focusKey('remove', row.id))}
                        ariaLabel={copy.removeFor(index)}
                        disabled={rows.length <= min}
                        onClick={(event) =>
                          setRemoving({
                            id: row.id,
                            opener: event.currentTarget,
                          })
                        }
                      >
                        {copy.remove}
                      </Button>
                    </div>
                  </div>
                  {children(row, index, headingId)}
                </div>
              </li>
            )
          })}
        </ol>
        <div
          className={classes(
            styles.listEnd,
            endGap === 'adjacent' && styles.adjacent,
          )}
        >
          <div className={styles.addRow}>
            <Button
              variant="quiet"
              icon="plus"
              disabled={rows.length >= max}
              onClick={onAdd}
            >
              {copy.add}
            </Button>
            {counters.map((counter, at) => (
              <span
                key={at}
                className={classes(styles.counter, counter.over && styles.over)}
              >
                {counter.over ? <AlertIcon size="small" /> : null}
                {counter.text}
              </span>
            ))}
          </div>
          <FieldErrors id={listId} messages={messages} />
          {status === undefined ? null : <LiveStatus message={status} />}
        </div>
      </div>
      {removing !== null && removingAt >= 0 ? (
        <RemoveRowDialog
          {...copy.dialog(removingAt)}
          opener={removing.opener}
          fallbackFocus={fallbackFocus}
          onCancel={() => setRemoving(null)}
          onConfirm={() => onRemove(removing.id)}
        />
      ) : null}
    </fieldset>
  )
}
