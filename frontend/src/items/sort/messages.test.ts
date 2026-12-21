import i18next from 'i18next'
import { beforeEach, expect, test } from 'vitest'
import '../../i18n'
import {
  sortErrors,
  sortMessages,
  titleMessage,
  wordsMessage,
  type Message,
  type Snapshot,
} from './messages'

// The check and the mapper over a snapshot (web-item-sort R2-S12 to R2-S17, R2-S19 to R2-S22).

const words = (n: number, prefix = 'w') =>
  Array.from({ length: n }, (_, i) => `${prefix}${i + 1}`)
const long = (n = 101) => 'x'.repeat(n)
let id = 0
const col = (title: string, ...list: string[]) => ({
  id: (id += 1),
  title,
  words: list,
})
const snap = (...columns: ReturnType<typeof col>[]): Snapshot => ({ columns })
const ok = (...list: string[]) => col('T' + Math.random(), ...list)

beforeEach(async () => {
  id = 0
  await i18next.changeLanguage('en')
})

const text = (m: Message | undefined, language = 'en'): string => {
  if (m === undefined) return ''
  const where =
    m.where === undefined
      ? {}
      : {
          where:
            m.where === 'here'
              ? i18next.t('items.sort.errors.words.whereHere', {
                  lng: language,
                })
              : i18next.t('items.sort.errors.words.where', {
                  lng: language,
                  number: m.where,
                }),
        }
  return i18next.t(m.key, { ...m.values, ...where, lng: language }) as string
}

test('[web-item-sort/R2-S12] A blank, too long or repeated title is flagged at its column by its code, the later one for a repeat', () => {
  const two = (a: string, b: string) =>
    sortErrors(snap(col(a, 'a', 'b'), col(b, 'c', 'd')))
  expect(two('', '   ')).toEqual({
    'payload.columns[0].title': ['REQUIRED'],
    'payload.columns[1].title': ['REQUIRED'],
  })
  expect(two('x'.repeat(100), 'y'.repeat(101))).toEqual({
    'payload.columns[1].title': ['TOO_LONG'],
  })
  expect(two('Animals', 'Animals')).toEqual({
    'payload.columns[1].title': ['INVALID_FORMAT'],
  })
  expect(two('Animals', 'animals')).toBeNull()
  expect(two('Animals', 'Animals ')).toBeNull()
  // a value with its own error is not compared
  expect(two('y'.repeat(101), 'y'.repeat(101))).toEqual({
    'payload.columns[0].title': ['TOO_LONG'],
    'payload.columns[1].title': ['TOO_LONG'],
  })
  // a title may equal a word
  expect(
    sortErrors(snap(col('Animals', 'a'), col('Fruit', 'Animals'))),
  ).toBeNull()
  // a title with its own error is not added to the set: the third repeats the first only
  expect(
    sortErrors(snap(col('A', 'a'), col('', 'b'), col('A', 'c'), col('', 'd'))),
  ).toEqual({
    'payload.columns[1].title': ['REQUIRED'],
    'payload.columns[2].title': ['INVALID_FORMAT'],
    'payload.columns[3].title': ['REQUIRED'],
  })
  // the length is that of String.length: a pair outside the BMP counts two units
  expect(two('😀'.repeat(51), 'B')).toEqual({
    'payload.columns[0].title': ['TOO_LONG'],
  })
})

test('[web-item-sort/R2-S13] The words of a column give one code by priority: no or a blank word, then too long, then a repeat', () => {
  const one = (...list: string[]) =>
    sortErrors(snap(col('A', ...list), col('B', 'x')))
  expect(one()).toEqual({ 'payload.columns[0].words': ['REQUIRED'] })
  expect(one('a', '', 'b')).toEqual({
    'payload.columns[0].words': ['REQUIRED'],
  })
  expect(one('a', ' \u2003')).toEqual({
    'payload.columns[0].words': ['REQUIRED'],
  })
  expect(one(...words(25))).toBeNull()
  expect(one(...words(26))).toEqual({
    'payload.columns[0].words': ['TOO_LONG'],
  })
  expect(one('a'.repeat(100), 'b'.repeat(101))).toEqual({
    'payload.columns[0].words': ['TOO_LONG'],
  })
  expect(one(long(), long(102))).toEqual({
    'payload.columns[0].words': ['TOO_LONG'],
  })
  // a priority: a blank word and 26 words give REQUIRED; a long word and a repeat give TOO_LONG
  expect(one(...words(25), '')).toEqual({
    'payload.columns[0].words': ['REQUIRED'],
  })
  expect(one('a', long(), 'a')).toEqual({
    'payload.columns[0].words': ['TOO_LONG'],
  })
  expect(sortErrors(snap(col('A', ...words(25)), col('B', 'x')))).toBeNull()
})

