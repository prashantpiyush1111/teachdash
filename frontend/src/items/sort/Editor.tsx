import {
  useEffect,
  useLayoutEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import { jsonEqual } from '../../pages/useItemDraft'
import { Button } from '../../ui/Button'
import { AlertIcon } from '../../ui/icons'
import { TextArea } from '../../ui/TextArea'
import { TextInput } from '../../ui/TextInput'
import type { EditorProps } from '../registry'
import {
  MAX_COLUMNS,
  MAX_TOTAL_WORDS,
  MAX_WORDS_PER_COLUMN,
  MIN_COLUMNS,
} from './limits'
import { RemoveColumnDialog } from './RemoveColumnDialog'
import { joinWords, splitWords } from './split'
import styles from './Editor.module.css'

export type SortPayload = {
  columns?: unknown
}

// A column of the editor: a local id (never sent), the title and the words text as the teacher
// typed them, and the words the editor emits for it (the stored ones until the first edit of its
// text, then the cut of the text, design.md decision 2).
export type Column = {
  id: number
  title: string
  text: string
  words: string[]
}

let lastId = 0
const newId = () => (lastId += 1)

type Plain = { title: string; words: string[] }

const objectOf = (value: unknown): Record<string, unknown> =>
  typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)
    : {}

// The payload as the Editor reads it: a non-array `columns` gives none, a non-string title
// reads as `""`, a non-array `words` or a non-string word gives no word. A null column is a
// column with no title and no word, so it keeps its place.
function plainFrom(payload: SortPayload | null | undefined): Plain[] {
  const columns = objectOf(payload).columns
  return Array.isArray(columns)
    ? columns.map((column) => {
        const { title, words } = objectOf(column)
        return {
          title: typeof title === 'string' ? title : '',
          words: Array.isArray(words)
            ? words.filter((word): word is string => typeof word === 'string')
            : [],
        }
      })
    : []
}

// What the Editor emits: `{columns: [{title, words}]}` in column order, the title as typed.
const emit = (columns: readonly Plain[]): { columns: Plain[] } => ({
  columns: columns.map(({ title, words }) => ({ title, words })),
})

// The columns of some plain ones; a position that `before` already has keeps its id, so a
// payload that only changes a text leaves the inputs mounted and the focus where it is.
const withIds = (
  plain: readonly Plain[],
  before: readonly Column[] = [],
): Column[] =>
  plain.map(({ title, words }, at) => ({
    id: before[at]?.id ?? newId(),
    title,
    text: joinWords(words),
    words,
  }))

// The control that takes the focus after the next render, by part and id.
const key = (part: string, id: number) => `${part}:${id}`

