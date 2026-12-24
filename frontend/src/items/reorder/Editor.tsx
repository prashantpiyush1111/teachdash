import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { jsonEqual } from '../../pages/useItemDraft'
import { Choice } from '../../ui/Choice'
import { FieldErrors } from '../../ui/FieldErrors'
import { AlertIcon } from '../../ui/icons'
import { TextArea } from '../../ui/TextArea'
import { TextInput } from '../../ui/TextInput'
import { isBlank } from '../isBlank'
import { PlainText } from '../PlainText'
import type { EditorProps, PayloadErrors } from '../registry'
import { RowList } from '../rowList/RowList'
import { focusKey, newId, type Removing } from '../rowList/rows'
import { useRowFocus } from '../rowList/useRowFocus'
import {
  isMode,
  isOverLength,
  MAX_ENTRIES,
  MAX_HINT_LENGTH,
  MAX_TOTAL_LENGTH,
  MAX_TOTAL_UNITS,
  MAX_UNIT_LENGTH,
  MAX_UNITS,
  MIN_ENTRIES,
  MODES,
  type Mode,
} from './limits'
import {
  CAUSE_ORDER,
  causeMessage,
  causesOf,
  reorderErrors,
  reorderMessages,
  totalLength,
  type Cause,
  type Message,
  type Snapshot,
} from './messages'
import { joinUnits, splitUnits } from './split'
import styles from './Editor.module.css'

export type ReorderPayload = {
  mode?: unknown
  entries?: unknown
}

// An entry of the editor: a local id (never sent), the text the teacher typed, the hint as
// typed and the units the editor emits for it (the stored ones until the first edit of its text,
// then the cut of the text, design.md decision 2).
export type Row = { id: number; text: string; hint: string; units: string[] }

type Plain = { units: string[]; hint: string }

const objectOf = (value: unknown): Record<string, unknown> =>
  typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)
    : {}

// The payload as the Editor reads it: a mode that is none of the three reads as words, a
// non-array `entries` gives none, a non-array `units` or a non-string unit gives no unit, a
// non-string hint none.
function plainFrom(payload: ReorderPayload | null | undefined): {
  mode: Mode
  entries: Plain[]
} {
  const fields = objectOf(payload)
  const entries = fields.entries
  return {
    mode: isMode(fields.mode) ? fields.mode : 'words',
    entries: Array.isArray(entries)
      ? entries.map((entry) => {
          const { units, hint } = objectOf(entry)
          return {
            units: Array.isArray(units)
              ? units.filter((unit): unit is string => typeof unit === 'string')
              : [],
            hint: typeof hint === 'string' ? hint : '',
          }
        })
      : [],
  }
}

// What the Editor emits: `{mode, entries: [{units, hint?}]}` in row order; the hint only when it
// is not blank, as typed, never `""`.
function emit(
  mode: Mode,
  entries: readonly Plain[],
): { mode: Mode; entries: { units: string[]; hint?: string }[] } {
  return {
    mode,
    entries: entries.map(({ units, hint }) =>
      isBlank(hint) ? { units } : { units, hint },
    ),
  }
}

// The rows of some entries; a position that `before` already has keeps its id, so a payload that
// only changes a text leaves the inputs mounted and the focus where it is.
const withIds = (
  entries: readonly Plain[],
  mode: Mode,
  before: readonly Row[] = [],
): Row[] =>
  entries.map(({ units, hint }, at) => ({
    id: before[at]?.id ?? newId(),
    text: joinUnits(units, mode),
    hint,
    units,
  }))

// What the check and the mapper read: the rows by id with the units they emit.
const snapshotOf = (mode: Mode, rows: readonly Row[]): Snapshot => ({
  mode,
  entries: rows.map(({ id, units }) => ({ id, units })),
})

// The entries (by id) that show lines about their units, with the causes they show (D19): a
// cause is dropped, for good, the moment it no longer holds, and nothing is ever added by typing.
type Flags = ReadonlyMap<number, ReadonlySet<Cause>>
const NO_FLAGS: Flags = new Map()