test('[web-item-sort/R2-S14] A repeat is flagged at the later occurrence across all columns, compared exactly', () => {
  const run = (...cols: [string, ...string[]][]) =>
    sortErrors(snap(...cols.map(([title, ...list]) => col(title, ...list))))
  const at = (n: number) => `payload.columns[${n}].words`
  expect(run(['A', 'cat', 'dog'], ['B', 'dog', 'bird'])).toEqual({
    [at(1)]: ['INVALID_FORMAT'],
  })
  expect(run(['A', 'cat', 'dog', 'cat'], ['B', 'x'])).toEqual({
    [at(0)]: ['INVALID_FORMAT'],
  })
  expect(run(['A', 'dog'], ['B', 'dog'], ['C', 'dog'])).toEqual({
    [at(1)]: ['INVALID_FORMAT'],
    [at(2)]: ['INVALID_FORMAT'],
  })
  // exact: case, yo, inner spaces and the title do not matter
  expect(run(['A', 'Cat', 'ё'], ['B', 'cat', 'е'])).toBeNull()
  expect(run(['A', 'ice cream'], ['B', 'ice  cream'])).toBeNull()
  expect(run(['A', 'cat'], ['B', 'x'])).toBeNull()
  // a word with its own error is not compared; the others still are
  expect(run(['A', 'cat'], ['B', long(), 'cat'])).toEqual({
    [at(1)]: ['TOO_LONG'],
  })
  expect(run(['A', long()], ['B', long()])).toEqual({
    [at(0)]: ['TOO_LONG'],
    [at(1)]: ['TOO_LONG'],
  })
})

test('[web-item-sort/R2-S14] The repeat line names the word and the column, "this column" for the same one, and reads a markup word as text', () => {
  const columns = snap(col('A', '<b>x</b>', '**a**'), col('B', '<b>x</b>'))
  const placed = sortMessages(
    { 'payload.columns[1].words': ['INVALID_FORMAT'] },
    columns,
  )
  const set = placed.words.get(columns.columns[1].id)!
  expect([...set]).toEqual(['repeat'])
  const message = wordsMessage('repeat', columns.columns, 1)
  expect(message.key).toBe('items.sort.errors.words.repeat_one')
  expect(message.values.word).toBe('<b>x</b>')
  expect(text(message)).toBe(
    '“<b>x</b>” is already in column 1. A word can be in one column only.',
  )
  // the same column
  const same = snap(col('A', 'cat', 'dog', 'cat'))
  expect(text(wordsMessage('repeat', same.columns, 0))).toBe(
    '“cat” is already in this column. A word can be in one column only.',
  )
  // a count with the first repeated word in reading order and the column of its first occurrence
  const two = snap(col('A', 'cat', 'dog'), col('B', 'dog', 'cat'))
  expect(text(wordsMessage('repeat', two.columns, 1))).toBe(
    '2\u00a0words are repeated, for example “dog” in column 1. A word can be in one column only.',
  )
  expect(text(wordsMessage('repeat', two.columns, 1), 'ru')).toBe(
    'Повторяются слова (2), например «dog» в столбце 1. Слово может быть только в одном столбце.',
  )
})

