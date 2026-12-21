import {
  Fragment,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent,
} from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../../ui/Button'
import { catalogueRowOf } from '../catalogue'
import { isBlank } from '../isBlank'
import { shuffledRights } from '../matching/shuffle'
import { PlainText } from '../PlainText'
import type { ItemTypeEntry, ViewProps } from '../registry'
import { outlineText, segmentsOf, typeOf } from '../segments'
import { WordBoxEditor, type WordBoxPayload } from './Editor'
import { nextStatus } from './status'
import styles from './entry.module.css'

// The content of a word-box item for a student: the text segments and the gaps in the stored
// order (a gap with no answer) and the box with the answers and the extra words in one shuffled
// list, equal words kept (web-item-word-box R1-S2; the mirror of item-gap-fill-word-box R1).
export type WordBoxContent = {
  segments: ({ type: 'text'; text: string } | { type: 'gap' })[]
  wordBox: string[]
}

// `{segments, wordBox}`: the texts and the gaps as stored, anything else left out; the box made
// of the non-blank answers in gap order and the non-blank extra words, equal words kept, sorted
// and shuffled by the sorted words alone and rotated by one place when the shuffle equals the
// written order, so a student never gets the written arrangement (D9). Not the backend's
// generator. Total over `null` and unknown data.
function project(payload: WordBoxPayload | null): WordBoxContent {
  const segments: WordBoxContent['segments'] = []
  const written: string[] = []
  for (const segment of segmentsOf(payload)) {
    if (typeOf(segment) === 'gap') {
      segments.push({ type: 'gap' })
      const answer = (segment as { answer?: unknown }).answer
      if (typeof answer === 'string' && !isBlank(answer)) written.push(answer)
    } else if (
      typeOf(segment) === 'text' &&
      typeof (segment as { text?: unknown }).text === 'string'
    ) {
      segments.push({ type: 'text', text: (segment as { text: string }).text })
    }
  }
  const extras =
    typeof payload === 'object' && payload !== null
      ? (payload as { extraWords?: unknown }).extraWords
      : undefined
  if (Array.isArray(extras)) {
    for (const word of extras) {
      if (typeof word === 'string' && !isBlank(word)) written.push(word)
    }
  }
  let wordBox = shuffledRights([], written)
  if (wordBox.length > 1 && wordBox.every((word, at) => word === written[at])) {
    wordBox = [...wordBox.slice(1), wordBox[0]]
  }
  return { segments, wordBox }
}

// What the View shows of a received content: the texts and the gaps in the received order (a
// segment that is neither is left out) and the words that are non-blank texts, in the received
// order. No gap or no word is no usable content.
function usable(
  content: unknown,
): { segments: WordBoxContent['segments']; words: string[] } | null {
  const fields =
    typeof content === 'object' && content !== null
      ? (content as { segments?: unknown; wordBox?: unknown })
      : null
  const segments: WordBoxContent['segments'] = []
  if (Array.isArray(fields?.segments)) {
    for (const segment of fields.segments) {
      if (typeOf(segment) === 'gap') segments.push({ type: 'gap' })
      else if (
        typeOf(segment) === 'text' &&
        typeof (segment as { text?: unknown }).text === 'string'
      ) {
        segments.push({
          type: 'text',
          text: (segment as { text: string }).text,
        })
      }
    }
  }
  const words = Array.isArray(fields?.wordBox)
    ? fields.wordBox.filter(
        (word): word is string => typeof word === 'string' && !isBlank(word),
      )
    : []
  return words.length === 0 || segments.every((s) => s.type !== 'gap')
    ? null
    : { segments, words }
}

const sameList = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((word, at) => word === b[at])

// A word quoted in the status is at most 100 characters (code points, never a half pair).
const quoted = (word: string) => Array.from(word).slice(0, 100).join('')

// Where focus goes after a press: a word of the box by its slot or a gap by its index, and
// whether a pointer made the press (then the focus call carries `preventScroll`, so a tap does
// not make the page jump).
type Target = { part: 'box' | 'gap'; index: number; pointer: boolean }

// The status as written: the text before the quoted word, the word (shown in a span with the
// content language) and the text after it. The repeat of a text carries one no-break space at
// its end (`nextStatus`).
type Status = { before: string; word: string | null; after: string }
const plainOf = (status: Status) =>
  `${status.before}${status.word ?? ''}${status.after}`
// Stands in the translated text where the word goes, so the text can be cut around it.
const MARK = '\u0001'