// The causes that make an entry "not fit the mode" (the line under the mode group, D21).
const doesNotFit = (set: ReadonlySet<Cause> | undefined) =>
  set !== undefined && (set.has('tooMany') || set.has('unitOver'))

// The flags with every cause that no longer holds for the rows and the mode dropped, and every
// entry that is gone.
function prune(flags: Flags, rows: readonly Row[], mode: Mode): Flags {
  let next: Map<number, ReadonlySet<Cause>> | undefined
  for (const [id, set] of flags) {
    const row = rows.find((each) => each.id === id)
    const holds = row === undefined ? undefined : causesOf(row.units, mode)
    const kept = [...set].filter((cause) => holds?.has(cause))
    if (kept.length === set.size) continue
    next ??= new Map(flags)
    if (kept.length === 0) next.delete(id)
    else next.set(id, new Set(kept))
  }
  return next ?? flags
}

function withCauses(
  flags: Flags,
  added: ReadonlyMap<number, ReadonlySet<Cause>>,
): Flags {
  if (added.size === 0) return flags
  const next = new Map(flags)
  for (const [id, set] of added) {
    next.set(id, new Set([...(next.get(id) ?? []), ...set]))
  }
  return next
}

// What the errors of the last Save or 400 left that is not re-checked while typing: the line of
// an entry's text area whose cause the snapshot did not hold or that has a generic code, the
// lines under the hint inputs and the mode group, and the lines under the Add row.
type Fixed = {
  text: ReadonlyMap<number, Message>
  hint: ReadonlyMap<number, Message>
  mode: Message | undefined
  list: readonly Message[]
}
const NO_FIXED: Fixed = {
  text: new Map(),
  hint: new Map(),
  mode: undefined,
  list: [],
}

