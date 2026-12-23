import { cleanup, render, screen, within } from '@testing-library/react'
import i18next from 'i18next'
import { afterEach, expect, test } from 'vitest'
import '../../i18n'
import { trueFalseEntry, type TrueFalseContent } from './entry'

// The true-false AnswerResult (web-item-true-false R6-S1, R6-S2, R6-S3 and R6-S5, component
// parts).

afterEach(async () => {
  cleanup()
  await i18next.changeLanguage('en')
})

const AnswerResult = trueFalseEntry.AnswerResult!
const three: TrueFalseContent = {
  allowNotStated: true,
  statements: [
    { text: 'London is the capital of France.' },
    { text: 'Water boils at 100 degrees Celsius at sea level.' },
    { text: 'The guide speaks Italian.' },
  ],
}

type Props = {
  content?: TrueFalseContent
  answer?: unknown
  marks?: unknown
  acceptedAnswers?: unknown
  lang?: string
}

function show({
  content = three,
  answer = ['false', 'true', 'not-stated'],
  marks = ['correct', 'correct', 'correct'],
  acceptedAnswers = [['false'], ['true'], ['not-stated']],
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
const rowsOf = () => within(screen.getByRole('list')).getAllByRole('listitem')

test.each([
  {
    ui: 'en',
    name: 'Result per statement',
    ok: 'Correct',
    mine: [
      'Your answer: False',
      'Your answer: True',
      'Your answer: Not stated',
    ],
    texts: three.statements.map((s) => s.text),
  },
  {
    ui: 'ru',
    name: 'Результат по утверждениям',
    ok: 'Верно',
    mine: ['Ваш ответ: Неверно', 'Ваш ответ: Верно', 'Ваш ответ: Не указано'],
    texts: [
      'Лондон — столица Франции.',
      'Вода кипит при 100 градусах.',
      'Гид говорит по-итальянски.',
    ],
  },
])(
  '[web-item-true-false/R6-S1] A correct result has a row for every statement, UI language $ui',
  async ({ ui, name, ok, mine, texts }) => {
    await i18next.changeLanguage(ui)
    show({
      lang: ui,
      content: {
        allowNotStated: true,
        statements: texts.map((text) => ({ text })),
      },
    })
    const list = screen.getByRole('list', { name })
    expect(list.tagName).toBe('OL')
    const rows = within(list).getAllByRole('listitem')
    expect(rows.map((row) => row.textContent)).toEqual(
      texts.map((text, at) => `${ok}${text}${mine[at]}`),
    )
    for (const row of rows) {
      expect(row.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
      expect(row.textContent).not.toMatch(/Right answer|Правильный ответ/)
    }
    // the statement text carries the content language
    for (const [at, row] of rows.entries()) {
      const node = row.querySelector('span[lang]')
      expect(node?.getAttribute('lang')).toBe(ui)
      expect(node?.textContent).toBe(texts[at])
    }
    expect(list.querySelectorAll('a, button, input, [tabindex]')).toHaveLength(
      0,
    )
  },
)

test('[web-item-true-false/R6-S1] The texts are shown literally and in no row is there a number', () => {
  show({
    content: {
      allowNotStated: false,
      statements: [{ text: '<b>**x**</b> [a](b)' }],
    },
    answer: ['true'],
    marks: ['correct'],
    acceptedAnswers: [['true']],
  })
  expect(rowsOf()[0].textContent).toBe(
    'Correct<b>**x**</b> [a](b)Your answer: True',
  )
  expect(rowsOf()[0].querySelector('b, a')).toBeNull()
})

test.each([
  {
    ui: 'en',
    name: 'Not correct',
    mine: ['Your answer: True', 'Your answer: True', 'Your answer: False'],
    right: ['Right answer: False', undefined, 'Right answer: Not stated'],
  },
  {
    ui: 'ru',
    name: 'Неверно',
    mine: ['Ваш ответ: Верно', 'Ваш ответ: Верно', 'Ваш ответ: Неверно'],
    right: [
      'Правильный ответ: Неверно',
      undefined,
      'Правильный ответ: Не указано',
    ],
  },
])(
  '[web-item-true-false/R6-S2] A wrong result marks each statement and gives the right answer under a wrong one, UI language $ui',
  async ({ ui, name, mine, right }) => {
    await i18next.changeLanguage(ui)
    show({
      lang: ui,
      answer: ['true', 'true', 'false'],
      marks: ['wrong', 'correct', 'wrong'],
    })
    const rows = rowsOf()
    expect(rows).toHaveLength(3)
    const ok = ui === 'en' ? 'Correct' : 'Верно'
    expect(rows[0].textContent).toBe(
      `${name}${three.statements[0].text}${mine[0]}${right[0]}`,
    )
    expect(rows[1].textContent).toBe(
      `${ok}${three.statements[1].text}${mine[1]}`,
    )
    expect(rows[2].textContent).toBe(
      `${name}${three.statements[2].text}${mine[2]}${right[2]}`,
    )
    expect(rows[1].textContent).not.toMatch(/Right answer|Правильный ответ/)
    // the right-answer line is a muted line of its own, not part of the answer line
    expect(rows[0].querySelector('p:last-child')?.textContent).toBe(right[0])
  },
)

test('[web-item-true-false/R6-S3] A missing or unknown answer reads "No answer" or shows no answer line', async () => {
  const marks = ['wrong', 'correct', 'wrong']
  const accepted = [['true'], ['false'], ['true']]

  show({ answer: [null, 'false', 'maybe'], marks, acceptedAnswers: accepted })
  const rows = rowsOf()
  expect(rows[0].textContent).toBe(
    `Not correct${three.statements[0].text}No answerRight answer: True`,
  )
  expect(rows[1].textContent).toBe(
    `Correct${three.statements[1].text}Your answer: False`,
  )
  // an unknown code shows no answer line and never the raw code, the mark stays the backend's
  expect(rows[2].textContent).toBe(
    `Not correct${three.statements[2].text}Right answer: True`,
  )
  expect(rows[2].textContent).not.toContain('maybe')
  cleanup()

  show({ answer: [null, 'false', 7], marks, acceptedAnswers: accepted })
  expect(rowsOf()[2].textContent).toBe(
    `Not correct${three.statements[2].text}Right answer: True`,
  )
  cleanup()

  show({
    answer: [null, 'false', 'false'],
    marks,
    acceptedAnswers: [['true'], ['false'], ['perhaps']],
  })
  expect(rowsOf()[2].textContent).toBe(
    `Not correct${three.statements[2].text}Your answer: False`,
  )
  expect(rowsOf()[2].textContent).not.toContain('perhaps')
  expect(rowsOf()).toHaveLength(3)
  cleanup()

  await i18next.changeLanguage('ru')
  show({
    answer: [null, 'false', 7],
    marks,
    acceptedAnswers: accepted,
    lang: 'ru',
  })
  expect(rowsOf()[0].textContent).toBe(
    `Неверно${three.statements[0].text}Нет ответаПравильный ответ: Верно`,
  )
})

test('[web-item-true-false/R6-S5] Rows that do not line up are not drawn', () => {
  const ok = {
    answer: ['true', 'false', null],
    marks: ['correct', 'wrong', 'wrong'],
    acceptedAnswers: [['true'], ['true'], ['false']],
  }
  const bad: Props[] = [
    { ...ok, marks: ['correct', 'wrong'] },
    { ...ok, acceptedAnswers: [['true'], ['true']] },
    { ...ok, answer: ['true', 'false'] },
    { ...ok, answer: 'true' },
    { ...ok, marks: ['correct', 'unchecked', 'wrong'] },
    { ...ok, acceptedAnswers: [['true'], [1], ['false']] },
  ]
  for (const props of bad) {
    const { container } = show(props)
    expect(container.innerHTML).toBe('')
    expect(screen.queryByRole('list')).toBeNull()
    cleanup()
  }
  show(ok)
  expect(rowsOf()).toHaveLength(3)
  cleanup()

  // a content with no statement never throws and draws nothing
  const empty = show({
    content: { allowNotStated: false, statements: [] },
    answer: [],
    marks: [],
    acceptedAnswers: [],
  })
  expect(empty.container.innerHTML).toBe('')
})
