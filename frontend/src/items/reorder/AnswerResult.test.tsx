import { cleanup, render, screen, within } from '@testing-library/react'
import i18next from 'i18next'
import { afterEach, expect, test } from 'vitest'
import '../../i18n'
import { reorderEntry, type ReorderContent } from './entry'

// The reorder AnswerResult (web-item-reorder R6-S1, R6-S2, R6-S3 and R6-S5, component parts).

afterEach(async () => {
  cleanup()
  await i18next.changeLanguage('en')
})

const AnswerResult = reorderEntry.AnswerResult!

const two: ReorderContent = {
  mode: 'words',
  entries: [
    { units: ['apples', 'I', 'green', 'like'], hint: 'Say what Anna likes' },
    { units: ['books', 'She', 'reads'] },
  ],
}
const RIGHT = [
  ['I', 'like', 'green', 'apples'],
  ['She', 'reads', 'books'],
]

type Props = {
  content?: unknown
  answer?: unknown
  marks?: unknown
  acceptedAnswers?: unknown
  lang?: string
}

function show({
  content = two,
  answer = [['I', 'green', 'like', 'apples'], RIGHT[1]],
  marks = ['wrong', 'correct'],
  acceptedAnswers = RIGHT,
  lang = 'en',
}: Props = {}) {
  return render(
    <AnswerResult
      content={content as ReorderContent}
      answer={answer as string[][]}
      marks={marks}
      acceptedAnswers={acceptedAnswers}
      lang={lang}
    />,
  )
}

const rows = () => screen.getAllByRole('listitem')
const rowTexts = () => rows().map((row) => row.textContent)
const spans = (node: Element) => Array.from(node.querySelectorAll('span[lang]'))

