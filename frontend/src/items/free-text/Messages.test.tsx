import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import i18next from 'i18next'
import { useState } from 'react'
import { afterEach, beforeEach, expect, test } from 'vitest'
import '../../i18n'
import fieldStyles from '../../ui/Field.module.css'
import en from '../../i18n/en.json'
import ru from '../../i18n/ru.json'
import { freeTextEntry, type FreeTextContent } from './entry'

// The marked text area, its messages and the error counter of the free-text View
// (web-item-free-text R5-S5 to R5-S7 and R5-S11), given `errors` as the answer frame gives them.

beforeEach(async () => {
  await i18next.changeLanguage('en')
})

afterEach(async () => {
  cleanup()
  await i18next.changeLanguage('en')
})

const View = freeTextEntry.View
type Errors = Readonly<Record<number, readonly string[]>>

const area = () =>
  screen.getByRole('textbox', { name: /Your answer|Ваш ответ/ })
const described = () =>
  (area().getAttribute('aria-describedby') ?? '')
    .split(' ')
    .filter(Boolean)
    .map((id) => document.getElementById(id)?.textContent)
    .join(' | ')
// The counter paragraph in the description (the first of its parts): tabular figures are the
// `limits` class of the shared field styles.
const counterClass = () =>
  document.getElementById(
    (area().getAttribute('aria-describedby') ?? '').split(' ')[0],
  )!.className
const marked = () => area().getAttribute('aria-invalid') === 'true'

const LIMITS: FreeTextContent = {
  prompt: 'Describe.',
  minLength: 50,
  maxLength: 500,
}
const SMALL: FreeTextContent = {
  prompt: 'Describe.',
  minLength: 5,
  maxLength: 10,
}
const NO_MAX: FreeTextContent = { prompt: 'Describe.', minLength: 50 }

// The frame's part: it holds the answer and the `errors` value and gives both to the View.
function Harness({
  content,
  start,
  errors,
}: {
  content: FreeTextContent
  start: string
  errors: unknown
}) {
  const [answer, setAnswer] = useState<unknown>(start)
  return (
    <View
      content={content}
      lang="en"
      answer={answer}
      onAnswer={setAnswer}
      errors={errors as Errors}
    />
  )
}

test.each([
  {
    ui: 'en',
    text: 'x'.repeat(12),
    short: '12 of 500, 38 more needed',
    muted: '12 of 500, at least 50',
  },
  {
    ui: 'ru',
    text: 'x'.repeat(12),
    short: '12 из 500, не хватает: 38',
    muted: '12 из 500, не меньше 50',
  },
])(
  '[web-item-free-text/R5-S6] A text under the minimum is marked with the error counter after the press, UI language $ui',
  async ({ ui, text, short, muted }) => {
    // given a text under the minimum, typed with no error yet
    await i18next.changeLanguage(ui)
    const view = render(
      <Harness content={LIMITS} start={text} errors={undefined} />,
    )

    // then nothing is an error while typing
    expect(marked()).toBe(false)
    expect(described()).toBe(muted)

    // when the frame gives TOO_SHORT after the press
    view.rerender(
      <Harness content={LIMITS} start={text} errors={{ 0: ['TOO_SHORT'] }} />,
    )

    // then the counter slot is the error counter and the text area is marked
    expect(marked()).toBe(true)
    expect(described()).toBe(short)
    expect(counterClass()).toContain(fieldStyles.limits)
    expect(screen.queryByRole('alert')).toBeNull()

    // and at 60 characters the muted counter is back at once
    fireEvent.change(area(), { target: { value: 'x'.repeat(60) } })
    expect(marked()).toBe(false)
    expect(described()).toBe(
      ui === 'en' ? '60 of 500, at least 50' : '60 из 500, не меньше 50',
    )
  },
)

test.each([
  {
    ui: 'en',
    text: 'x'.repeat(12),
    expected: '12\u00a0characters, 38 more needed',
  },
  {
    ui: 'ru',
    text: 'x'.repeat(12),
    expected: '12\u00a0символов, не хватает: 38',
  },
])(
  '[web-item-free-text/R5-S6] With no maximum stored the error counter names no cap, UI language $ui',
  async ({ ui, text, expected }) => {
    await i18next.changeLanguage(ui)
    render(
      <Harness content={NO_MAX} start={text} errors={{ 0: ['TOO_SHORT'] }} />,
    )
    expect(marked()).toBe(true)
    expect(described()).toBe(expected)
    expect(counterClass()).toContain(fieldStyles.limits)
  },
)