test('[web-item-sort/R2-S14] The repeat line is chosen by the count, not by the plural form: 21 in Russian is a count line', () => {
  const list = snap(
    col('A', ...words(21, 'a')),
    col('B', ...words(21, 'a'), 'z'),
  )
  const message = wordsMessage('repeat', list.columns, 1)
  expect(message.values.count).toBe(21)
  expect(message.key).toBe('items.sort.errors.words.repeat_other')
  expect(text(message, 'ru')).toBe(
    'Повторяются слова (21), например «a1» в столбце 1. Слово может быть только в одном столбце.',
  )
  expect(text(message, 'en')).toContain('21\u00a0words are repeated')
  for (const count of [31, 41, 5, 2]) {
    const many = snap(
      col('A', ...words(count, 'q')),
      col('B', ...words(count, 'q')),
    )
    expect(text(wordsMessage('repeat', many.columns, 1), 'ru')).toContain(
      `Повторяются слова (${count})`,
    )
  }
  const single = snap(col('A', 'cat'), col('B', 'cat'))
  expect(text(wordsMessage('repeat', single.columns, 1), 'ru')).toBe(
    'Слово «cat» уже есть в столбце 1. Слово может быть только в одном столбце.',
  )
})

test('[web-item-sort/R2-S13] The words lines read the snapshot: the count, the long words counted, the plural by the language', () => {
  const one = snap(col('A', long(), long(102)), col('B', 'x'))
  expect(text(wordsMessage('wordOver', one.columns, 0))).toBe(
    '2\u00a0words are longer than 100\u00a0characters. Shorten it.',
  )
  const single = snap(col('A', long(), 'a'))
  expect(text(wordsMessage('wordOver', single.columns, 0))).toBe(
    '1\u00a0word is longer than 100\u00a0characters. Shorten it.',
  )
  for (const [n, form] of [
    [1, 'слово'],
    [2, 'слова'],
    [5, 'слов'],
    [21, 'слово'],
  ] as const) {
    const many = snap(col('A', ...Array.from({ length: n }, () => long())))
    expect(text(wordsMessage('wordOver', many.columns, 0), 'ru')).toBe(
      `${n}\u00a0${form} длиннее 100\u00a0символов. Сократите его.`,
    )
  }
  expect(text(wordsMessage('required', one.columns, 0))).toBe(
    'Add at least one word.',
  )
  expect(text(wordsMessage('blank', one.columns, 0))).toBe(
    'A word is empty. Remove the empty line.',
  )
  expect(text(wordsMessage('tooMany', one.columns, 0))).toBe(
    'A column has at most 25\u00a0words. Remove the extra words.',
  )
})

test('[web-item-sort/R2-S15] The list-level codes: none, one, over ten columns and over 50 words', () => {
  const ten = (per: number[]) =>
    snap(...per.map((n, at) => col(`C${at}`, ...words(n, `c${at}-`))))
  const five = Array.from({ length: 10 }, () => 5)
  expect(sortErrors(ten(five))).toBeNull()
  expect(sortErrors(ten([...five.slice(0, 9), 6]))).toEqual({
    'payload.columns': ['TOO_LONG'],
  })
  // (c) a column with no word, the total 46: its own key only
  expect(sortErrors(ten([0, ...five.slice(1, 9), 6]))).toEqual({
    'payload.columns[0].words': ['REQUIRED'],
  })
  // (d) one column, (e) eleven columns, none
  expect(sortErrors(snap(ok('a')))).toEqual({
    'payload.columns': ['TOO_SHORT'],
  })
  expect(sortErrors(ten(Array.from({ length: 11 }, () => 1)))).toEqual({
    'payload.columns': ['TOO_LONG'],
  })
  expect(sortErrors(snap())).toEqual({ 'payload.columns': ['REQUIRED'] })
  // (f) a blank title and the total over 50 together
  const mixed = ten([...five.slice(0, 9), 6])
  mixed.columns[0].title = ''
  expect(sortErrors(mixed)).toEqual({
    'payload.columns[0].title': ['REQUIRED'],
    'payload.columns': ['TOO_LONG'],
  })
  // the messages
  const eleven = ten(Array.from({ length: 11 }, () => 1))
  expect(
    sortMessages({ 'payload.columns': ['TOO_LONG'] }, eleven).list.map((m) =>
      text(m),
    ),
  ).toEqual(['Use at most 10\u00a0columns.'])
  expect(
    sortMessages({ 'payload.columns': ['TOO_LONG'] }, ten(five)).list.map((m) =>
      text(m),
    ),
  ).toEqual(['Use at most 50\u00a0words in all columns.'])
  for (const code of ['REQUIRED', 'TOO_SHORT']) {
    expect(
      sortMessages({ 'payload.columns': [code] }, ten([1])).list.map((m) =>
        text(m),
      ),
    ).toEqual(['Add at least 2\u00a0columns.'])
  }
  expect(
    sortMessages({ 'payload.columns': ['INVALID_TYPE'] }, ten(five)).list,
  ).toEqual([{ key: 'fieldErrors.INVALID_TYPE', values: {} }])
})