test.each([
  {
    ui: 'en',
    name: 'Result per exercise',
    ok: 'Correct',
    label: 'Exercise',
    yours: 'Your answer: ',
  },
  {
    ui: 'ru',
    name: 'Результат по упражнениям',
    ok: 'Верно',
    label: 'Упражнение',
    yours: 'Ваш ответ: ',
  },
])(
  '[web-item-reorder/R6-S1] A correct result has a labelled row for every entry, UI language $ui',
  async ({ ui, name, ok, label, yours }) => {
    await i18next.changeLanguage(ui)
    // given one entry, answered right
    show({
      content: { mode: 'words', entries: [two.entries[0]] },
      answer: [RIGHT[0]],
      marks: ['correct'],
      acceptedAnswers: [RIGHT[0]],
    })

    // then one row, labelled "Exercise 1" also with one entry
    const list = screen.getByRole('list', { name })
    expect(list.tagName).toBe('OL')
    expect(rowTexts()).toEqual([`${ok}${label} 1${yours}I like green apples`])
    const row = rows()[0]!
    expect(row.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
    expect(
      spans(row).map((s) => [s.textContent, s.getAttribute('lang')]),
    ).toEqual([['I like green apples', 'en']])
    expect(row.textContent).not.toMatch(/Right answer|Правильный ответ/)
    expect(list.querySelectorAll('a, button, input, [tabindex]')).toHaveLength(
      0,
    )
    cleanup()

    // and two entries read "Exercise 1" and "Exercise 2" in entry order
    show({ answer: RIGHT, marks: ['correct', 'correct'] })
    expect(rowTexts()).toEqual([
      `${ok}${label} 1${yours}I like green apples`,
      `${ok}${label} 2${yours}She reads books`,
    ])
  },
)

test.each([
  {
    ui: 'en',
    wrong: 'Not correct',
    ok: 'Correct',
    label: 'Exercise',
    yours: 'Your answer: ',
    right: 'Right answer: ',
  },
  {
    ui: 'ru',
    wrong: 'Неверно',
    ok: 'Верно',
    label: 'Упражнение',
    yours: 'Ваш ответ: ',
    right: 'Правильный ответ: ',
  },
])(
  '[web-item-reorder/R6-S2] A wrong entry shows the right order, joined as the View shows it, UI language $ui',
  async ({ ui, wrong, ok, label, yours, right }) => {
    await i18next.changeLanguage(ui)
    show()
    expect(rowTexts()).toEqual([
      `${wrong}${label} 1${yours}I green like apples${right}I like green apples`,
      `${ok}${label} 2${yours}She reads books`,
    ])
    cleanup()

    // letters are joined with no space, also for a unit longer than one character
    show({
      content: { mode: 'letters', entries: [{ units: ['a', 'ch', 't'] }] },
      answer: [['a', 'ch', 't']],
      marks: ['wrong'],
      acceptedAnswers: [['ch', 'a', 't']],
    })
    expect(rowTexts()).toEqual([`${wrong}${label} 1${yours}acht${right}chat`])
    cleanup()

    // a null entry of a stored answer has no "Your answer" line
    show({ answer: [null, RIGHT[1]] })
    expect(rowTexts()).toEqual([
      `${wrong}${label} 1${right}I like green apples`,
      `${ok}${label} 2${yours}She reads books`,
    ])
  },
)

test('[web-item-reorder/R6-S2] Texts with markup characters are literal text nodes', () => {
  const odd = ['<b>x</b>', '**a**', '$$a$$', '[l](u)']
  const { container } = show({
    content: { mode: 'words', entries: [{ units: odd }] },
    answer: [odd],
    marks: ['wrong'],
    acceptedAnswers: [[...odd].reverse()],
  })
  expect(rowTexts()).toEqual([
    `Not correctExercise 1Your answer: ${odd.join(' ')}Right answer: ${[...odd].reverse().join(' ')}`,
  ])
  expect(container.querySelectorAll('b, strong, a, math, .katex')).toHaveLength(
    0,
  )
})

const SENTENCES = ['First, wash the rice.', 'Then boil it.', 'Serve it hot.']

test.each([
  { ui: 'en', yours: 'Your answer: ', right: 'Right answer: ' },
  { ui: 'ru', yours: 'Ваш ответ: ', right: 'Правильный ответ: ' },
])(
  '[web-item-reorder/R6-S3] Sentences stand in spans of their own with a space between, phrasing content only, UI language $ui',
  async ({ ui, yours, right }) => {
    await i18next.changeLanguage(ui)
    const sent = [SENTENCES[1]!, SENTENCES[0]!, SENTENCES[2]!]
    show({
      content: { mode: 'sentences', entries: [{ units: sent }] },
      answer: [sent],
      marks: ['wrong'],
      acceptedAnswers: [SENTENCES],
    })
    const row = rows()[0]!
    const lines = within(row).getByText(
      (_, node) =>
        node?.tagName === 'P' && !!node.textContent?.startsWith(yours),
    )
    expect(lines.textContent).toBe(`${yours}${sent.join(' ')}`)
    expect(row.textContent).toContain(`${right}${SENTENCES.join(' ')}`)
    // one span with the content language per sentence, each in a span of its own
    const own = spans(row)
    expect(own.map((s) => s.textContent)).toEqual([...sent, ...SENTENCES])
    for (const span of own) {
      expect(span.getAttribute('lang')).toBe('en')
      expect(span.parentElement!.tagName).toBe('SPAN')
      expect(span.parentElement!.className).toContain('sentence')
      expect(span.parentElement!.childNodes).toHaveLength(1)
    }
    // no number, no bullet, nothing but phrasing content inside a paragraph
    expect(row.querySelectorAll('p ol, p ul, p li, p div, p p')).toHaveLength(0)
    expect(row.querySelectorAll('ol, ul')).toHaveLength(0)
  },
)

const unlined = [
  { name: 'marks null', marks: null },
  { name: 'marks of one element', marks: ['wrong'] },
  { name: 'marks not an array', marks: 'wrong' },
  { name: 'marks with a number', marks: ['correct', 5] },
  {
    name: 'acceptedAnswers of three lists',
    acceptedAnswers: [['a'], ['b'], ['c']],
  },
  { name: 'acceptedAnswers with a string', acceptedAnswers: [['a'], 'b'] },
  { name: 'answer of one element', answer: [RIGHT[0]] },
  { name: 'answer null', answer: null },
  { name: 'all null', answer: null, marks: null, acceptedAnswers: null },
]

test.each(unlined)(
  '[web-item-reorder/R6-S5] Rows that do not line up are not drawn: $name',
  (props) => {
    const { container } = show(props)
    expect(container.innerHTML).toBe('')
  },
)

test('[web-item-reorder/R6-S5] An answer element that is not a list of texts gives a row with no "Your answer" line', () => {
  show({ answer: [null, 'x'] })
  expect(rowTexts()).toEqual([
    'Not correctExercise 1Right answer: I like green apples',
    'CorrectExercise 2',
  ])
})