// The View of a word-box item (web-item-word-box R3): the instruction line, the box above the
// text as native buttons, the text with one native button for each gap, and "Start again". A
// press on a box word picks it (a second press cancels, another word moves the pick), a press on
// an empty gap puts the picked word there (nothing picked: "Select a word first."), a press on a
// filled gap empties it. The state is local, by the slot of a word in the received box and the
// index of a gap, and nothing is sent: it has no controlled mode until the answer issue (#539),
// so it ignores `answer`, `onAnswer`, `disabled` and `errors`. One hidden polite status says
// each action; the instruction line is static. Focus goes to a named control after every
// action, by a layout effect from a target computed at the press.
function WordBoxView({ content, lang }: ViewProps<WordBoxContent, unknown>) {
  const { t, i18n } = useTranslation()
  const ui = i18n.resolvedLanguage ?? i18n.language
  const shown = usable(content)
  const words = shown?.words ?? []
  const gapCount = shown?.segments.filter((s) => s.type === 'gap').length ?? 0
  const [seen, setSeen] = useState(words)
  const [seenGaps, setSeenGaps] = useState(gapCount)
  const [picked, setPicked] = useState<number | null>(null)
  // The slot that fills each gap, by the index of the gap; `null` or missing is empty.
  const [placed, setPlaced] = useState<readonly (number | null)[]>([])
  const [status, setStatus] = useState<Status>({
    before: '',
    word: null,
    after: '',
  })
  const [root, setRoot] = useState<HTMLDivElement | null>(null)
  // Counts the resets that happened with focus inside the View; the effect below moves focus once
  // for each (`handled` is the count it has served).
  const [refocus, setRefocus] = useState(0)
  const handled = useRef(0)
  const nodes = useRef(new Map<string, HTMLButtonElement>())
  const target = useRef<Target | null>(null)
  const captionId = useId()

  // State derived from props is settled during the render, as React advises: another list of
  // received words no longer names the same word by a slot, and another number of gaps may leave
  // a placement with no gap (a word moved from an answer to an extra word keeps the list), so the
  // pick and the placements go. Focus moves to the first word of the box only when it was inside
  // the View, which the render can still see (the DOM is the last commit's).
  const unchanged = sameList(seen, words) && seenGaps === gapCount
  if (!unchanged) {
    setSeen(words)
    setSeenGaps(gapCount)
    setPicked(null)
    setPlaced([])
    if (root?.contains(document.activeElement)) setRefocus(refocus + 1)
  }
  const pick = unchanged ? picked : null
  const own = unchanged ? placed : []

  // Focus goes to the control the press computed, once the DOM holds it; a control the content
  // no longer holds falls back to the first one that is left, never to `<body>`.
  useLayoutEffect(() => {
    if (handled.current !== refocus) {
      handled.current = refocus
      target.current = { part: 'box', index: 0, pointer: false }
    }
    const goal = target.current
    if (goal === null) return
    target.current = null
    const node =
      nodes.current.get(`${goal.part}-${goal.index}`) ??
      nodes.current.values().next().value
    node?.focus(goal.pointer ? { preventScroll: true } : undefined)
  })

  if (shown === null) {
    return (
      <p className={styles.empty} lang={ui}>
        {t('items.editor.preview.empty')}
      </p>
    )
  }

  const slotOf = (gap: number) => own[gap] ?? null
  const used = new Set(
    Array.from({ length: gapCount }, (_, gap) => slotOf(gap)).filter(
      (slot): slot is number => slot !== null,
    ),
  )
  const register =
    (part: Target['part'], index: number) =>
    (node: HTMLButtonElement | null) => {
      const key = `${part}-${index}`
      if (node) nodes.current.set(key, node)
      else nodes.current.delete(key)
    }
  // A click with a detail above 0 comes from a pointer; a key press gives 0.
  const byPointer = (event: MouseEvent<HTMLButtonElement>) => event.detail > 0
  // Writes a text of the copy table: the word quoted once, in a span of its own, and a repeat of
  // the text carries the no-break space.
  const announce = (
    key: string,
    values: Record<string, unknown> = {},
    word: string | null = null,
    suffix = '',
  ) => {
    const raw = t(`items.wordBox.view.live.${key}`, {
      ...values,
      word: MARK,
    })
    const [before, after = ''] = raw.split(MARK)
    const next: Status = {
      before,
      word: word === null ? null : quoted(word),
      after: `${after}${suffix}`,
    }
    setStatus((current) => {
      const message = nextStatus(plainOf(current), plainOf(next))
      return message === plainOf(next)
        ? next
        : { ...next, after: `${next.after}\u00a0` }
    })
  }

  const choose = (slot: number, event: MouseEvent<HTMLButtonElement>) => {
    target.current = { part: 'box', index: slot, pointer: byPointer(event) }
    if (pick === slot) {
      setPicked(null)
      announce('unselected', {}, words[slot])
      return
    }
    setPicked(slot)
    announce('selected', {}, words[slot])
  }
  const press = (gap: number, event: MouseEvent<HTMLButtonElement>) => {
    const pointer = byPointer(event)
    const slot = slotOf(gap)
    const number = gap + 1
    if (slot !== null) {
      // empty it: the word returns to the box, a pending pick stays
      target.current = { part: 'gap', index: gap, pointer }
      setPlaced(
        Array.from({ length: gapCount }, (_, g) =>
          g === gap ? null : slotOf(g),
        ),
      )
      announce('emptied', { number }, words[slot])
      return
    }
    if (pick === null) {
      target.current = { part: 'gap', index: gap, pointer }
      announce('selectFirst')
      return
    }
    // place the pick: focus goes to the next unused word after it in the box, else the previous
    // unused one, else it stays on the gap
    const free = (at: number) => !used.has(at) && at !== pick
    let next: number | undefined
    for (let at = pick + 1; at < words.length && next === undefined; at++) {
      if (free(at)) next = at
    }
    for (let at = pick - 1; at >= 0 && next === undefined; at--) {
      if (free(at)) next = at
    }
    target.current =
      next === undefined
        ? { part: 'gap', index: gap, pointer }
        : { part: 'box', index: next, pointer }
    setPlaced(
      Array.from({ length: gapCount }, (_, g) =>
        g === gap ? pick : slotOf(g),
      ),
    )
    setPicked(null)
    const filled = used.size + 1
    announce(
      'placed',
      { number, filled, total: gapCount },
      words[pick],
      filled === gapCount ? ` ${t('items.wordBox.view.live.allFilled')}` : '',
    )
  }
  const startAgain = (event: MouseEvent<HTMLButtonElement>) => {
    target.current = { part: 'box', index: 0, pointer: byPointer(event) }
    setPlaced([])
    setPicked(null)
    announce('reset', { total: gapCount })
  }

  let gap = 0
  return (
    <div ref={setRoot} className={styles.view}>
      <p className={styles.hint}>{t('items.wordBox.view.hint')}</p>
      <div className={styles.box}>
        <p id={captionId} className={styles.caption}>
          {t('items.wordBox.view.boxName')}
        </p>
        <ul className={styles.words} aria-labelledby={captionId}>
          {words.map((word, slot) => (
            <li key={slot}>
              <button
                ref={register('box', slot)}
                type="button"
                className={styles.word}
                aria-pressed={pick === slot}
                disabled={used.has(slot)}
                onClick={(event) => choose(slot, event)}
              >
                <PlainText text={word} lang={lang || undefined} />
                {used.has(slot) ? (
                  <span className={styles.visuallyHidden} lang={ui}>
                    {t('items.wordBox.view.used')}
                  </span>
                ) : null}
              </button>
            </li>
          ))}
        </ul>
      </div>
      <p className={styles.text} lang={lang || undefined}>
        {shown.segments.map((segment, index) => {
          if (segment.type === 'text') {
            return <Fragment key={index}>{segment.text}</Fragment>
          }
          const at = gap++
          const slot = slotOf(at)
          const number = at + 1
          return (
            <button
              key={index}
              ref={register('gap', at)}
              type="button"
              className={styles.gap}
              onClick={(event) => press(at, event)}
            >
              {slot === null ? (
                <span className={styles.visuallyHidden} lang={ui}>
                  {t('items.wordBox.view.gapEmpty', { number })}
                </span>
              ) : (
                <>
                  <span className={styles.visuallyHidden} lang={ui}>
                    {t('items.wordBox.view.gapFilledPrefix', { number })}
                  </span>
                  <PlainText text={words[slot]} lang={lang || undefined} />
                </>
              )}
            </button>
          )
        })}
      </p>
      <div className={styles.start}>
        <Button variant="quiet" disabled={used.size === 0} onClick={startAgain}>
          {t('items.wordBox.view.startAgain')}
        </Button>
      </div>
      <div role="status" className={styles.status}>
        {status.before}
        {status.word === null ? null : (
          <span lang={lang || undefined}>{status.word}</span>
        )}
        {status.after}
      </div>
    </div>
  )
}

const WORD_BOX = catalogueRowOf('gap-fill-word-box')

export const wordBoxEntry: ItemTypeEntry<
  WordBoxPayload,
  WordBoxContent,
  unknown
> = {
  code: WORD_BOX.code,
  names: WORD_BOX.names,
  icon: WORD_BOX.icon,
  // No valid payload exists before a gap is written: the Editor starts from the draft.
  initialPayload: () => null,
  draftPayload: () => ({ segments: [], extraWords: [] }),
  outlineText,
  Editor: WordBoxEditor,
  project,
  View: WordBoxView,
}