test('[web-item-sort/R2-S16] One pass finds every fault, one title key and one words key per column at most', () => {
  const found = sortErrors(
    snap(col('', 'a'), col('B'), col('B', 'a', 'c'), col('D', long())),
  )
  expect(found).toEqual({
    'payload.columns[0].title': ['REQUIRED'],
    'payload.columns[1].words': ['REQUIRED'],
    'payload.columns[2].title': ['INVALID_FORMAT'],
    'payload.columns[2].words': ['INVALID_FORMAT'],
    'payload.columns[3].words': ['TOO_LONG'],
  })
  // the check and a 400 of the same keys read the same
  expect(sortErrors(snap(col('A', 'a'), col('B', 'b')))).toBeNull()
})

test('[web-item-sort/R2-S17] One key of a column with two causes places both lines under one flagged column', () => {
  const list = snap(col('A', ...words(25), long()), col('B', 'x'))
  expect(sortErrors(list)).toEqual({ 'payload.columns[0].words': ['TOO_LONG'] })
  const placed = sortMessages(
    { 'payload.columns[0].words': ['TOO_LONG'] },
    list,
  )
  expect([...placed.words.get(list.columns[0].id)!]).toEqual([
    'tooMany',
    'wordOver',
  ])
  expect(placed.wordsFixed.size).toBe(0)
  expect(placed.titleFixed.size).toBe(0)
})

test('[web-item-sort/R2-S19] A 400 is placed at the control of its path, by the snapshot', () => {
  const list = snap(
    col('A', 'a', long()),
    col('B', ...words(26)),
    col('C', 'a', 'c'),
  )
  const [a, b, c] = list.columns.map((each) => each.id)
  const place = (field: string, code: string) =>
    sortMessages({ [field]: [code] }, list)
  // title keys: by their code alone, whatever the snapshot titles hold
  for (const [code, line] of [
    ['REQUIRED', 'Enter a title for this column.'],
    ['TOO_LONG', 'The title is longer than 100\u00a0characters. Shorten it.'],
    ['INVALID_FORMAT', 'Another column has this title. Use a different title.'],
  ] as const) {
    const placed = place('payload.columns[0].title', code)
    expect(placed.titleCauses.size).toBe(0)
    expect(text(placed.titleFixed.get(a))).toBe(line)
  }
  expect(text(place('payload.columns[0]', 'REQUIRED').titleFixed.get(a))).toBe(
    i18next.t('fieldErrors.REQUIRED'),
  )
  // words keys the snapshot supports
  expect([
    ...place('payload.columns[1].words', 'TOO_LONG').words.get(b)!,
  ]).toEqual(['tooMany'])
  expect([
    ...place('payload.columns[0].words[1]', 'TOO_LONG').words.get(a)!,
  ]).toEqual(['wordOver'])
  expect([
    ...place('payload.columns[2].words[0]', 'INVALID_FORMAT').words.get(c)!,
  ]).toEqual(['repeat'])
  // keys whose cause the snapshot does not hold: the generic, one line, fixed
  for (const [field, code, id] of [
    ['payload.columns[1].words', 'REQUIRED', b],
    ['payload.columns[0].words[0]', 'REQUIRED', a],
    ['payload.columns[1].words[0]', 'INVALID_FORMAT', b],
    ['payload.columns[1].words', 'INVALID_TYPE', b],
  ] as const) {
    const placed = place(field, code)
    expect(placed.words.size).toBe(0)
    expect(placed.wordsFixed.get(id)).toEqual({
      key: `fieldErrors.${code}`,
      values: {},
    })
  }
  // the generic title and list codes
  expect(
    place('payload.columns[0].title', 'INVALID_TYPE').titleFixed.get(a),
  ).toEqual({ key: 'fieldErrors.INVALID_TYPE', values: {} })
  expect(titleMessage('TOO_SHORT')).toEqual({
    key: 'fieldErrors.TOO_SHORT',
    values: {},
  })
})

