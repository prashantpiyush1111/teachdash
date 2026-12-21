import { isBlank } from '../isBlank'
import {
  MAX_COLUMNS,
  MAX_TITLE_LENGTH,
  MAX_TOTAL_WORDS,
  MAX_WORD_LENGTH,
  MAX_WORDS_PER_COLUMN,
  MIN_COLUMNS,
} from './limits'

// The check and the messages of the sort Editor (web-item-sort R2): one mapper for the errors of
// the registered check and for a backend 400, built once, when the errors arrive, from the
// snapshot the Editor took when the Save was pressed (design.md decision 5).

// A column of the Editor at the Save press: its local id and the values it emits.
export type SnapshotColumn = {
  id: number
  title: string
  words: readonly string[]
}
export type Snapshot = { columns: readonly SnapshotColumn[] }

// A message by its bundle key. `where` is the column of a repeated word's first occurrence: its
// number (one-based), or `'here'` for the column of the line itself; the Editor turns it into the
// words "column 3" or "this column" (the number needs the language's formatter).
export type Message = {
  key: string
  values: Record<string, string | number>
  where?: 'here' | number
}

// The codes a title can have, one cause each: blank, over 100 units, equal to an earlier title.
export type TitleCode = 'REQUIRED' | 'TOO_LONG' | 'INVALID_FORMAT'

// The five things that can be wrong with the words of one column, in the order their lines stand:
// no word, a blank word (a state the backend refuses), over 25 words, a word over 100, a repeat.
export type WordsCause =
  'required' | 'blank' | 'tooMany' | 'wordOver' | 'repeat'
export const WORDS_ORDER: readonly WordsCause[] = [
  'required',
  'blank',
  'tooMany',
  'wordOver',
  'repeat',
]

const isOver = (value: string) => value.length > MAX_WORD_LENGTH

// A word that takes part in the repeat compare: not blank and not over the limit (a value with
// its own error is not compared and not added, as the backend skips it).
const compared = (word: string) => !isBlank(word) && !isOver(word)

// The titles with an error, by column position: blank, over 100, else equal (exactly) to an
// earlier title that has no error of its own.
export function titleCodes(
  columns: readonly { title: string }[],
): (TitleCode | undefined)[] {
  const seen = new Set<string>()
  return columns.map(({ title }) => {
    if (isBlank(title)) return 'REQUIRED'
    if (title.length > MAX_TITLE_LENGTH) return 'TOO_LONG'
    if (seen.has(title)) return 'INVALID_FORMAT'
    seen.add(title)
    return undefined
  })
}

// The repeats of the words, by column position: every word that stands later than an equal word
// of any column (reading order: column by column, word by word), with the first one of them and
// the column of its first occurrence.
export type Repeat = { count: number; word: string; first: number }
export function repeatsOf(
  columns: readonly { words: readonly string[] }[],
): (Repeat | undefined)[] {
  const firstAt = new Map<string, number>()
  return columns.map(({ words }, at) => {
    let count = 0
    let example: { word: string; first: number } | undefined
    for (const word of words) {
      if (!compared(word)) continue
      const first = firstAt.get(word)
      if (first === undefined) {
        firstAt.set(word, at)
        continue
      }
      count += 1
      example ??= { word, first }
    }
    return example === undefined ? undefined : { count, ...example }
  })
}

// The causes that hold for the words of each column, by position.
export function wordsCauses(
  columns: readonly { words: readonly string[] }[],
): Set<WordsCause>[] {
  const repeats = repeatsOf(columns)
  return columns.map(({ words }, at) => {
    const found = new Set<WordsCause>()
    if (words.length === 0) found.add('required')
    if (words.some((word) => isBlank(word))) found.add('blank')
    if (words.length > MAX_WORDS_PER_COLUMN) found.add('tooMany')
    if (words.some((word) => !isBlank(word) && isOver(word))) {
      found.add('wordOver')
    }
    if (repeats[at] !== undefined) found.add('repeat')
    return found
  })
}

// The code the backend gives for the words of a column: by priority, no or a blank word, then a
// count or a length, then a repeat. One key per column whatever the number of causes.
function wordsCode(causes: ReadonlySet<WordsCause>): string | undefined {
  if (causes.has('required') || causes.has('blank')) return 'REQUIRED'
  if (causes.has('tooMany') || causes.has('wordOver')) return 'TOO_LONG'
  if (causes.has('repeat')) return 'INVALID_FORMAT'
  return undefined
}

// Whether the word at this place has an equal word before it, in reading order.
function repeatedAt(snapshot: Snapshot, at: number, wordAt: number): boolean {
  const word = snapshot.columns[at].words[wordAt]
  if (!compared(word)) return false
  return snapshot.columns.some((column, index) => {
    if (index > at) return false
    const until = index === at ? wordAt : column.words.length
    return column.words.slice(0, until).includes(word)
  })
}

