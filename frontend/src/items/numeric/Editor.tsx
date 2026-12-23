import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type CompositionEvent,
} from 'react'
import { useTranslation } from 'react-i18next'
import { jsonEqual } from '../../pages/useItemDraft'
import { TextArea } from '../../ui/TextArea'
import { TextInput } from '../../ui/TextInput'
import { isBlank } from '../isBlank'
import type { EditorProps } from '../registry'
import { RowList } from '../rowList/RowList'
import { focusKey, newId, type Removing } from '../rowList/rows'
import { useRowFocus } from '../rowList/useRowFocus'
import {
  MAX_FRACTION_DIGITS,
  MAX_INTEGER_DIGITS,
  MAX_QUESTION_LENGTH,
  MAX_QUESTIONS,
  MAX_UNIT_LENGTH,
  MIN_QUESTIONS,
} from './limits'
import {
  numericErrors,
  numericMessages,
  type Message,
  type Question,
} from './messages'
import { cleanNumber, toDot } from './number'
import styles from './Editor.module.css'

export type NumericPayload = { questions: unknown }

// A question of the Editor as typed (all strings), and as it is sent.
type Row = {
  id: number
  text: string
  answer: string
  tolerance: string
  unit: string
}
type Typed = Omit<Row, 'id'>
type Sent = { text: string; answer: string; tolerance: string; unit?: string }
type NumberField = 'answer' | 'tolerance'

const objectOf = (value: unknown): Record<string, unknown> =>
  typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)
    : {}
const stringOf = (value: unknown) => (typeof value === 'string' ? value : '')

// The questions of a payload as the Editor reads them: a non-array gives none, a non-object
// question an empty one, a non-string value an empty one.
function typedFrom(payload: NumericPayload | null | undefined): Typed[] {
  const questions = payload?.questions
  if (!Array.isArray(questions)) return []
  return questions.map((question) => {
    const { text, answer, tolerance, unit } = objectOf(question)
    return {
      text: stringOf(text),
      answer: stringOf(answer),
      tolerance: stringOf(tolerance),
      unit: stringOf(unit),
    }
  })
}

// A question as it is sent (design.md decision 2): the numbers trimmed, `unit` only when it is
// not blank, the text and a non-blank unit as typed.
const sentOf = ({ text, answer, tolerance, unit }: Typed): Sent => ({
  text,
  answer: cleanNumber(answer),
  tolerance: cleanNumber(tolerance),
  ...(isBlank(unit) ? {} : { unit }),
})

// The snapshot of some rows: their ids with what Save would send.
const snapshotOf = (rows: readonly Row[]): Question[] =>
  rows.map((row) => ({ id: row.id, ...sentOf(row) }))

// The questions of some typed ones; a position that `before` already has keeps its id, so a
// payload that only changes texts leaves the inputs mounted and the focus where it is.
const withIds = (typed: Typed[], before: readonly Row[] = []): Row[] =>
  typed.map((question, at) => ({
    id: before[at]?.id ?? newId(),
    ...question,
  }))