test('[web-item-sort/R2-S12] A title key the snapshot holds is a derived line, one it does not hold is a fixed one', () => {
  const list = snap(col('', 'a'), col('B', 'b'), col('B', 'c'))
  const placed = sortMessages(
    {
      'payload.columns[0].title': ['REQUIRED'],
      'payload.columns[1].title': ['REQUIRED'],
      'payload.columns[2].title': ['INVALID_FORMAT'],
    },
    list,
  )
  const [a, b, c] = list.columns.map((each) => each.id)
  expect(placed.titleCauses).toEqual(
    new Map([
      [a, 'REQUIRED'],
      [c, 'INVALID_FORMAT'],
    ]),
  )
  expect([...placed.titleFixed.keys()]).toEqual([b])
})

test('[web-item-sort/R2-S20] Several word keys of one column give one flagged column with the snapshot count', () => {
  const list = snap(col('A', 'a', long(), long(102)), col('B', 'x'))
  const placed = sortMessages(
    {
      'payload.columns[0].words[1]': ['TOO_LONG'],
      'payload.columns[0].words[2]': ['TOO_LONG'],
    },
    list,
  )
  expect([...placed.words.get(list.columns[0].id)!]).toEqual(['wordOver'])
  expect(text(wordsMessage('wordOver', list.columns, 0))).toBe(
    '2\u00a0words are longer than 100\u00a0characters. Shorten it.',
  )
})

test('[web-item-sort/R2-S21] A key the mapper cannot place gives no message', () => {
  const list = snap(col('A', 'dog'), col('B', 'dog'))
  const unplaceable: Record<string, string[]>[] = [
    { 'payload.columns[9].words': ['REQUIRED'] },
    { payload: ['UNKNOWN_FIELD'] },
    { payload: ['INVALID_FORMAT'] },
    { 'payload.columns[1].other': ['REQUIRED'] },
    { 'payload.columns[9].title': ['REQUIRED'] },
  ]
  for (const errors of unplaceable) {
    const placed = sortMessages(errors, list)
    expect(placed.titleCauses.size).toBe(0)
    expect(placed.titleFixed.size).toBe(0)
    expect(placed.words.size).toBe(0)
    expect(placed.wordsFixed.size).toBe(0)
    expect(placed.list).toEqual([])
  }
  // the check's keys and the same keys as a 400 read the same
  const keys = sortErrors(list)!
  expect(keys).toEqual({ 'payload.columns[1].words': ['INVALID_FORMAT'] })
  expect([...sortMessages(keys, list).words.get(list.columns[1].id)!]).toEqual([
    'repeat',
  ])
})

test('[web-item-sort/R2-S21] A words key at an index the snapshot lacks gives no message, whatever the column holds', () => {
  const list = snap(col('A', 'a', long(), 'c'), col('B', 'd'))
  const placed = sortMessages(
    { 'payload.columns[0].words[9]': ['TOO_LONG'] },
    list,
  )
  expect(placed.words.size).toBe(0)
  expect(placed.wordsFixed.size).toBe(0)
  expect(placed.list).toEqual([])
})

test('[web-item-sort/R2-S22] The ids of the Save press carry a message to its column after a move or a remove', () => {
  const list = snap(col('A', 'a'), col('B', 'b'), col('C', 'c'))
  const [a, b] = list.columns.map((each) => each.id)
  const placed = sortMessages(
    {
      'payload.columns[0].title': ['INVALID_FORMAT'],
      'payload.columns[1].words': ['REQUIRED'],
    },
    list,
  )
  // by id, not by the position the columns have now
  expect(placed.titleFixed.has(a)).toBe(true)
  expect(placed.wordsFixed.has(b)).toBe(true)
  expect(placed.titleFixed.size + placed.wordsFixed.size).toBe(2)
})