const wordsOver = (words: readonly string[]) =>
  words.filter((word) => !isBlank(word) && isOver(word)).length

const sumWords = (columns: readonly { words: readonly string[] }[]) =>
  columns.reduce((sum, column) => sum + column.words.length, 0)

// The codes the registered check finds in the payload Save would send, under the paths the
// backend uses: per column at most one `payload.columns[i].title` (`REQUIRED`, `TOO_LONG`,
// `INVALID_FORMAT`) and one `payload.columns[i].words` (`REQUIRED`, `TOO_LONG`, `INVALID_FORMAT`
// by priority); `payload.columns` `REQUIRED` for none, `TOO_SHORT` for one, `TOO_LONG` for more
// than 10 or more than 50 words in all. All keys come out of one pass, where the backend
// answers in stages. `null` when nothing is found.
export function sortErrors(
  snapshot: Snapshot,
): Record<string, string[]> | null {
  const found: Record<string, string[]> = {}
  const titles = titleCodes(snapshot.columns)
  const causes = wordsCauses(snapshot.columns)
  snapshot.columns.forEach((_, at) => {
    const title = titles[at]
    if (title !== undefined) found[`payload.columns[${at}].title`] = [title]
    const code = wordsCode(causes[at])
    if (code !== undefined) found[`payload.columns[${at}].words`] = [code]
  })
  const count = snapshot.columns.length
  if (count === 0) found['payload.columns'] = ['REQUIRED']
  else if (count < MIN_COLUMNS) found['payload.columns'] = ['TOO_SHORT']
  else if (
    count > MAX_COLUMNS ||
    sumWords(snapshot.columns) > MAX_TOTAL_WORDS
  ) {
    found['payload.columns'] = ['TOO_LONG']
  }
  return Object.keys(found).length > 0 ? found : null
}

const generic = (code: string): Message => ({
  key: `fieldErrors.${code}`,
  values: {},
})

const TITLE = 'items.sort.errors.title.'
const WORDS = 'items.sort.errors.words.'

// The line of a title code: its own text for the three codes the Editor knows, else the generic.
export function titleMessage(code: string): Message {
  if (code === 'REQUIRED') return { key: `${TITLE}REQUIRED`, values: {} }
  if (code === 'TOO_LONG') {
    return { key: `${TITLE}TOO_LONG`, values: { max: MAX_TITLE_LENGTH } }
  }
  if (code === 'INVALID_FORMAT') {
    return { key: `${TITLE}INVALID_FORMAT`, values: {} }
  }
  return generic(code)
}

// The text of a words cause for these columns (the current ones, the Editor calls it on each
// render). The repeat line is chosen by `count === 1`, never by the plural form of the language
// (Russian gives 21 the form of 1).
export function wordsMessage(
  cause: WordsCause,
  columns: readonly { words: readonly string[] }[],
  at: number,
): Message {
  if (cause === 'required') return { key: `${WORDS}REQUIRED`, values: {} }
  if (cause === 'blank') return { key: `${WORDS}blank`, values: {} }
  if (cause === 'tooMany') {
    return { key: `${WORDS}TOO_LONG`, values: { max: MAX_WORDS_PER_COLUMN } }
  }
  if (cause === 'wordOver') {
    return {
      key: `${WORDS}tooLongWord`,
      values: { count: wordsOver(columns[at].words), max: MAX_WORD_LENGTH },
    }
  }
  const repeat = repeatsOf(columns)[at]
  if (repeat === undefined) return generic('INVALID_FORMAT')
  return {
    key: repeat.count === 1 ? `${WORDS}repeat_one` : `${WORDS}repeat_other`,
    values: { count: repeat.count, word: repeat.word },
    where: repeat.first === at ? 'here' : repeat.first + 1,
  }
}

// What the errors place. `titleCauses` the titles whose line the check derives (by column id,
// followed live while the title shows it); `titleFixed` a title line that stays until the next
// Save (a code whose cause the snapshot does not hold, a generic code); `words` the causes of a
// column whose lines are derived from the snapshot and followed live; `wordsFixed` the one line
// under a text area that stays; `list` the lines under the "Add column" row (no mark).
export type Placed = {
  titleCauses: Map<number, TitleCode>
  titleFixed: Map<number, Message>
  words: Map<number, Set<WordsCause>>
  wordsFixed: Map<number, Message>
  list: Message[]
}

