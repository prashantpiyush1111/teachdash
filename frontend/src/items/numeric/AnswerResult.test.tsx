import { cleanup, render, screen, within } from '@testing-library/react'
import i18next from 'i18next'
import { afterEach, expect, test } from 'vitest'
import '../../i18n'
import { numericEntry, type NumericContent } from './entry'

// The numeric AnswerResult (web-item-numeric R6-S1, R6-S2, R6-S3 and R6-S5, the component
// parts over the entry).

afterEach(async () => {
  cleanup()
  await i18next.changeLanguage('en')
})

const AnswerResult = numericEntry.AnswerResult!
const nbsp = '\u00a0'
const three: NumericContent = {
  questions: [
    { text: 'Speed?', unit: 'km/h' },
    { text: 'Freezing point?' },
    { text: 'Wheels?' },
  ],
}
const MARKS = ['correct', 'correct', 'correct']
const ACCEPTED = [['60 ± 0.5'], ['-0.5 ± 0.1'], ['4']]

type Props = {
  content?: NumericContent
  answer?: unknown
  marks?: unknown
  acceptedAnswers?: unknown
  lang?: string
}

function show({
  content = three,
  answer = ['59,5', '-0,5', '4'],
  marks = MARKS,
  acceptedAnswers = ACCEPTED,
  lang = 'en',
}: Props = {}) {
  return render(
    <AnswerResult
      content={content}
      answer={answer as (string | null)[]}
      marks={marks}
      acceptedAnswers={acceptedAnswers}
      lang={lang}
    />,
  )
}

const texts = () =>
  screen.queryAllByRole('listitem').map((row) => row.textContent)

test.each([
  {
    ui: 'en',
    name: 'Result per question',
    ok: 'Correct',
    yours: 'Your answer: ',
  },
  {
    ui: 'ru',
    name: 'Результат по вопросам',
    ok: 'Верно',
    yours: 'Ваш ответ: ',
  },
])(
  '[web-item-numeric/R6-S1] A correct result has a row for every question, UI language $ui',
  async ({ ui, name, ok, yours }) => {
    await i18next.changeLanguage(ui)
    show()
    const list = screen.getByRole('list', { name })
    expect(list.tagName).toBe('OL')
    const rows = within(list).getAllByRole('listitem')
    expect(rows.map((row) => row.textContent)).toEqual([
      `${ok}Speed?${yours}59,5${nbsp}km/h`,
      `${ok}Freezing point?${yours}-0,5`,
      `${ok}Wheels?${yours}4`,
    ])
    for (const row of rows) {
      expect(row.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
      expect(row.textContent).not.toMatch(/Right answer|Правильный ответ/)
    }
    // the question text is the strong line; the number and the unit are one span with the lang
    expect(rows[0].querySelector('p')?.textContent).toBe('Speed?')
    const sent = rows[0].querySelectorAll('p')[1]
    const spans = sent.querySelectorAll('span[lang]')
    expect(spans).toHaveLength(1)
    expect(spans[0].textContent).toBe(`59,5${nbsp}km/h`)
    expect(spans[0].getAttribute('lang')).toBe('en')
    expect(list.querySelectorAll('a, button, input, [tabindex]')).toHaveLength(
      0,
    )
  },
)

test.each([
  {
    ui: 'en',
    bad: 'Not correct',
    ok: 'Correct',
    yours: 'Your answer: ',
    right: 'Right answer: ',
  },
  {
    ui: 'ru',
    bad: 'Неверно',
    ok: 'Верно',
    yours: 'Ваш ответ: ',
    right: 'Правильный ответ: ',
  },
])(
  '[web-item-numeric/R6-S2] A wrong question gives the accepted text and its unit, UI language $ui',
  async ({ ui, bad, ok, yours, right }) => {
    await i18next.changeLanguage(ui)
    show({
      answer: ['58', '-0,5', '5'],
      marks: ['wrong', 'correct', 'wrong'],
    })
    expect(texts()).toEqual([
      `${bad}Speed?${yours}58${nbsp}km/h${right}60 ± 0.5${nbsp}km/h`,
      `${ok}Freezing point?${yours}-0,5`,
      `${bad}Wheels?${yours}5${right}4`,
    ])
    // the accepted text is the backend's, with a dot, also in ru
    const rightLine = screen
      .getAllByRole('listitem')[0]
      .querySelector('li > div > div')
    expect(rightLine?.textContent).toBe(`${right}60 ± 0.5${nbsp}km/h`)
  },
)

test.each([
  { ui: 'en', none: 'No answer', bad: 'Not correct', right: 'Right answer: ' },
  { ui: 'ru', none: 'Нет ответа', bad: 'Неверно', right: 'Правильный ответ: ' },
])(
  '[web-item-numeric/R6-S3] An unanswered question reads "No answer", UI language $ui',
  async ({ ui, none, bad, right }) => {
    await i18next.changeLanguage(ui)
    for (const second of [null, '', '   ', 7]) {
      show({
        answer: ['59,5', second, '4'],
        marks: ['correct', 'wrong', 'correct'],
      })
      const row = screen.getAllByRole('listitem')[1]
      expect(row.textContent).toBe(
        `${bad}Freezing point?${none}${right}-0.5 ± 0.1`,
      )
      expect(row.textContent).not.toMatch(/Your answer|Ваш ответ/)
      cleanup()
    }
    // a stored text with markup is shown literally
    show({ answer: ['<b>1</b>', null, '4'] })
    const first = screen.getAllByRole('listitem')[0]
    expect(first.textContent).toContain(`<b>1</b>${nbsp}km/h`)
    expect(first.querySelector('b')).toBeNull()
  },
)

test('[web-item-numeric/R6-S5] Rows that do not line up are not drawn, and a left-out question has no row', () => {
  const none = () => expect(screen.queryAllByRole('listitem')).toHaveLength(0)
  const bad: Props[] = [
    { marks: ['correct', 'correct'] },
    { acceptedAnswers: [['1'], ['2']] },
    { answer: ['1', '2'] },
    { answer: 'not an array' },
    { marks: ['correct', 'maybe', 'correct'] },
    { acceptedAnswers: [['1'], [2], ['3']] },
  ]
  for (const props of bad) {
    show(props)
    none()
    cleanup()
  }
  show()
  expect(screen.getAllByRole('listitem')).toHaveLength(3)
  cleanup()

  // the content of `project` for a payload whose second question has a blank text
  const kept = numericEntry.project({
    questions: [
      { text: 'Speed?', answer: '60', tolerance: '0.5', unit: 'km/h' },
      { text: '  ', answer: '1', tolerance: '0' },
      { text: 'Wheels?', answer: '4', tolerance: '0' },
    ],
  })
  show({
    content: kept,
    answer: ['58', null, '4'],
    marks: ['wrong', 'wrong', 'correct'],
    acceptedAnswers: [['60 ± 0.5'], ['1'], ['4']],
  })
  const rows = screen.getAllByRole('listitem')
  expect(rows).toHaveLength(2)
  expect(rows[0].textContent).toBe(
    `Not correctSpeed?Your answer: 58${nbsp}km/hRight answer: 60 ± 0.5${nbsp}km/h`,
  )
  expect(rows[1].textContent).toBe('CorrectWheels?Your answer: 4')
  cleanup()

  // no question at all
  show({ content: { questions: [], count: 0 }, answer: [], marks: [] })
  expect(screen.queryAllByRole('listitem')).toHaveLength(0)
})
