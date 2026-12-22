import i18next from 'i18next'
import { afterEach, expect, test } from 'vitest'
import '../../i18n'
import en from '../../i18n/en.json'
import ru from '../../i18n/ru.json'

const NBSP = '\u00a0'

afterEach(async () => {
  await i18next.changeLanguage('en')
})

const limits = { count: 2, max: 25, answer: 100, text: 500 }

test('[web-item-word-box/R2-S1] The limits line joins each number and its noun by U+00A0 and "of" by ordinary spaces', async () => {
  expect(en.items.wordBox.limits).toBe(
    `Gaps: {{count, number}} of {{max, number}}. An answer is up to {{answer, number}}${NBSP}characters. Text between gaps: up to {{text, number}}${NBSP}characters.`,
  )
  expect(ru.items.wordBox.limits).toBe(
    `Пропусков: {{count, number}} из {{max, number}}. Ответ не длиннее {{answer, number}}${NBSP}символов. Текст между пропусками: не больше {{text, number}}${NBSP}символов.`,
  )
  await i18next.changeLanguage('en')
  const text = i18next.t('items.wordBox.limits', limits)
  expect(text).toBe(
    `Gaps: 2 of 25. An answer is up to 100${NBSP}characters. Text between gaps: up to 500${NBSP}characters.`,
  )
  expect(text.charCodeAt('Gaps: 2'.length)).toBe(0x20)
  expect(text.charCodeAt(text.indexOf('100') + 3)).toBe(0xa0)
  expect(text.charCodeAt(text.indexOf('500') + 3)).toBe(0xa0)
  await i18next.changeLanguage('ru')
  const ruText = i18next.t('items.wordBox.limits', limits)
  expect(ruText).toBe(
    `Пропусков: 2 из 25. Ответ не длиннее 100${NBSP}символов. Текст между пропусками: не больше 500${NBSP}символов.`,
  )
  expect(ruText.charCodeAt(ruText.indexOf('100') + 3)).toBe(0xa0)
  expect(ruText.charCodeAt(ruText.indexOf('500') + 3)).toBe(0xa0)
  expect(ruText.charCodeAt('Пропусков: 2'.length)).toBe(0x20)
})

test.each([
  ['en', 0, `0 of 10${NBSP}extra words`],
  ['en', 11, `11 of 10${NBSP}extra words`],
  ['ru', 1, `1 из 10${NBSP}лишних слов`],
  ['ru', 11, `11 из 10${NBSP}лишних слов`],
])(
  '[web-item-word-box/R2-S1] The count line in %s for %i joins the max and "extra words" by U+00A0',
  async (language, count, text) => {
    await i18next.changeLanguage(language)
    const result = i18next.t('items.wordBox.extraCount', { count, max: 10 })
    expect(result).toBe(text)
    const at = result.indexOf('10') + 2
    expect(result.charCodeAt(at)).toBe(0xa0)
    expect(result.charCodeAt(String(count).length)).toBe(0x20)
  },
)

test.each([['en'], ['ru']])(
  '[web-item-word-box/R2-S3] The numbers of the limits and the count line go through Intl.NumberFormat in %s',
  async (language) => {
    await i18next.changeLanguage(language)
    const format = new Intl.NumberFormat(language)
    const limitsText = i18next.t('items.wordBox.limits', {
      count: 1234,
      max: 25,
      answer: 100,
      text: 12345,
    })
    expect(limitsText).toContain(format.format(1234))
    expect(limitsText).toContain(format.format(12345))
    const countText = i18next.t('items.wordBox.extraCount', {
      count: 12345,
      max: 10,
    })
    expect(countText).toContain(format.format(12345))
  },
)

test.each([
  [1, `1${NBSP}extra word is longer than 100${NBSP}characters. Shorten it.`],
  [2, `2${NBSP}extra words are longer than 100${NBSP}characters. Shorten it.`],
])(
  '[web-item-word-box/R2-S16] The English line for %i overlong extra words joins the count, the noun and the max by U+00A0',
  async (count, text) => {
    await i18next.changeLanguage('en')
    const result = i18next.t('items.wordBox.errors.extraTooLong', {
      count,
      max: 100,
    })
    expect(result).toBe(text)
    expect(result.charCodeAt(String(count).length)).toBe(0xa0)
  },
)