test('[web-item-free-text/R5-S6] Over the maximum the live over counter stands, and a blank text over it keeps it under the message', () => {
  // given 11 characters over the maximum of 10, then 11 spaces with REQUIRED
  const view = render(
    <Harness content={SMALL} start={'x'.repeat(11)} errors={undefined} />,
  )
  expect(marked()).toBe(true)
  expect(described()).toBe('11 of 10, 1 too many')
  view.rerender(
    <Harness
      content={SMALL}
      start={' '.repeat(11)}
      errors={{ 0: ['REQUIRED'] }}
    />,
  )

  // then the over counter stays and "Enter your answer." stands under it
  expect(described()).toBe('11 of 10, 1 too many | Enter your answer.')
  expect(marked()).toBe(true)

  // and one more space keeps the over counter and clears the message
  fireEvent.change(area(), { target: { value: ' '.repeat(12) } })
  expect(described()).toBe('12 of 10, 2 too many')
  expect(marked()).toBe(true)
})

test.each([
  {
    ui: 'en',
    code: 'REQUIRED',
    start: '',
    message: 'Enter your answer.',
    muted: '0 of 500, at least 50',
  },
  {
    ui: 'ru',
    code: 'REQUIRED',
    start: '',
    message: 'Введите ответ.',
    muted: '0 из 500, не меньше 50',
  },
  {
    ui: 'en',
    code: 'INVALID_FORMAT',
    start: 'abc\u0000'.repeat(20),
    message:
      'The text has a hidden character that cannot be sent. Delete the pasted part and type it again.',
    muted: '80 of 500, at least 50',
  },
  {
    ui: 'ru',
    code: 'INVALID_FORMAT',
    start: 'abc\u0000'.repeat(20),
    message:
      'В тексте есть скрытый символ, который нельзя отправить. Удалите вставленный фрагмент и введите его заново.',
    muted: '80 из 500, не меньше 50',
  },
])(
  '[web-item-free-text/R5-S5] $code marks the text area with the muted counter and a message, UI language $ui',
  async ({ ui, code, start, message, muted }) => {
    // given the frame's errors for a refused press
    await i18next.changeLanguage(ui)
    render(<Harness content={LIMITS} start={start} errors={{ 0: [code] }} />)

    // then the text area is marked, described by the counter and the message
    expect(marked()).toBe(true)
    expect(described()).toBe(`${muted} | ${message}`)

    // and the message is no alert, with the alert icon beside it
    expect(screen.queryByRole('alert')).toBeNull()
    const note = screen.getByText(message)
    expect(note.querySelector('svg')).not.toBeNull()
    expect(area().getAttribute('aria-describedby')).toContain(note.id)
    expect(area().getAttribute('aria-label')).toBeNull()
    expect(
      screen.getByRole('textbox', {
        name: ui === 'en' ? 'Your answer' : 'Ваш ответ',
      }),
    ).toBe(area())
  },
)

const EDIT_CASES = [
  { code: 'TOO_SHORT', start: 'x'.repeat(12), content: LIMITS },
  { code: 'REQUIRED', start: '', content: LIMITS },
  { code: 'INVALID_FORMAT', start: 'x\u0000'.repeat(30), content: LIMITS },
  { code: 'REQUIRED', start: ' '.repeat(11), content: SMALL },
]
const WORDS = {
  en: {
    TOO_SHORT: 'more needed',
    REQUIRED: 'Enter your answer.',
    INVALID_FORMAT: 'hidden character',
  },
  ru: {
    TOO_SHORT: 'не хватает',
    REQUIRED: 'Введите ответ.',
    INVALID_FORMAT: 'скрытый символ',
  },
} as const

test.each(
  (['en', 'ru'] as const).flatMap((ui) =>
    EDIT_CASES.map((row) => ({ ...row, ui })),
  ),
)(
  '[web-item-free-text/R5-S7] An edit clears the mark of $code and a new errors value marks again, UI language $ui',
  async ({ code, start, content, ui }) => {
    await i18next.changeLanguage(ui)
    const word = WORDS[ui][code as keyof (typeof WORDS)['en']]
    // given the marked View
    const errors = { 0: [code] }
    const view = render(
      <Harness content={content} start={start} errors={errors} />,
    )
    expect(described()).toContain(word)

    // when the student types a character
    fireEvent.change(area(), { target: { value: `${start}y` } })

    // then there is no message, no `aria-invalid` (but the live over mark) and the muted counter
    expect(screen.queryByText(WORDS[ui].REQUIRED)).toBeNull()
    expect(screen.queryByText(new RegExp(WORDS[ui].INVALID_FORMAT))).toBeNull()
    expect(described()).not.toContain(WORDS[ui].TOO_SHORT)
    if (content === SMALL) expect(marked()).toBe(true)
    else expect(marked()).toBe(false)

    // and a new errors object with the same code marks it again, in the same render
    view.rerender(
      <Harness content={content} start={start} errors={{ 0: [code] }} />,
    )
    expect(described()).toContain(word)
    expect(marked()).toBe(true)
  },
)

