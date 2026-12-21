import i18next from 'i18next'
import { afterEach, expect, test } from 'vitest'
import '../../i18n'
import en from '../../i18n/en.json'
import ru from '../../i18n/ru.json'

const NBSP = '\u00a0'

afterEach(async () => {
  await i18next.changeLanguage('en')
})

test('[web-item-sort/R2-S1] The word count joins the max and its noun by a no-break space and "of" by ordinary spaces', async () => {
  expect(en.items.sort.wordCount).toBe(
    `{{count, number}} of {{max, number}}${NBSP}words`,
  )
  expect(ru.items.sort.wordCount).toBe(
    `{{count, number}} из {{max, number}}${NBSP}слов`,
  )
  await i18next.changeLanguage('en')
  const text = i18next.t('items.sort.wordCount', { count: 2, max: 25 })
  expect(text).toBe(`2 of 25${NBSP}words`)
  expect(text.charCodeAt(1)).toBe(0x20)
  expect(text.charCodeAt(4)).toBe(0x20)
  expect(text.charCodeAt(7)).toBe(0xa0)
  await i18next.changeLanguage('ru')
  const ruText = i18next.t('items.sort.wordCount', { count: 2, max: 25 })
  expect(ruText).toBe(`2 из 25${NBSP}слов`)
  expect(ruText.charCodeAt(1)).toBe(0x20)
  expect(ruText.charCodeAt(4)).toBe(0x20)
  expect(ruText.charCodeAt(7)).toBe(0xa0)
})

test('[web-item-sort/R2-S1] The counters have ordinary spaces and no noun', async () => {
  await i18next.changeLanguage('en')
  expect(i18next.t('items.sort.columnCounter', { count: 2, max: 10 })).toBe(
    'Columns: 2 of 10',
  )
  expect(i18next.t('items.sort.totalCounter', { count: 5, max: 50 })).toBe(
    'Words in all columns: 5 of 50',
  )
  await i18next.changeLanguage('ru')
  expect(i18next.t('items.sort.columnCounter', { count: 2, max: 10 })).toBe(
    'Столбцов: 2 из 10',
  )
  expect(i18next.t('items.sort.totalCounter', { count: 5, max: 50 })).toBe(
    'Слов во всех столбцах: 5 из 50',
  )
})

test.each([
  [1, `1${NBSP}word is longer than 100${NBSP}characters. Shorten it.`],
  [2, `2${NBSP}words are longer than 100${NBSP}characters. Shorten it.`],
])(
  '[web-item-sort/R2-S13] The English word line for %i joins the count, the noun, the max and "characters" by U+00A0',
  async (count, text) => {
    await i18next.changeLanguage('en')
    expect(
      i18next.t('items.sort.errors.words.tooLongWord', { count, max: 100 }),
    ).toBe(text)
  },
)

test.each([
  [1, 'слово'],
  [2, 'слова'],
  [5, 'слов'],
  [21, 'слово'],
  [0, 'слов'],
])(
  '[web-item-sort/R2-S13] The Russian word line for %i uses the plural form %s',
  async (count, noun) => {
    await i18next.changeLanguage('ru')
    const text = i18next.t('items.sort.errors.words.tooLongWord', {
      count,
      max: 100,
    })
    expect(text).toBe(
      `${count}${NBSP}${noun} длиннее 100${NBSP}символов. Сократите его.`,
    )
    expect(text.charCodeAt(String(count).length)).toBe(0xa0)
  },
)

test.each([
  ['en', 1, `1${NBSP}word`],
  ['en', 3, `3${NBSP}words`],
  ['ru', 1, `1${NBSP}слово`],
  ['ru', 3, `3${NBSP}слова`],
  ['ru', 5, `5${NBSP}слов`],
  ['ru', 0, `0${NBSP}слов`],
])(
  '[web-item-sort/R3-S9] The view count in %s for %i joins the number and its noun by U+00A0',
  async (language, count, text) => {
    await i18next.changeLanguage(language)
    const result = i18next.t('items.sort.view.count', { count })
    expect(result).toBe(text)
    expect(result.charCodeAt(String(count).length)).toBe(0xa0)
  },
)

test('[web-item-sort/R2-S14] The repeat line names the word and the column, and the count form lists the count', async () => {
  const where = (number: number) =>
    i18next.t('items.sort.errors.words.where', { number })
  const repeat = (count: number, whereText: string) =>
    i18next.t('items.sort.errors.words.repeat', {
      count,
      word: 'dog',
      where: whereText,
    })
  await i18next.changeLanguage('en')
  expect(repeat(1, where(1))).toBe(
    '“dog” is already in column 1. A word can be in one column only.',
  )
  expect(repeat(2, i18next.t('items.sort.errors.words.whereHere'))).toBe(
    '2\u00a0words are repeated, for example “dog” in this column. A word can be in one column only.',
  )
  await i18next.changeLanguage('ru')
  expect(repeat(1, where(1))).toBe(
    'Слово «dog» уже есть в столбце 1. Слово может быть только в одном столбце.',
  )
  for (const count of [2, 5]) {
    expect(repeat(count, where(1))).toBe(
      `Повторяются слова (${count}), например «dog» в столбце 1. Слово может быть только в одном столбце.`,
    )
  }
})

test('[web-item-sort/R2-S15] The list-level limit lines join the number and its noun by U+00A0 only', async () => {
  const codeAfter = (text: string, number: string) =>
    text.charCodeAt(text.indexOf(number) + number.length)
  await i18next.changeLanguage('en')
  expect(
    codeAfter(i18next.t('items.sort.errors.columnsTooMany', { max: 10 }), '10'),
  ).toBe(0xa0)
  expect(
    codeAfter(i18next.t('items.sort.errors.totalTooMany', { max: 50 }), '50'),
  ).toBe(0xa0)
  await i18next.changeLanguage('ru')
  expect(
    codeAfter(i18next.t('items.sort.errors.columnsTooMany', { max: 10 }), '10'),
  ).toBe(0xa0)
  expect(
    codeAfter(i18next.t('items.sort.errors.totalTooMany', { max: 50 }), '50'),
  ).toBe(0xa0)
})

test.each([
  ['en', 1, `0 of 1${NBSP}word placed.`],
  ['en', 4, `0 of 4${NBSP}words placed.`],
  ['ru', 1, `0 из 1${NBSP}слова.`],
  ['ru', 21, `0 из 21${NBSP}слова.`],
  ['ru', 22, `0 из 22${NBSP}слов.`],
  ['ru', 5, `0 из 5${NBSP}слов.`],
])(
  '[web-item-sort/R3-S14] The reset line in %s for %i words takes the plural form of the total and joins it to the noun by U+00A0',
  async (lang, count, tail) => {
    await i18next.changeLanguage(lang)
    const text = i18next.t('items.sort.view.live.reset', { count })
    expect(text.endsWith(tail)).toBe(true)
  },
)