test.each([
  [1, 'лишнее слово'],
  [2, 'лишних слова'],
  [5, 'лишних слов'],
  [21, 'лишнее слово'],
  [0, 'лишних слов'],
])(
  '[web-item-word-box/R2-S16] The Russian line for %i overlong extra words uses the plural form %s',
  async (count, noun) => {
    await i18next.changeLanguage('ru')
    const result = i18next.t('items.wordBox.errors.extraTooLong', {
      count,
      max: 100,
    })
    expect(result.startsWith(`${count}${NBSP}${noun} длиннее 100${NBSP}`)).toBe(
      true,
    )
    expect(result.charCodeAt(String(count).length)).toBe(0xa0)
    expect(result.includes(`100${NBSP}символов`)).toBe(true)
  },
)

test('[web-item-word-box/R2-S10] The repeat and the equals-answer lines name one word, or a count with an example', async () => {
  await i18next.changeLanguage('en')
  expect(i18next.t('items.wordBox.errors.extraRepeatOne', { word: 'go' })).toBe(
    '“go” is listed twice in the extra words. List each word once.',
  )
  expect(
    i18next.t('items.wordBox.errors.extraRepeat', { count: 2, word: 'go' }),
  ).toBe(
    `2${NBSP}extra words are listed twice, for example “go”. List each word once.`,
  )
  expect(
    i18next.t('items.wordBox.errors.extraIsAnswerOne', {
      word: 'go',
      number: 2,
    }),
  ).toBe('“go” is the answer in gap 2. Remove it from the extra words.')
  expect(
    i18next.t('items.wordBox.errors.extraIsAnswer', {
      count: 3,
      word: 'go',
      number: 2,
    }),
  ).toBe(
    `3${NBSP}extra words are answers of gaps, for example “go” in gap 2. Remove them.`,
  )
  await i18next.changeLanguage('ru')
  expect(i18next.t('items.wordBox.errors.extraRepeatOne', { word: 'go' })).toBe(
    'Слово «go» указано в лишних словах дважды. Укажите каждое слово один раз.',
  )
  for (const count of [2, 5, 21]) {
    const text = i18next.t('items.wordBox.errors.extraRepeat', {
      count,
      word: 'go',
    })
    expect(text).toBe(
      `Лишних слов, указанных дважды: ${count}, например «go». Укажите каждое слово один раз.`,
    )
  }
  expect(
    i18next.t('items.wordBox.errors.extraIsAnswer', {
      count: 21,
      word: 'go',
      number: 1,
    }),
  ).toBe(
    'Лишних слов, которые уже стоят ответами: 21, например «go» в пропуске 1. Уберите их из лишних слов.',
  )
  expect(
    i18next.t('items.wordBox.errors.extraIsAnswer', {
      count: 2,
      word: 'go',
      number: 1,
    }),
  ).toBe(
    'Лишних слов, которые уже стоят ответами: 2, например «go» в пропуске 1. Уберите их из лишних слов.',
  )
})

test('[web-item-word-box/R3-S9] The status texts exist in both languages with the gap number and the counts through the number format', async () => {
  await i18next.changeLanguage('en')
  expect(
    i18next.t('items.wordBox.view.live.placed', {
      word: 'cat',
      number: 1,
      filled: 1,
      total: 2,
    }),
  ).toBe('“cat” put in gap 1. Gaps filled: 1 of 2.')
  expect(i18next.t('items.wordBox.view.live.selectFirst')).toBe(
    'Select a word first.',
  )
  expect(i18next.t('items.wordBox.view.gapFilledPrefix', { number: 2 })).toBe(
    'Gap 2: ',
  )
  await i18next.changeLanguage('ru')
  expect(
    i18next.t('items.wordBox.view.live.placed', {
      word: 'кот',
      number: 1,
      filled: 1,
      total: 2,
    }),
  ).toBe('Слово «кот» вписано в пропуск 1. Заполнено пропусков: 1 из 2.')
  expect(i18next.t('items.wordBox.view.live.selectFirst')).toBe(
    'Сначала выберите слово.',
  )
  expect(i18next.t('items.wordBox.view.gapFilledPrefix', { number: 2 })).toBe(
    'Пропуск 2: ',
  )
})