test.each([
  ['no key 0', { 1: ['REQUIRED'] }],
  ['an unknown code', { 0: ['NOPE'] }],
  ['a value that is not an array', { 0: 'REQUIRED' }],
  ['null', null],
  ['a string', 'REQUIRED'],
  ['TOO_LONG under the maximum', { 0: ['TOO_LONG'] }],
])(
  '[web-item-free-text/R5-S7] %s marks nothing and never throws',
  (_name, errors) => {
    render(<Harness content={LIMITS} start={'x'.repeat(12)} errors={errors} />)
    expect(marked()).toBe(false)
    expect(described()).toBe('12 of 500, at least 50')
  },
)

test('[web-item-free-text/R5-S7] The same errors object keeps the mark hidden after an edit', () => {
  // the record of the edit is reset by a new errors value: the same object keeps it hidden
  const errors = { 0: ['REQUIRED'] }
  const view = render(<Harness content={LIMITS} start="" errors={errors} />)
  fireEvent.change(area(), { target: { value: 'a' } })
  view.rerender(<Harness content={LIMITS} start="" errors={errors} />)
  expect(marked()).toBe(false)
})

test.each([
  {
    ui: 'en',
    bundle: en,
    required: 'Enter your answer.',
    hidden:
      'The text has a hidden character that cannot be sent. Delete the pasted part and type it again.',
    short: '{{n, number}} of {{max, number}}, {{short, number}} more needed',
    forms: {
      one: '{{count, number}}\u00a0character, {{short, number}} more needed',
      other: '{{count, number}}\u00a0characters, {{short, number}} more needed',
    },
  },
  {
    ui: 'ru',
    bundle: ru,
    required: 'Введите ответ.',
    hidden:
      'В тексте есть скрытый символ, который нельзя отправить. Удалите вставленный фрагмент и введите его заново.',
    short: '{{n, number}} из {{max, number}}, не хватает: {{short, number}}',
    forms: {
      one: '{{count, number}}\u00a0символ, не хватает: {{short, number}}',
      few: '{{count, number}}\u00a0символа, не хватает: {{short, number}}',
      many: '{{count, number}}\u00a0символов, не хватает: {{short, number}}',
      other: '{{count, number}}\u00a0символа, не хватает: {{short, number}}',
    },
  },
])(
  '[web-item-free-text/R5-S11] The new strings exist in $ui',
  ({ bundle, required, hidden, short, forms }) => {
    // when the keys are read, then they are the specified texts
    const freeText = bundle.items.freeText as unknown as Record<
      string,
      Record<string, string>
    >
    expect(freeText.answerErrors.REQUIRED).toBe(required)
    expect(freeText.answerErrors.INVALID_FORMAT).toBe(hidden)
    expect(freeText.counter.short).toBe(short)
    for (const [form, text] of Object.entries(forms)) {
      expect(freeText.counter[`shortNoMax_${form}`]).toBe(text)
    }
    expect(
      Object.keys(freeText.counter)
        .filter((k) => k.startsWith('shortNoMax_'))
        .sort(),
    ).toEqual(
      Object.keys(forms)
        .map((form) => `shortNoMax_${form}`)
        .sort(),
    )

    // and none has "Please" or «пожалуйста»
    const all = [required, hidden, short, ...Object.values(forms)].join(' ')
    expect(all).not.toMatch(/please|пожалуйста/i)
  },
)

test('[web-item-free-text/R5-S11] The Russian plural forms of the error counter without a maximum', async () => {
  await i18next.changeLanguage('ru')
  const read = (count: number) =>
    i18next.t('items.freeText.counter.shortNoMax', { count, short: 2 })
  expect([1, 2, 5, 21].map(read)).toEqual([
    '1\u00a0символ, не хватает: 2',
    '2\u00a0символа, не хватает: 2',
    '5\u00a0символов, не хватает: 2',
    '21\u00a0символ, не хватает: 2',
  ])
  expect(
    i18next.t('items.freeText.counter.shortNoMax', { count: 1234, short: 1 }),
  ).toBe('1\u00a0234\u00a0символа, не хватает: 1')
})
