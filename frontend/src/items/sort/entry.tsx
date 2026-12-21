import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent,
  type Ref,
} from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../../ui/Button'
import { LiveStatus } from '../../ui/LiveStatus'
import { catalogueRowOf } from '../catalogue'
import { isBlank } from '../isBlank'
import { shuffledRights } from '../matching/shuffle'
import { PlainText } from '../PlainText'
import { nextStatus } from '../reorder/status'
import type { ItemTypeEntry, Lang, ViewProps } from '../registry'
import { SortEditor, type SortPayload } from './Editor'
import styles from './entry.module.css'

// The content of a sort item for a student: the column titles in the stored order and all the
// words in one shuffled list, with no sign of which belongs to which (web-item-sort R1-S2).
export type SortContent = { titles: string[]; words: string[] }

const objectOf = (value: unknown): Record<string, unknown> | null =>
  typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)
    : null

// `{titles, words}`: a title that is not a text reads "" (a `null` column too), so every stored
// column keeps its place; the words of all columns taken column by column, those that are not a
// non-blank text left out and a repeated one kept once; the words shuffled by the sorted words
// alone, rotated by one place when the shuffle equals the stored order, so a student never gets
// the stored arrangement (D11, R1-S2). Not the backend's generator. Total over `null` and
// unknown data.
function project(payload: SortPayload | null): SortContent {
  const columns = objectOf(payload)?.columns
  if (!Array.isArray(columns)) return { titles: [], words: [] }
  const titles: string[] = []
  const stored: string[] = []
  const seen = new Set<string>()
  for (const column of columns) {
    const fields = objectOf(column)
    titles.push(typeof fields?.title === 'string' ? fields.title : '')
    const words = fields?.words
    if (!Array.isArray(words)) continue
    for (const word of words) {
      if (typeof word !== 'string' || isBlank(word) || seen.has(word)) continue
      seen.add(word)
      stored.push(word)
    }
  }
  let words = shuffledRights([], stored)
  if (words.length > 1 && words.every((word, at) => word === stored[at])) {
    words = [...words.slice(1), words[0]]
  }
  return { titles, words }
}

// The row's text: the titles that are not blank, joined by " / " as stored. Empty for no usable
// title, `null` and unknown data. Never throws, never clamps (R1-S3).
function outlineText(payload: SortPayload | null): string {
  const columns = objectOf(payload)?.columns
  if (!Array.isArray(columns)) return ''
  return columns
    .map((column) => objectOf(column)?.title)
    .filter((title): title is string => typeof title === 'string')
    .filter((title) => !isBlank(title))
    .join(' / ')
}

// What the View shows of a received content: the titles (a title that is not a text reads "")
// and the words that are non-blank texts, in the received order. Fewer than 2 titles or no word
// is no usable content.
function usable(content: unknown): SortContent | null {
  const fields = objectOf(content)
  const titles = Array.isArray(fields?.titles)
    ? fields.titles.map((title) => (typeof title === 'string' ? title : ''))
    : []
  const words = Array.isArray(fields?.words)
    ? fields.words.filter(
        (word): word is string => typeof word === 'string' && !isBlank(word),
      )
    : []
  return titles.length < 2 || words.length === 0 ? null : { titles, words }
}

const sameList = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((word, at) => word === b[at])

// The index of the column removed when `now` is `before` without one title.
// The limit: the View has no column identity. When the removed column's title equals the next
// one's (two blank titles, for example), the first differing index is later than the removed one,
// so the words of the wrong column return to the bank.
function removedColumn(
  before: readonly string[],
  now: readonly string[],
): number {
  const at = now.findIndex((title, index) => title !== before[index])
  return at === -1 ? before.length - 1 : at
}

// A word placed: its slot (an index into the received words, so equal texts stay apart) and the
// index of its column. The list is in the order of the placing.
type Placement = { slot: number; column: number }

// Where focus goes after a press: a word of the bank or a placed word, by its slot, and whether
// a pointer made the press (then the focus call carries `preventScroll`, so a tap does not
// make the page jump).
type Target = { part: 'bank' | 'placed'; slot: number; pointer: boolean }

function Word({
  text,
  lang,
  pressed,
  onPress,
  buttonRef,
}: {
  text: string
  lang: Lang
  // The `aria-pressed` of a bank word; a placed word has none.
  pressed?: boolean
  onPress: (event: MouseEvent<HTMLButtonElement>) => void
  buttonRef: Ref<HTMLButtonElement>
}) {
  return (
    <li>
      <button
        ref={buttonRef}
        type="button"
        className={styles.word}
        aria-pressed={pressed}
        onClick={onPress}
      >
        <PlainText text={text} lang={lang || undefined} />
      </button>
    </li>
  )
}