// A path of the backend: "payload.columns", "payload.columns[2]", "….[2].title", "….[2].words"
// and "….[2].words[1]". The bare `payload` and any other path are not placed.
const COLUMNS =
  /^payload\.columns(?:\[(\d+)\](?:\.(title|words)(?:\[(\d+)\])?)?)?$/

// The causes a words code stands for, in the sense of the check.
const CAUSES_OF_CODE: Record<string, readonly WordsCause[]> = {
  REQUIRED: ['required', 'blank'],
  TOO_LONG: ['tooMany', 'wordOver'],
  INVALID_FORMAT: ['repeat'],
}

// The codes a control shows first: the ones the Editor has a text for.
const OWN_CODES = ['REQUIRED', 'TOO_SHORT', 'TOO_LONG', 'INVALID_FORMAT']
const firstCode = (codes: readonly string[]): string | undefined =>
  OWN_CODES.find((code) => codes.includes(code)) ?? codes[0]

function listMessage(code: string, snapshot: Snapshot): Message {
  if (code === 'REQUIRED' || code === 'TOO_SHORT') {
    return {
      key: 'items.sort.errors.columnsTooFew',
      values: { min: MIN_COLUMNS },
    }
  }
  if (code === 'TOO_LONG') {
    return snapshot.columns.length > MAX_COLUMNS
      ? {
          key: 'items.sort.errors.columnsTooMany',
          values: { max: MAX_COLUMNS },
        }
      : {
          key: 'items.sort.errors.totalTooMany',
          values: { max: MAX_TOTAL_WORDS },
        }
  }
  return generic(code)
}

function addOnce(list: Message[], message: Message) {
  if (!list.some((other) => other.key === message.key)) list.push(message)
}

// The messages for `errors` (backend paths to codes) against `snapshot`. It reads nothing else
// (R2-S21). A key it cannot place (a column the snapshot does not have, an unknown field, the
// bare `payload`) gives no message, so the footer banner says it. A words key whose code the
// snapshot holds (at the column or at one of its words) shows every cause the snapshot holds for
// that column, one line each; a code whose cause the snapshot does not hold shows
// `fieldErrors.<code>`, one line that stays until the next Save. A title key is placed by its
// code alone.
export function sortMessages(
  errors: Readonly<Record<string, readonly string[]>>,
  snapshot: Snapshot,
): Placed {
  const placed: Placed = {
    titleCauses: new Map(),
    titleFixed: new Map(),
    words: new Map(),
    wordsFixed: new Map(),
    list: [],
  }
  const held = wordsCauses(snapshot.columns)
  const titles = titleCodes(snapshot.columns)
  const columnLevel = new Map<number, Message>()
  for (const [path, codes] of Object.entries(errors)) {
    const code = firstCode(codes)
    if (code === undefined) continue
    const match = COLUMNS.exec(path)
    if (!match) continue
    const [, at, field, wordAt] = match
    if (at === undefined) {
      for (const each of codes)
        addOnce(placed.list, listMessage(each, snapshot))
      continue
    }
    const column = snapshot.columns[Number(at)]
    if (column === undefined) continue
    if (field === undefined) {
      columnLevel.set(column.id, generic(code))
    } else if (field === 'title') {
      if (
        wordAt === undefined &&
        (code === 'REQUIRED' ||
          code === 'TOO_LONG' ||
          code === 'INVALID_FORMAT')
      ) {
        if (titles[Number(at)] === code) placed.titleCauses.set(column.id, code)
        else placed.titleFixed.set(column.id, titleMessage(code))
      } else placed.titleFixed.set(column.id, generic(code))
    } else {
      const own = held[Number(at)]
      const word =
        wordAt === undefined ? undefined : column.words[Number(wordAt)]
      // an index the snapshot lacks gives no message (the count rule gives the banner)
      if (wordAt !== undefined && word === undefined) continue
      // the cause of this key in the snapshot: at the column, or at the word the key names
      const holds = (CAUSES_OF_CODE[code] ?? []).some(
        (cause) =>
          own.has(cause) &&
          (word === undefined ||
            (cause === 'blank' && isBlank(word)) ||
            (cause === 'wordOver' && isOver(word)) ||
            (cause === 'repeat' &&
              repeatedAt(snapshot, Number(at), Number(wordAt)))),
      )
      if (holds) {
        const set = placed.words.get(column.id) ?? new Set<WordsCause>()
        for (const cause of own) set.add(cause)
        placed.words.set(column.id, set)
      } else placed.wordsFixed.set(column.id, generic(code))
    }
  }
  for (const [id, message] of columnLevel) {
    if (!placed.titleCauses.has(id) && !placed.titleFixed.has(id)) {
      placed.titleFixed.set(id, message)
    }
  }
  return placed
}