// The numeric Editor: 1 to 25 questions of a text, a correct answer, a tolerance and an
// optional unit (web-item-numeric R1). It holds the questions itself, each with a local id, and
// emits `{questions}` on each change, never on mount; they are re-derived from the payload only
// when the payload no longer matches them by their sent form (Discard, "Load saved version"),
// so the caret and the focus stay (R1-S11). The registered check validates the payload Save
// would send; the messages are built once, when the errors arrive, from the snapshot of the
// Save press and kept by id (R2).
export function NumericEditor({
  payload,
  onChange,
  errors,
  lang,
  registerCheck,
}: EditorProps<NumericPayload>) {
  const { t, i18n } = useTranslation()
  const [rows, setRows] = useState(() => withIds(typedFrom(payload)))
  const [removing, setRemoving] = useState<Removing>(null)
  // Resync during the render, as React advises for state derived from a prop: the questions are
  // compared with the payload by what they would send, so a trimmed number or a missing blank
  // `unit` key is no change, and a stored payload of another shape settles on its own rows.
  const derived = typedFrom(payload)
  if (!jsonEqual(derived.map(sentOf), rows.map(sentOf))) {
    setRows(withIds(derived, rows))
    // ids are reused by position, so a dialog opened over the old rows must not outlive them
    if (removing !== null) setRemoving(null)
  }

  const latest = useRef(rows)
  const snapshot = useRef<readonly Question[] | undefined>(undefined)
  useEffect(() => {
    latest.current = rows
  })
  useEffect(() => {
    registerCheck(() => {
      // what Save would send, whether or not a blur has trimmed the fields yet
      snapshot.current = snapshotOf(latest.current)
      return numericErrors(snapshot.current)
    })
    return () => registerCheck(null)
  }, [registerCheck])

  // The controls by name, and the one that takes the focus after the next render (Add, Remove,
  // Up, Down). Its effects run here, before the caret's below.
  const focus = useRowFocus({ fallback: 'textarea' })
  const { register, element } = focus

  // The caret of a number input whose comma was written back as a dot: React moves the caret
  // to the end when it writes a value, so it is set again before the paint.
  const caret = useRef<{
    input: HTMLInputElement
    start: number | null
    end: number | null
  } | null>(null)
  useLayoutEffect(() => {
    const kept = caret.current
    if (kept === null) return
    caret.current = null
    if (kept.start !== null && document.activeElement === kept.input) {
      kept.input.setSelectionRange(kept.start, kept.end ?? kept.start)
    }
  })
  // True while an input method composes text in a number input: the value is not rewritten
  // then, or the composition would duplicate or drop characters.
  const composing = useRef(false)

  const format = new Intl.NumberFormat(i18n.language)

  // Built once per set of errors (and UI language); a later edit changes nothing (R2-S9). A
  // code with no message of its own and none of `fieldErrors` shows nothing.
  const shown = useMemo(() => {
    const text = (message: Message | undefined) => {
      if (message === undefined || !i18n.exists(message.key)) return undefined
      const values = { ...message.values }
      for (const name of ['max', 'min']) {
        if (values[name] !== undefined) {
          values[name] = format.format(Number(values[name]))
        }
      }
      return t(message.key, values)
    }
    const each = (messages: Map<number, Message>) =>
      new Map(
        [...messages].flatMap(([id, message]) => {
          const shownText = text(message)
          return shownText === undefined ? [] : [[id, shownText] as const]
        }),
      )
    if (Object.keys(errors).length === 0) {
      return {
        text: new Map<number, string>(),
        answer: new Map<number, string>(),
        tolerance: new Map<number, string>(),
        unit: new Map<number, string>(),
        list: [] as string[],
      }
    }
    // eslint-disable-next-line react-hooks/refs -- the Save press's snapshot, read when the errors arrive
    const pressed = snapshot.current ?? snapshotOf(latest.current)
    const placed = numericMessages(errors, pressed)
    return {
      text: each(placed.text),
      answer: each(placed.answer),
      tolerance: each(placed.tolerance),
      unit: each(placed.unit),
      list: placed.list.flatMap((message) => {
        const shownText = text(message)
        return shownText === undefined ? [] : [shownText]
      }),
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [errors, i18n.language])

  function change(next: Row[], focusName?: string) {
    focus.focusAfter(focusName ?? null)
    latest.current = next
    setRows(next)
    onChange({ questions: next.map(sentOf) })
  }

  function editQuestion(id: number, edit: (question: Row) => Row) {
    change(
      latest.current.map((question) =>
        question.id === id ? edit(question) : question,
      ),
    )
  }

  // A typed value of the answer or the tolerance: every comma becomes a dot at once (a paste
  // too) and the caret stays, since the lengths are equal; while an input method composes
  // the value is kept as typed and converted when the composition ends. Nothing else is
  // changed or filtered.
  function editNumber(
    id: number,
    field: NumberField,
    typed: string,
    convert: boolean,
  ) {
    const input = element(focusKey(field, id)) as HTMLInputElement | undefined
    const value = convert ? toDot(typed) : typed
    if (value !== typed && input !== undefined) {
      caret.current = {
        input,
        start: input.selectionStart,
        end: input.selectionEnd,
      }
    }
    editQuestion(id, (question) => ({ ...question, [field]: value }))
  }

  // The number input an event came from, by the controls' map.
  function numberFieldOf(
    target: EventTarget,
  ): { id: number; field: NumberField } | null {
    for (const row of latest.current) {
      for (const field of ['answer', 'tolerance'] as const) {
        if (element(focusKey(field, row.id)) === target) {
          return { id: row.id, field }
        }
      }
    }
    return null
  }

  // Blur takes the outer whitespace off a number field and ends any composition, converting a
  // comma that a missing compositionend left in place. A trim alone emits nothing, because the
  // emitted form trims anyway; a blur that converts a comma, or otherwise changes the sent value,
  // emits through `change`. A Save pressed while a field has focus checks the sent form either
  // way (the snapshot above).
  function trimOnBlur(event: FocusEvent) {
    const hit = numberFieldOf(event.target)
    if (hit === null) return
    composing.current = false
    const row = latest.current.find((question) => question.id === hit.id)
    if (row === undefined) return
    const shown = cleanNumber(toDot(row[hit.field]))
    if (row[hit.field] === shown) return
    const next = latest.current.map((question) =>
      question.id === hit.id ? { ...question, [hit.field]: shown } : question,
    )
    // a comma still in the field is a change of the payload; a trim alone is not
    if (toDot(row[hit.field]) !== row[hit.field]) {
      change(next)
      return
    }
    latest.current = next
    setRows(next)
  }

  function startComposition(event: CompositionEvent) {
    if (numberFieldOf(event.target) !== null) composing.current = true
  }

  function endComposition(event: CompositionEvent) {
    composing.current = false
    const hit = numberFieldOf(event.target)
    const input = event.target as HTMLInputElement
    if (hit !== null && toDot(input.value) !== input.value) {
      editNumber(hit.id, hit.field, input.value, true)
    }
  }

  function addQuestion() {
    const question: Row = {
      id: newId(),
      text: '',
      answer: '',
      tolerance: '0',
      unit: '',
    }
    focus.focusAdded(focusKey('text', question.id))
    change([...rows, question])
  }

  function confirmRemove(id: number) {
    const at = rows.findIndex((question) => question.id === id)
    setRemoving(null)
    if (at < 0) return
    const next = rows.filter((question) => question.id !== id)
    // the question that took its place, else (the last one went) the one before it
    const target = next[at] ?? next[at - 1]
    change(next, target === undefined ? undefined : focusKey('text', target.id))
  }

  return (
    <RowList
      rows={rows}
      min={MIN_QUESTIONS}
      max={MAX_QUESTIONS}
      focus={focus}
      onMove={change}
      onAdd={addQuestion}
      onRemove={confirmRemove}
      removing={removing}
      setRemoving={setRemoving}
      copy={{
        label: t('items.numeric.label'),
        hint: t('items.numeric.hint', {
          minQuestions: format.format(MIN_QUESTIONS),
          maxQuestions: format.format(MAX_QUESTIONS),
          textLength: format.format(MAX_QUESTION_LENGTH),
          unitLength: format.format(MAX_UNIT_LENGTH),
          integerDigits: format.format(MAX_INTEGER_DIGITS),
          fractionDigits: format.format(MAX_FRACTION_DIGITS),
        }),
        add: t('items.numeric.addQuestion'),
        remove: t('items.numeric.removeQuestion'),
        removeFor: (index) =>
          t('items.numeric.removeQuestionFor', {
            number: format.format(index + 1),
          }),
        heading: (index) =>
          t('items.numeric.questionHeading', {
            number: format.format(index + 1),
          }),
        dialog: (index) => ({
          title: t('items.numeric.removeDialog.title', {
            number: format.format(index + 1),
          }),
          body: t('items.numeric.removeDialog.body', {
            number: format.format(index + 1),
          }),
          cancel: t('items.numeric.removeDialog.cancel'),
          confirm: t('items.numeric.removeDialog.confirm'),
        }),
      }}
      counters={[
        {
          text: t('items.numeric.questionCounter', {
            count: format.format(rows.length),
            max: format.format(MAX_QUESTIONS),
          }),
        },
      ]}
      messages={shown.list}
      listProps={{
        onBlur: trimOnBlur,
        onCompositionStart: startComposition,
        onCompositionEnd: endComposition,
      }}
    >
      {(question, index) => {
        const number = format.format(index + 1)
        return (
          <>
            <TextArea
              flush
              hideLabel
              rows={2}
              label={t('items.numeric.questionName', { number })}
              value={question.text}
              lang={lang}
              textareaRef={register(focusKey('text', question.id))}
              error={shown.text.get(question.id)}
              onChange={(value) =>
                editQuestion(question.id, (each) => ({
                  ...each,
                  text: value,
                }))
              }
            />
            <div className={styles.fields}>
              <div className={styles.grid}>
                <TextInput
                  flush
                  label={t('items.numeric.answerLabel')}
                  value={question.answer}
                  inputMode="text"
                  autoComplete="off"
                  autoCapitalize="off"
                  autoCorrect="off"
                  spellCheck={false}
                  inputRef={register(focusKey('answer', question.id))}
                  error={shown.answer.get(question.id)}
                  onChange={(value) =>
                    editNumber(question.id, 'answer', value, !composing.current)
                  }
                />
                <TextInput
                  flush
                  label={t('items.numeric.toleranceLabel')}
                  hint={t('items.numeric.toleranceHint')}
                  value={question.tolerance}
                  inputMode="decimal"
                  autoComplete="off"
                  autoCapitalize="off"
                  autoCorrect="off"
                  spellCheck={false}
                  inputRef={register(focusKey('tolerance', question.id))}
                  error={shown.tolerance.get(question.id)}
                  onChange={(value) =>
                    editNumber(
                      question.id,
                      'tolerance',
                      value,
                      !composing.current,
                    )
                  }
                />
                <TextInput
                  flush
                  label={t('items.numeric.unitLabel')}
                  value={question.unit}
                  lang={lang}
                  autoComplete="off"
                  autoCapitalize="off"
                  autoCorrect="off"
                  inputRef={register(focusKey('unit', question.id))}
                  error={shown.unit.get(question.id)}
                  onChange={(value) =>
                    editQuestion(question.id, (each) => ({
                      ...each,
                      unit: value,
                    }))
                  }
                />
              </div>
            </div>
          </>
        )
      }}
    </RowList>
  )
}