// The sort Editor (web-item-sort R2): 2 to 10 columns, each with a title input, a text area of
// words one per line cut by `splitWords`, a count, "Up", "Down" and "Remove column" behind a
// dialog, and "Add column" with the two counters. It holds the columns itself, each with a local
// id and the typed text, and emits `{columns}` on each change, never on mount; the columns are
// re-derived from the payload only when the payload no longer matches them (Discard, "Load saved
// version"). The check, the mapper and the live lines are plugged in at `change` and at the
// marked controls (group 3 of the change).
export function SortEditor({
  payload,
  onChange,
  lang,
}: EditorProps<SortPayload>) {
  const { t, i18n } = useTranslation()
  const base = useId()
  const hintId = `${base}-hint`
  const [columns, setColumns] = useState(() => withIds(plainFrom(payload)))
  const [removing, setRemoving] = useState<{
    id: number
    opener: HTMLElement | null
  } | null>(null)
  // Resync during the render, as React advises for state derived from a prop: the columns are
  // compared with the payload as they would read it, so a stored payload whose words the cut
  // produces differently does not loop and does not rewrite the columns.
  const derived = plainFrom(payload)
  if (!jsonEqual(emit(derived), emit(columns))) {
    setColumns(withIds(derived, columns))
    // ids are reused by position, so a dialog opened over the old columns must not outlive them
    if (removing !== null) setRemoving(null)
  }

  const controls = useRef(new Map<string, HTMLElement>())
  const focusNext = useRef<string | null>(null)
  useEffect(() => {
    const target = focusNext.current
    if (target === null) return
    focusNext.current = null
    controls.current.get(target)?.focus()
  })
  // Add focuses its new column in the commit that renders it: a passive effect can run after a
  // later flush has moved the page on (the Remove and Move focus stays passive, a closing
  // dialog hands focus back first).
  const focusAdded = useRef<string | null>(null)
  useLayoutEffect(() => {
    const target = focusAdded.current
    if (target === null) return
    focusAdded.current = null
    const added = controls.current.get(target)
    added?.focus()
    // `focus()` scrolls nothing for a field that is partly in the window, so the new input may
    // stand half under the sticky footer: bring it clear (the pane's scroll padding and the
    // field's scroll margin), as the pane does on a phone.
    added?.scrollIntoView?.({ block: 'nearest' })
  })
  // Where the focus goes when the dialog closes over an opener that is gone or disabled (a
  // resync shrank the list): the first column's title input.
  const listRef = useRef<HTMLOListElement>(null)
  const fallbackFocus = useMemo(
    () => ({
      get current() {
        return listRef.current?.querySelector('input') ?? null
      },
    }),
    [],
  )
  const register = (name: string) => (element: HTMLElement | null) => {
    if (element === null) controls.current.delete(name)
    else controls.current.set(name, element)
  }

  const format = new Intl.NumberFormat(i18n.language)

  // Every change goes through here.
  function change(next: Column[], focus: string | null = null) {
    focusNext.current = focus
    setColumns(next)
    onChange(emit(next))
  }

  function editColumn(id: number, edit: (column: Column) => Column) {
    change(columns.map((column) => (column.id === id ? edit(column) : column)))
  }

  function addColumn() {
    const column: Column = { id: newId(), title: '', text: '', words: [] }
    focusAdded.current = key('title', column.id)
    change([...columns, column])
  }

  function confirmRemove(id: number) {
    const at = columns.findIndex((column) => column.id === id)
    setRemoving(null)
    if (at < 0) return
    const next = columns.filter((column) => column.id !== id)
    // the column that took its place, else (the last one went) the one before it
    const target = next[at] ?? next[at - 1]
    change(next, target === undefined ? null : key('title', target.id))
  }

  // Up and Down: the same button of the moved column; a column that reaches the first position
  // gets the focus on its "Down" and one that reaches the last on its "Up", since the button
  // just pressed is now disabled (web-content-items R3-S8 and R3-S9).
  function move(index: number, by: -1 | 1, part: 'up' | 'down') {
    const at = index + by
    const next = [...columns]
    ;[next[index], next[at]] = [next[at], next[index]]
    const target = at === 0 ? 'down' : at === next.length - 1 ? 'up' : part
    change(next, key(target, columns[index].id))
  }

  const total = columns.reduce((sum, column) => sum + column.words.length, 0)
  const removingAt =
    removing === null
      ? -1
      : columns.findIndex((column) => column.id === removing.id)
  const contentLang = lang || undefined

  return (
    <fieldset className={styles.group} aria-describedby={hintId}>
      <legend className={styles.legend}>{t('items.sort.label')}</legend>
      <div className={styles.body}>
        <p id={hintId} className={styles.hint}>
          {t('items.sort.hint')}
        </p>
        <ol ref={listRef} className={styles.columns}>
          {columns.map((column, index) => {
            const number = format.format(index + 1)
            const heading = t('items.sort.columnHeading', { number })
            const headingId = `${base}-h-${column.id}`
            const tooMany = column.words.length > MAX_WORDS_PER_COLUMN
            return (
              <li key={column.id} className={styles.column}>
                <div
                  role="group"
                  aria-labelledby={headingId}
                  className={styles.block}
                >
                  <div className={styles.head}>
                    <h3 id={headingId} className={styles.heading}>
                      {heading}
                    </h3>
                    <div className={styles.actions}>
                      <Button
                        variant="muted"
                        ref={register(key('up', column.id))}
                        ariaLabel={t('items.move.upFor', { title: heading })}
                        disabled={index === 0}
                        onClick={() => move(index, -1, 'up')}
                      >
                        {t('items.move.up')}
                      </Button>
                      <Button
                        variant="muted"
                        ref={register(key('down', column.id))}
                        ariaLabel={t('items.move.downFor', { title: heading })}
                        disabled={index === columns.length - 1}
                        onClick={() => move(index, 1, 'down')}
                      >
                        {t('items.move.down')}
                      </Button>
                      <Button
                        variant="muted"
                        ref={register(key('remove', column.id))}
                        ariaLabel={t('items.sort.removeColumnFor', { number })}
                        disabled={columns.length <= MIN_COLUMNS}
                        onClick={(event) =>
                          setRemoving({
                            id: column.id,
                            opener: event.currentTarget,
                          })
                        }
                      >
                        {t('items.sort.removeColumn')}
                      </Button>
                    </div>
                  </div>
                  <TextInput
                    flush
                    label={t('items.sort.titleLabel')}
                    value={column.title}
                    lang={contentLang}
                    inputRef={register(key('title', column.id))}
                    onChange={(value) =>
                      editColumn(column.id, (each) => ({
                        ...each,
                        title: value,
                      }))
                    }
                  />
                  <div className={styles.words}>
                    <TextArea
                      flush
                      rows={4}
                      label={t('items.sort.wordsLabel')}
                      value={column.text}
                      lang={contentLang}
                      textareaRef={register(key('text', column.id))}
                      onChange={(value) =>
                        editColumn(column.id, (each) => ({
                          ...each,
                          text: value,
                          words: splitWords(value),
                        }))
                      }
                    />
                    <p
                      className={`${styles.count} ${tooMany ? styles.over : ''}`}
                    >
                      {tooMany ? <AlertIcon size="small" /> : null}
                      {t('items.sort.wordCount', {
                        count: column.words.length,
                        max: MAX_WORDS_PER_COLUMN,
                      })}
                    </p>
                  </div>
                </div>
              </li>
            )
          })}
        </ol>
        <div className={styles.addRow}>
          <Button
            variant="quiet"
            icon="plus"
            disabled={columns.length >= MAX_COLUMNS}
            onClick={addColumn}
          >
            {t('items.sort.addColumn')}
          </Button>
          <span className={styles.counter}>
            {t('items.sort.columnCounter', {
              count: columns.length,
              max: MAX_COLUMNS,
            })}
          </span>
          <span
            className={`${styles.counter} ${total > MAX_TOTAL_WORDS ? styles.over : ''}`}
          >
            {total > MAX_TOTAL_WORDS ? <AlertIcon size="small" /> : null}
            {t('items.sort.totalCounter', {
              count: total,
              max: MAX_TOTAL_WORDS,
            })}
          </span>
        </div>
      </div>
      {removing !== null && removingAt >= 0 ? (
        <RemoveColumnDialog
          number={format.format(removingAt + 1)}
          opener={removing.opener}
          fallbackFocus={fallbackFocus}
          onCancel={() => setRemoving(null)}
          onConfirm={() => confirmRemove(removing.id)}
        />
      ) : null}
    </fieldset>
  )
}
