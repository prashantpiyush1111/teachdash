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
import { FieldErrors } from '../../ui/FieldErrors'
import { AlertIcon } from '../../ui/icons'
import { TextArea } from '../../ui/TextArea'
import { TextInput } from '../../ui/TextInput'
import type { EditorProps, PayloadErrors } from '../registry'
import {
  MAX_COLUMNS,
  MAX_TOTAL_WORDS,
  MAX_WORDS_PER_COLUMN,
  MIN_COLUMNS,
} from './limits'
import {
  sortErrors,
  sortMessages,
  titleCodes,
  titleMessage,
  WORDS_ORDER,
  wordsCauses,
  wordsMessage,
  type Message,
  type Snapshot,
  type TitleCode,
  type WordsCause,
} from './messages'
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

// What the check and the mapper read: the columns by id with the values they emit.
const snapshotOf = (columns: readonly Column[]): Snapshot => ({
  columns: columns.map(({ id, title, words }) => ({ id, title, words })),
})

// The columns (by id) that show lines about their title or their words, with the cause they show
// (D8): a cause is dropped, for good, the moment it no longer holds, and nothing is ever added by
// typing.
type Flags = {
  title: ReadonlyMap<number, TitleCode>
  words: ReadonlyMap<number, ReadonlySet<WordsCause>>
}
const NO_FLAGS: Flags = { title: new Map(), words: new Map() }

// The flags with every cause that no longer holds for the columns dropped, and every column that
// is gone.
function prune(flags: Flags, columns: readonly Column[]): Flags {
  if (flags.title.size === 0 && flags.words.size === 0) return flags
  const titles = titleCodes(columns)
  const causes = wordsCauses(columns)
  const title = new Map<number, TitleCode>()
  for (const [id, code] of flags.title) {
    const at = columns.findIndex((column) => column.id === id)
    if (at >= 0 && titles[at] === code) title.set(id, code)
  }
  const words = new Map<number, ReadonlySet<WordsCause>>()
  for (const [id, set] of flags.words) {
    const at = columns.findIndex((column) => column.id === id)
    const kept = at < 0 ? [] : [...set].filter((cause) => causes[at].has(cause))
    if (kept.length > 0) words.set(id, new Set(kept))
  }
  return { title, words }
}

// What the errors of the last Save or 400 left that is not re-checked while typing: the title
// and words lines whose cause the snapshot did not hold or that have a generic code, and the
// lines under the Add row.
type Fixed = {
  title: ReadonlyMap<number, Message>
  words: ReadonlyMap<number, Message>
  list: readonly Message[]
}
const NO_FIXED: Fixed = { title: new Map(), words: new Map(), list: [] }