// The reorder Editor (web-item-reorder R2): the mode, 1 to 25 entries of a text that is split
// into units by the mode and shown as chips with a count, an optional hint, "Up", "Down" and
// "Remove entry" behind a dialog. It holds the rows itself, each with a local id and the typed
// text, and emits `{mode, entries}` on each change, never on mount; the rows are re-derived from
// the payload only when the payload no longer matches them (Discard, "Load saved version").
export function ReorderEditor({
  payload,
  onChange,
  errors,
  lang,
  registerCheck,
}: EditorProps<ReorderPayload>) {
  const { t, i18n } = useTranslation()
  const base = useId()
  const modeHintId = `${base}-mode-hint`
  const modeErrorId = `${base}-mode-error`
  const [mode, setModeState] = useState<Mode>(() => plainFrom(payload).mode)
  const [rows, setRows] = useState(() =>
    withIds(plainFrom(payload).entries, plainFrom(payload).mode),
  )
  const [removing, setRemoving] = useState<Removing>(null)
  const [flags, setFlags] = useState<Flags>(NO_FLAGS)
  const [fixed, setFixed] = useState<Fixed>(NO_FIXED)
  // The hidden status (D5, D21): written once by a mode change that leaves an entry not fitting.
  const [status, setStatus] = useState('')
  const [seenErrors, setSeenErrors] = useState<PayloadErrors | undefined>(
    undefined,
  )
  // The mode and rows as the rest of this render sees them (a resync below replaces them).
  let currentMode = mode
  let currentRows = rows
  let currentFlags = flags
  // Resync during the render, as React advises for state derived from a prop: the rows are
  // compared with the payload as they would read it, so a stored payload whose units the
  // splitter cuts differently does not loop and does not rewrite the entries.
  const derived = plainFrom(payload)
  if (!jsonEqual(emit(derived.mode, derived.entries), emit(mode, rows))) {
    currentMode = derived.mode
    currentRows = withIds(derived.entries, derived.mode, rows)
    setModeState(currentMode)
    setRows(currentRows)
    // the flags, the lines and the status belonged to the old rows
    currentFlags = NO_FLAGS
    if (flags.size > 0) setFlags(NO_FLAGS)
    if (fixed !== NO_FIXED) setFixed(NO_FIXED)
    if (status !== '') setStatus('')
    // ids are reused by position, so a dialog opened over the old rows must not outlive them
    if (removing !== null) setRemoving(null)
  }

  const latest = useRef<Snapshot>({ mode, entries: [] })
  const snapshot = useRef<Snapshot | undefined>(undefined)
  useEffect(() => {
    latest.current = snapshotOf(currentMode, currentRows)
  })
  useEffect(() => {
    registerCheck(() => {
      snapshot.current = latest.current
      return reorderErrors(latest.current)
    })
    return () => registerCheck(null)
  }, [registerCheck])
  // New errors (a Save press sends `{}` first): the lines of the last ones go, and what they
  // place is built once, from the snapshot of the Save press, by row id (R2-S32). An entry that
  // shows a line about its units is flagged, so the line follows the typing (D19).
  if (errors !== seenErrors) {
    setSeenErrors(errors)
    if (Object.keys(errors).length === 0) {
      if (fixed !== NO_FIXED) setFixed(NO_FIXED)
    } else {
      // eslint-disable-next-line react-hooks/refs -- the Save press's snapshot, read when the errors arrive
      const saved = snapshot.current ?? snapshotOf(currentMode, currentRows)
      const placed = reorderMessages(errors, saved)
      setFixed({
        text: placed.fixed,
        hint: placed.hint,
        mode: placed.mode,
        list: placed.list,
      })
      currentFlags = prune(
        withCauses(currentFlags, placed.causes),
        currentRows,
        currentMode,
      )
      setFlags(currentFlags)
    }
  }

  // a new text area may stand half under the sticky footer, so "Add entry" scrolls it into view
  const focus = useRowFocus({ fallback: 'textarea', scrollAdded: true })
  const { register, listRef } = focus
  // A marked field that takes the focus (the Save check or a 400 puts it there) may be in the
  // window already, so the browser scrolls nothing, with its message under the sticky footer
  // (WebKit ignores the scroll padding then), or with its own top and "Entry n" head cut off by
  // the window's edge. The text areas have the shared list of messages that the pane scrolls to
  // after the focus; the hint input has one line. Here the message is brought clear of the
  // footer, then the entry's head clear of the top, so the
  // message the pane scrolls to next is already in the window and stays put: any height of the
  // text area. The same two guards as the pane's own focus scroll: none during a press that is
  // under way, none for focus that comes back with the window.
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
  }, [listRef])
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
    if (target instanceof HTMLTextAreaElement)
      target
        .closest('[role="group"]')
        ?.firstElementChild?.scrollIntoView?.({ block: 'nearest' })
  }
  const format = new Intl.NumberFormat(i18n.language)

  // Said by the hidden status; the same text twice in a row would change nothing in the region
  // and stay silent: the repeat takes a trailing no-break space, which the region reads as a
  // change.
  const announce = (message: string) =>
    setStatus((before) => (before === message ? `${message}\u00a0` : message))

  // The names of some entries in one sentence, the numbers ascending: "Entry 3 does not fit this
  // mode.", "Entries 3 and 7 ...", "Entries 3, 7 and 12 ..." (D21).
  function doesNotFitText(numbers: readonly number[]) {
    const named = numbers.map((number) => format.format(number))
    const last = named[named.length - 1]
    const list =
      named.length === 1
        ? last
        : `${named.slice(0, -1).join(', ')} ${t('items.reorder.modeFlag.and')} ${last}`
    return t(
      named.length === 1
        ? 'items.reorder.modeFlag.one'
        : 'items.reorder.modeFlag.other',
      { numbers: list },
    )
  }

  // Every change goes through here: the flags lose the causes that no longer hold.
  function change(
    next: Row[],
    nextMode: Mode = mode,
    focusName: string | null = null,
    nextFlags: Flags = flags,
  ) {
    focus.focusAfter(focusName)
    setRows(next)
    setModeState(nextMode)
    setFlags(prune(nextFlags, next, nextMode))
    onChange(emit(nextMode, next))
  }

  function editRow(id: number, edit: (row: Row) => Row) {
    change(rows.map((row) => (row.id === id ? edit(row) : row)))
  }

  // Every entry is re-cut from its text by the new mode; the text is never changed. An entry that
  // now has a unit over the limit or more than 25 units is flagged (and none loses a line whose
  // cause remains: `change` drops only the causes that are gone), the line under the mode group
  // follows, and one status names the entries, written only when there is one (D5, D21).
  function setMode(next: Mode) {
    if (next === mode) return
    const cut = rows.map((row) => ({
      ...row,
      units: splitUnits(row.text, next),
    }))
    const added = new Map<number, ReadonlySet<Cause>>()
    const numbers: number[] = []
    cut.forEach((row, at) => {
      const causes = causesOf(row.units, next)
      const over = (['tooMany', 'unitOver'] as const).filter((cause) =>
        causes.has(cause),
      )
      if (over.length === 0) return
      added.set(row.id, new Set(over))
      numbers.push(at + 1)
    })
    change(cut, next, null, withCauses(flags, added))
    if (numbers.length > 0) announce(doesNotFitText(numbers))
  }

  function addEntry() {
    const row: Row = { id: newId(), text: '', hint: '', units: [] }
    focus.focusAdded(focusKey('text', row.id))
    change([...rows, row])
  }

  function confirmRemove(id: number) {
    const at = rows.findIndex((row) => row.id === id)
    setRemoving(null)
    if (at < 0) return
    const next = rows.filter((row) => row.id !== id)
    // the entry that took its place, else (the last one went) the one before it
    const target = next[at] ?? next[at - 1]
    change(
      next,
      mode,
      target === undefined ? null : focusKey('text', target.id),
    )
  }

  // The text of a message; a generic one whose code the bundle does not know shows nothing, so
  // the footer banner says it.
  const text = (message: Message | undefined) =>
    message === undefined ||
    (message.key.startsWith('fieldErrors.') && !i18n.exists(message.key))
      ? undefined
      : t(message.key, message.values)
  const modeLine = text(fixed.mode)
  const listLines = fixed.list.flatMap((message) => text(message) ?? [])
  const flaggedNumbers = rows.flatMap((row, at) =>
    doesNotFit(flags.get(row.id)) ? [at + 1] : [],
  )

  const total = rows.reduce((sum, row) => sum + row.units.length, 0)
  const length = totalLength(rows)
  const contentLang = lang || undefined

  return (
    <RowList
      rows={rows}
      min={MIN_ENTRIES}
      max={MAX_ENTRIES}
      focus={focus}
      onMove={(next, focusName) => change(next, mode, focusName)}
      onAdd={addEntry}
      onRemove={confirmRemove}
      removing={removing}
      setRemoving={setRemoving}
      copy={{
        label: t('items.reorder.label'),
        hint: t('items.reorder.hint'),
        add: t('items.reorder.addEntry'),
        remove: t('items.reorder.removeEntry'),
        removeFor: (index) =>
          t('items.reorder.removeEntryFor', {
            number: format.format(index + 1),
          }),
        heading: (index) =>
          t('items.reorder.entryHeading', {
            number: format.format(index + 1),
          }),
        dialog: (index) => {
          const number = format.format(index + 1)
          return {
            title: t('items.reorder.removeDialog.title', { number }),
            body: t('items.reorder.removeDialog.body', { number }),
            cancel: t('items.reorder.removeDialog.cancel'),
            confirm: t('items.reorder.removeDialog.confirm'),
          }
        },
      }}
      counters={[
        {
          text: t('items.reorder.entryCounter', {
            count: rows.length,
            max: MAX_ENTRIES,
          }),
        },
        {
          text: t('items.reorder.totalCounter', {
            count: total,
            max: MAX_TOTAL_UNITS,
          }),
          over: total > MAX_TOTAL_UNITS,
        },
        // only while over the cap: the figure to cut down to
        ...(length > MAX_TOTAL_LENGTH
          ? [
              {
                text: t('items.reorder.lengthCounter', {
                  count: length,
                  max: MAX_TOTAL_LENGTH,
                }),
                over: true,
              },
            ]
          : []),
      ]}
      messages={listLines}
      status={status}
      before={
        <div className={styles.modeGroup}>
          <fieldset className={styles.mode} aria-describedby={modeHintId}>
            <legend className={styles.modeLegend}>
              {t('items.reorder.mode.legend')}
            </legend>
            <div className={styles.radios}>
              {MODES.map((each, at) => (
                <Choice
                  key={each}
                  type="radio"
                  name={`${base}-mode`}
                  checked={mode === each}
                  describedBy={modeLine === undefined ? undefined : modeErrorId}
                  invalid={modeLine !== undefined && at === 0}
                  onChange={(on) => {
                    if (on) setMode(each)
                  }}
                >
                  {t(`items.reorder.mode.${each}`)}
                </Choice>
              ))}
            </div>
            <div className={styles.messages}>
              <FieldErrors
                id={modeErrorId}
                messages={modeLine === undefined ? [] : [modeLine]}
              />
            </div>
          </fieldset>
          <p id={modeHintId} className={styles.hint}>
            {t(`items.reorder.mode.hint.${mode}`, {
              max: MAX_UNIT_LENGTH[mode],
            })}
          </p>
          {flaggedNumbers.length > 0 ? (
            <p className={styles.hint}>{doesNotFitText(flaggedNumbers)}</p>
          ) : null}
        </div>
      }
      listProps={{
        onFocus: (event) => revealMessage(event.target),
        onPointerDown: () => {
          pressing.current = true
        },
        onKeyDown: () => {
          pressing.current = false
        },
      }}
      headClassName={styles.head}
      blockClassName={styles.block}
    >
      {(row, index) => {
        const number = format.format(index + 1)
        const tooMany = row.units.length > MAX_UNITS
        const linesId = `${base}-e-${row.id}`
        // the lines about the units, derived from the current units while the entry shows
        // them (the count line before the unit line), then the fixed one
        const fixedText = text(fixed.text.get(row.id))
        const fixedLine = fixedText === undefined ? [] : [fixedText]
        const shownCauses = flags.get(row.id)
        const lines = [
          ...CAUSE_ORDER.filter((cause) => shownCauses?.has(cause)).map(
            (cause) => text(causeMessage(cause, row.units, mode)) ?? '',
          ),
          ...fixedLine,
        ]
        const hintLine = text(fixed.hint.get(row.id))
        return (
          <>
            <TextArea
              flush
              hideLabel
              rows={3}
              label={t('items.reorder.textName', { number })}
              value={row.text}
              lang={contentLang}
              textareaRef={register(focusKey('text', row.id))}
              invalid={lines.length > 0}
              describedBy={lines.length > 0 ? linesId : undefined}
              onChange={(value) =>
                editRow(row.id, (each) => ({
                  ...each,
                  text: value,
                  units: splitUnits(value, mode),
                }))
              }
            >
              <FieldErrors id={linesId} messages={lines} />
            </TextArea>
            <div className={styles.units}>
              {row.units.length > 0 ? (
                <ol
                  className={styles.chips}
                  aria-label={t('items.reorder.chipsName', { number })}
                  lang={contentLang}
                >
                  {row.units.map((unit, at) =>
                    isOverLength(unit, mode) ? (
                      <li
                        key={at}
                        className={`${styles.chip} ${styles.chipOver}`}
                      >
                        <AlertIcon size="small" />
                        <PlainText text={unit} />
                        <span className={styles.hidden}>
                          {t('items.reorder.chipTooLong')}
                        </span>
                      </li>
                    ) : (
                      <li key={at} className={styles.chip}>
                        <PlainText text={unit} />
                      </li>
                    ),
                  )}
                </ol>
              ) : null}
              <p className={`${styles.count} ${tooMany ? styles.over : ''}`}>
                {tooMany ? <AlertIcon size="small" /> : null}
                {t('items.reorder.unitCount', {
                  count: row.units.length,
                  max: MAX_UNITS,
                })}
              </p>
            </div>
            <TextInput
              flush
              label={t('items.reorder.hintLabel')}
              hint={t('items.reorder.hintNote', {
                max: MAX_HINT_LENGTH,
              })}
              value={row.hint}
              lang={contentLang}
              error={hintLine}
              onChange={(value) =>
                editRow(row.id, (each) => ({ ...each, hint: value }))
              }
            />
          </>
        )
      }}
    </RowList>
  )
}