function Column({
  number,
  title,
  lang,
  words,
  slots,
  picked,
  onPut,
  onTake,
  register,
}: {
  number: number
  title: string
  lang: Lang
  words: readonly string[]
  slots: readonly number[]
  picked: boolean
  onPut: (event: MouseEvent<HTMLButtonElement>) => void
  onTake: (slot: number, event: MouseEvent<HTMLButtonElement>) => void
  register: (
    part: Target['part'],
    slot: number,
  ) => (node: HTMLButtonElement | null) => void
}) {
  const { t, i18n } = useTranslation()
  const headingId = useId()
  const countId = useId()
  const shown = isBlank(title)
    ? t('items.sort.view.untitled', {
        number: new Intl.NumberFormat(i18n.language).format(number),
      })
    : title
  return (
    <div
      role="group"
      className={styles.column}
      aria-labelledby={`${headingId} ${countId}`}
    >
      <div className={styles.head}>
        <h4 id={headingId} className={styles.title}>
          <PlainText text={shown} lang={lang || undefined} />
        </h4>
        <p id={countId} className={styles.count}>
          {t('items.sort.view.count', { count: slots.length })}
        </p>
      </div>
      <Button
        variant="secondary"
        disabled={!picked}
        ariaLabel={t('items.sort.view.targetFor', { title: shown })}
        onClick={onPut}
      >
        {t('items.sort.view.target')}
      </Button>
      <div className={styles.body}>
        {slots.length === 0 ? null : (
          <ul className={styles.words}>
            {slots.map((slot) => (
              <Word
                key={slot}
                text={words[slot]}
                lang={lang}
                onPress={(event) => onTake(slot, event)}
                buttonRef={register('placed', slot)}
              />
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

// The View of a sort item (web-item-sort R3): the words in one bank as native buttons, the
// columns as named groups with a count and "Put here", and "Start again". A press on a bank word
// picks it (a second press cancels, another word moves the pick), "Put here" puts it in the
// column, a press on a placed word takes it back. The state is local, by the slot of a word in
// the received list and the index of a column, and nothing is sent: it has no controlled mode
// until the answer issue (#538), so it ignores `answer`, `onAnswer`, `disabled` and `errors`.
// One hidden polite status says each action; the instruction line is static. Focus goes to a
// named control after every action, by a layout effect from a target computed at the press.
function SortView({ content, lang }: ViewProps<SortContent, unknown>) {
  const { t, i18n } = useTranslation()
  const shown = usable(content)
  const titles = shown?.titles ?? []
  const words = shown?.words ?? []
  const [seen, setSeen] = useState(words)
  const [seenTitles, setSeenTitles] = useState(titles)
  const [picked, setPicked] = useState<number | null>(null)
  const [placements, setPlacements] = useState<readonly Placement[]>([])
  const [status, setStatus] = useState('')
  const nodes = useRef(new Map<string, HTMLButtonElement>())
  const target = useRef<Target | null>(null)

  // State derived from props is settled during the render, as React advises: a changed list of
  // received words no longer names the same word by a slot, so the pick and the placements go; a
  // placement into a column the content no longer holds is dropped (a title edit or an added
  // column keeps the others).
  const unchanged = sameList(seen, words)
  if (!unchanged) {
    setSeen(words)
    setPicked(null)
    setPlacements([])
  }
  // The titles shrinking by one with the words unchanged is the removal of one column: the first
  // index whose title differs from the old ones (the last when none does). Its placements go and
  // the later columns' move down with their column. Any other change of the titles keeps the
  // placements by the index of the column.
  const removed =
    unchanged && titles.length === seenTitles.length - 1
      ? removedColumn(seenTitles, titles)
      : null
  if (!sameList(seenTitles, titles)) setSeenTitles(titles)
  let own = unchanged ? placements : []
  if (removed !== null) {
    own = own
      .filter((placement) => placement.column !== removed)
      .map((placement) =>
        placement.column > removed
          ? { ...placement, column: placement.column - 1 }
          : placement,
      )
    setPlacements(own)
  }
  const live = own.filter((placement) => placement.column < titles.length)
  if (unchanged && live.length !== own.length) setPlacements(live)
  const pick = unchanged ? picked : null

  // Focus goes to the control the press computed, once the DOM holds it; a control the content
  // no longer holds falls back to the first one that is left, never to `<body>`.
  useLayoutEffect(() => {
    const goal = target.current
    if (goal === null) return
    target.current = null
    const node =
      nodes.current.get(`${goal.part}-${goal.slot}`) ??
      nodes.current.values().next().value
    node?.focus(goal.pointer ? { preventScroll: true } : undefined)
  })

  if (shown === null) {
    return (
      <p className={styles.empty} lang={i18n.resolvedLanguage ?? i18n.language}>
        {t('items.editor.preview.empty')}
      </p>
    )
  }

  const format = new Intl.NumberFormat(i18n.language)
  const placedSlots = live.map((placement) => placement.slot)
  const bank = words
    .map((_, slot) => slot)
    .filter((s) => !placedSlots.includes(s))
  const slotsOf = (column: number) =>
    live
      .filter((placement) => placement.column === column)
      .map((placement) => placement.slot)
  const titleOf = (column: number) =>
    isBlank(titles[column])
      ? t('items.sort.view.untitled', { number: format.format(column + 1) })
      : titles[column]
  const countOf = (count: number) => t('items.sort.view.count', { count })
  const announce = (message: string) =>
    setStatus((before) => nextStatus(before, message))
  const register =
    (part: Target['part'], slot: number) =>
    (node: HTMLButtonElement | null) => {
      const key = `${part}-${slot}`
      if (node) nodes.current.set(key, node)
      else nodes.current.delete(key)
    }
  // A click with a detail above 0 comes from a pointer; a key press gives 0.
  const byPointer = (event: MouseEvent<HTMLButtonElement>) => event.detail > 0

  const choose = (slot: number) => {
    if (pick === slot) {
      setPicked(null)
      announce(t('items.sort.view.live.unselected', { word: words[slot] }))
      return
    }
    setPicked(slot)
    announce(t('items.sort.view.live.selected', { word: words[slot] }))
  }
  const put = (column: number, event: MouseEvent<HTMLButtonElement>) => {
    if (pick === null) return
    const at = bank.indexOf(pick)
    const next = bank[at + 1] ?? bank[at - 1]
    target.current =
      next === undefined
        ? { part: 'placed', slot: pick, pointer: byPointer(event) }
        : { part: 'bank', slot: next, pointer: byPointer(event) }
    setPlacements([...live, { slot: pick, column }])
    setPicked(null)
    const text = t('items.sort.view.live.placed', {
      word: words[pick],
      title: titleOf(column),
      count: countOf(slotsOf(column).length + 1),
    })
    announce(
      bank.length === 1
        ? `${text} ${t('items.sort.view.live.allPlaced')}`
        : text,
    )
  }
  const take = (
    column: number,
    slot: number,
    event: MouseEvent<HTMLButtonElement>,
  ) => {
    const inColumn = slotsOf(column)
    const at = inColumn.indexOf(slot)
    const near = inColumn[at + 1] ?? inColumn[at - 1]
    target.current = {
      part: near === undefined ? 'bank' : 'placed',
      slot: near === undefined ? slot : near,
      pointer: byPointer(event),
    }
    setPlacements(live.filter((placement) => placement.slot !== slot))
    announce(
      t('items.sort.view.live.taken', {
        word: words[slot],
        title: titleOf(column),
        count: countOf(inColumn.length - 1),
      }),
    )
  }
  const startAgain = (event: MouseEvent<HTMLButtonElement>) => {
    target.current = { part: 'bank', slot: 0, pointer: byPointer(event) }
    setPlacements([])
    setPicked(null)
    announce(t('items.sort.view.live.reset', { count: words.length }))
  }

  return (
    <div className={styles.view}>
      <p className={styles.hint}>{t('items.sort.view.hint')}</p>
      <div className={styles.bank}>
        <p className={styles.caption}>{t('items.sort.view.bankName')}</p>
        {bank.length === 0 ? (
          <p className={styles.bankEmpty}>{t('items.sort.view.bankEmpty')}</p>
        ) : (
          <ul
            className={`${styles.words} ${styles.bankWords}`}
            aria-label={t('items.sort.view.bankName')}
          >
            {bank.map((slot) => (
              <Word
                key={slot}
                text={words[slot]}
                lang={lang}
                pressed={pick === slot}
                onPress={() => choose(slot)}
                buttonRef={register('bank', slot)}
              />
            ))}
          </ul>
        )}
      </div>
      <div className={styles.columns}>
        {titles.map((title, column) => (
          <Column
            key={column}
            number={column + 1}
            title={title}
            lang={lang}
            words={words}
            slots={slotsOf(column)}
            picked={pick !== null}
            onPut={(event) => put(column, event)}
            onTake={(slot, event) => take(column, slot, event)}
            register={register}
          />
        ))}
      </div>
      <div className={styles.start}>
        <Button
          variant="quiet"
          disabled={live.length === 0}
          onClick={startAgain}
        >
          {t('items.sort.view.startAgain')}
        </Button>
      </div>
      <LiveStatus message={status} />
    </div>
  )
}

const SORT = catalogueRowOf('sort')

export const sortEntry: ItemTypeEntry<SortPayload, SortContent, unknown> = {
  code: SORT.code,
  names: SORT.names,
  icon: SORT.icon,
  // No valid payload exists before two columns have words: the Editor starts from the draft.
  initialPayload: () => null,
  draftPayload: () => ({
    columns: [
      { title: '', words: [] },
      { title: '', words: [] },
    ],
  }),
  outlineText,
  Editor: SortEditor,
  project,
  View: SortView,
}