// The sort Editor (web-item-sort R2): 2 to 10 columns, each with a title input, a text area of
// words one per line cut by `splitWords`, a count, "Up", "Down" and "Remove column" behind a
// dialog, and "Add column" with the two counters. It holds the columns itself, each with a local
// id and the typed text, and emits `{columns}` on each change, never on mount; the columns are
// re-derived from the payload only when the payload no longer matches them (Discard, "Load saved
// version"). It registers the check of what Save would send, places the errors it is given by
// the mapper, and keeps the lines of a flagged column live (design.md decisions 5 and 6).
export function SortEditor({
  payload,
  onChange,
  errors,
  lang,
  registerCheck,
}: EditorProps<SortPayload>) {
  const { t, i18n } = useTranslation()
  const base = useId()
  const hintId = `${base}-hint`
  const [columns, setColumns] = useState(() => withIds(plainFrom(payload)))
  const [removing, setRemoving] = useState<{
    id: number
    opener: HTMLElement | null
  } | null>(null)
  const [flags, setFlags] = useState<Flags>(NO_FLAGS)
  const [fixed, setFixed] = useState<Fixed>(NO_FIXED)
  const [seenErrors, setSeenErrors] = useState<PayloadErrors | undefined>(
    undefined,
  )
  let currentFlags = flags
  // Resync during the render, as React advises for state derived from a prop: the columns are
  // compared with the payload as they would read it, so a stored payload whose words the cut
  // produces differently does not loop and does not rewrite the columns.
  let currentColumns = columns
  const derived = plainFrom(payload)
  if (!jsonEqual(emit(derived), emit(columns))) {
    currentColumns = withIds(derived, columns)
    setColumns(currentColumns)
    // the flags and the lines belonged to the old columns
    currentFlags = NO_FLAGS
    if (flags !== NO_FLAGS) setFlags(NO_FLAGS)
    if (fixed !== NO_FIXED) setFixed(NO_FIXED)
    // ids are reused by position, so a dialog opened over the old columns must not outlive them
    if (removing !== null) setRemoving(null)
  }

  const latest = useRef<Snapshot>({ columns: [] })
  const snapshot = useRef<Snapshot | undefined>(undefined)
  useEffect(() => {
    latest.current = snapshotOf(currentColumns)
  })
  useEffect(() => {
    registerCheck(() => {
      snapshot.current = latest.current
      return sortErrors(latest.current)
    })
    return () => registerCheck(null)
  }, [registerCheck])
  // New errors (a Save press sends `{}` first): the lines of the last ones go, and what they
  // place is built once, from the snapshot of the Save press, by column id (R2-S22). A column
  // that shows a line about its title or words is flagged, so the line follows the typing (D8).
  if (errors !== seenErrors) {
    setSeenErrors(errors)
    if (Object.keys(errors).length === 0) {
      if (fixed !== NO_FIXED) setFixed(NO_FIXED)
    } else {
      // eslint-disable-next-line react-hooks/refs -- the Save press's snapshot, read when the errors arrive
      const saved = snapshot.current ?? snapshotOf(currentColumns)
      const placed = sortMessages(errors, saved)
      setFixed({
        title: placed.titleFixed,
        words: placed.wordsFixed,
        list: placed.list,
      })
      const title = new Map(currentFlags.title)
      for (const [id, code] of placed.titleCauses) title.set(id, code)
      const words = new Map(currentFlags.words)
      for (const [id, set] of placed.words) {
        words.set(id, new Set([...(words.get(id) ?? []), ...set]))
      }
      currentFlags = prune({ title, words }, currentColumns)
      setFlags(currentFlags)
    }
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
  // A marked field that takes the focus (the Save check or a 400 puts it there) may be in the
  // window already, so the browser scrolls nothing, with its message under the sticky footer
  // (WebKit ignores the scroll padding then), or with its own head cut off by the window's edge.
  // Here the message is brought clear of the footer, then the column's head clear of the top, so
  // the message the pane scrolls to next is already in the window and stays put. The same two
  // guards as the pane's own focus scroll: none during a press that is under way, none for focus
  // that comes back with the window (the reorder Editor's code).
  const pressing = useRef(false)
  const lostWithWindow = useRef<EventTarget | null>(null)
  useEffect(() => {
    function recordField() {
      const active = document.activeElement
      lostWithWindow.current =
        active && listRef.current?.contains(active) ? active : null
    }
    function onHidden() {
      if (document.visibilityState === 'hidden') recordField()
    }
    function release() {
      pressing.current = false
    }
    // a press anywhere (on Save too) ends the window's return: a focus after it is a new one
    function press() {
      lostWithWindow.current = null
    }
    window.addEventListener('blur', recordField)
    document.addEventListener('visibilitychange', onHidden)
    document.addEventListener('pointerdown', press, true)
    document.addEventListener('pointerup', release, true)
    document.addEventListener('pointercancel', release, true)
    return () => {
      window.removeEventListener('blur', recordField)
      document.removeEventListener('visibilitychange', onHidden)
      document.removeEventListener('pointerdown', press, true)
      document.removeEventListener('pointerup', release, true)
      document.removeEventListener('pointercancel', release, true)
    }
  }, [])
  const revealMessage = (target: EventTarget) => {
    const returning = lostWithWindow.current === target
    lostWithWindow.current = null
    if (returning || pressing.current) return
    if (!(
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement
    ))
      return
    if (target.getAttribute('aria-invalid') !== 'true') return
    const ids = (target.getAttribute('aria-describedby') ?? '').split(' ')
    const message =
      target instanceof HTMLInputElement
        ? document.getElementById(ids.find((id) => id.endsWith('-error')) ?? '')
        : ids
            .map((id) => document.getElementById(id))
            .find((node) => node?.tagName === 'UL')?.firstElementChild
    message?.scrollIntoView?.({ block: 'nearest' })
    target
      .closest('[role="group"]')
      ?.firstElementChild?.scrollIntoView?.({ block: 'nearest' })
  }
  const register = (name: string) => (element: HTMLElement | null) => {
    if (element === null) controls.current.delete(name)
    else controls.current.set(name, element)
  }

  const format = new Intl.NumberFormat(i18n.language)

  // The text of a message; a generic one whose code the bundle does not know shows nothing, so
  // the footer banner says it. The column of a repeat is named by its number or "this column".
  const text = (message: Message | undefined) => {
    if (
      message === undefined ||
      (message.key.startsWith('fieldErrors.') && !i18n.exists(message.key))
    )
      return undefined
    const where =
      message.where === undefined
        ? {}
        : {
            where:
              message.where === 'here'
                ? t('items.sort.errors.words.whereHere')
                : t('items.sort.errors.words.where', {
                    number: format.format(message.where),
                  }),
          }
    return t(message.key, { ...message.values, ...where })
  }
  const listLines = fixed.list.flatMap((message) => text(message) ?? [])
  const liveTitles = titleCodes(columns)
  const liveCauses = wordsCauses(columns)

  // Every change goes through here: the flags lose the causes that no longer hold.
  function change(next: Column[], focus: string | null = null) {
    focusNext.current = focus
    setColumns(next)
    setFlags(prune(flags, next))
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
        <ol
          ref={listRef}
          className={styles.columns}
          onFocus={(event) => revealMessage(event.target)}
          onPointerDown={() => {
            pressing.current = true
          }}
          onKeyDown={() => {
            pressing.current = false
          }}
        >
          {columns.map((column, index) => {
            const number = format.format(index + 1)
            const heading = t('items.sort.columnHeading', { number })
            const headingId = `${base}-h-${column.id}`
            const tooMany = column.words.length > MAX_WORDS_PER_COLUMN
            const linesId = `${base}-w-${column.id}`
            // the lines about the column, derived from the current values while it shows them
            // (one per cause, in the order of the design), then the fixed one
            const titleCode = flags.title.get(column.id)
            const titleLine = text(
              titleCode !== undefined && liveTitles[index] === titleCode
                ? titleMessage(titleCode)
                : fixed.title.get(column.id),
            )
            const shown = flags.words.get(column.id)
            const wordsFixed = text(fixed.words.get(column.id))
            const lines = [
              ...WORDS_ORDER.filter(
                (cause) => shown?.has(cause) && liveCauses[index].has(cause),
              ).map((cause) => text(wordsMessage(cause, columns, index)) ?? ''),
              ...(wordsFixed === undefined ? [] : [wordsFixed]),
            ]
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
                    error={titleLine}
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
                      invalid={lines.length > 0}
                      describedBy={lines.length > 0 ? linesId : undefined}
                      onChange={(value) =>
                        editColumn(column.id, (each) => ({
                          ...each,
                          text: value,
                          words: splitWords(value),
                        }))
                      }
                    >
                      <FieldErrors id={linesId} messages={lines} />
                    </TextArea>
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
        <div className={styles.listEnd}>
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
          <FieldErrors id={`${base}-list`} messages={listLines} />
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
