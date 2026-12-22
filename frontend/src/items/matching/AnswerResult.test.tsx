import { cleanup, render, screen, within } from '@testing-library/react'
import i18next from 'i18next'
import { afterEach, expect, test } from 'vitest'
import '../../i18n'
import { matchingEntry, type MatchingContent } from './entry'

// The matching AnswerResult (web-item-matching R6-S1, R6-S2, R6-S4 unit parts).

afterEach(async () => {
  cleanup()
  await i18next.changeLanguage('en')
})

const AnswerResult = matchingEntry.AnswerResult!
const three: MatchingContent = {
  left: ['apple', 'dog', 'house'],
  right: ['дом', 'яблоко', 'собака'],
}

type Props = {
  content?: MatchingContent
  answer?: unknown
  marks?: unknown
  acceptedAnswers?: unknown
  lang?: string
}

function show({
  content = three,
  answer = ['яблоко', 'собака', 'дом'],
  marks = ['correct', 'correct', 'correct'],
  acceptedAnswers = [['яблоко'], ['собака'], ['дом']],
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

test.each([
  { ui: 'en', name: 'Result per pair', ok: 'Correct', match: 'Your match: ' },
  { ui: 'ru', name: 'Результат по парам', ok: 'Верно', match: 'Ваша пара: ' },
])(
  '[web-item-matching/R6-S1] A correct result has a row for every left item, UI language $ui',
  async ({ ui, name, ok, match }) => {
    await i18next.changeLanguage(ui)
    show()
    const list = screen.getByRole('list', { name })
    expect(list.tagName).toBe('OL')
    const rows = within(list).getAllByRole('listitem')
    expect(rows.map((row) => row.textContent)).toEqual([
      `${ok}apple${match}яблоко`,
      `${ok}dog${match}собака`,
      `${ok}house${match}дом`,
    ])
    for (const row of rows) {
      expect(row.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
      expect(row.textContent).not.toMatch(/Right answer|Правильный ответ/)
      // the left text and the stored text are spans with the content language
      const langs = row.querySelectorAll('span[lang]')
      expect(langs).toHaveLength(2)
      expect(Array.from(langs).map((l) => l.getAttribute('lang'))).toEqual([
        'en',
        'en',
      ])
    }
    // the left text is the strong line
    expect(rows[0].querySelector('p')?.textContent).toBe('apple')
    expect(list.querySelectorAll('a, button, input, [tabindex]')).toHaveLength(
      0,
    )
  },
)

test.each([
  {
    ui: 'en',
    name: 'Result per pair',
    ok: 'Correct',
    wrong: 'Not correct',
    match: 'Your match: ',
    none: 'Not paired',
    right: 'Right answer: ',
  },
  {
    ui: 'ru',
    name: 'Результат по парам',
    ok: 'Верно',
    wrong: 'Неверно',
    match: 'Ваша пара: ',
    none: 'Без пары',
    right: 'Правильный ответ: ',
  },
])(
  '[web-item-matching/R6-S2] A wrong result marks each left item and gives the right pair under a wrong one, UI language $ui',
  async ({ ui, name, ok, wrong, match, none, right }) => {
    await i18next.changeLanguage(ui)
    show({
      answer: ['яблоко', null, 'собака'],
      marks: ['correct', 'wrong', 'wrong'],
    })
    const rows = within(screen.getByRole('list', { name })).getAllByRole(
      'listitem',
    )
    expect(rows[0].textContent).toBe(`${ok}apple${match}яблоко`)
    expect(rows[1].textContent).toBe(`${wrong}dog${none}${right}собака`)
    expect(rows[2].textContent).toBe(`${wrong}house${match}собака${right}дом`)
    // the right answer line is muted and in a span with the content language
    const line = rows[2].querySelectorAll('p')[2]
    expect(line.textContent).toBe(`${right}дом`)
    expect(line.querySelector('span')?.getAttribute('lang')).toBe('en')
    expect(rows[0].querySelectorAll('p')).toHaveLength(2)
    // no clamp or ellipsis
    expect(line.getAttribute('style')).toBeNull()
  },
)

test('[web-item-matching/R6-S2] Texts with markup characters are literal text nodes and the strings are the matching keys', async () => {
  const odd: MatchingContent = {
    left: ['<b>x</b>', '**a**'],
    right: ['$$a$$', '[l](u)'],
  }
  const { container } = show({
    content: odd,
    answer: ['$$a$$', '[l](u)'],
    marks: ['wrong', 'wrong'],
    acceptedAnswers: [['[l](u)'], ['$$a$$']],
  })
  const rows = screen.getAllByRole('listitem')
  expect(rows[0].textContent).toBe(
    'Not correct<b>x</b>Your match: $$a$$Right answer: [l](u)',
  )
  expect(rows[1].textContent).toBe(
    'Not correct**a**Your match: [l](u)Right answer: $$a$$',
  )
  expect(container.querySelectorAll('b, strong, a, math, .katex')).toHaveLength(
    0,
  )
  // the strings are the keys items.matching.result.*
  expect(screen.getByRole('list', { name: 'Result per pair' })).toBeInstanceOf(
    HTMLOListElement,
  )
})

const lined = [
  { name: 'marks null', marks: null },
  { name: 'marks of two elements', marks: ['correct', 'wrong'] },
  {
    name: 'acceptedAnswers of four arrays',
    acceptedAnswers: [['a'], ['b'], ['c'], ['d']],
  },
  { name: 'answer of two elements', answer: ['яблоко', 'собака'] },
  { name: 'marks not an array', marks: 'correct' },
  { name: 'marks with a number', marks: ['correct', 5, 'wrong'] },
  {
    name: 'acceptedAnswers with a string',
    acceptedAnswers: [['a'], 'b', ['c']],
  },
  { name: 'answer null', answer: null },
  { name: 'all null', answer: null, marks: null, acceptedAnswers: null },
]

test.each(lined)(
  '[web-item-matching/R6-S4] Rows that do not line up render nothing: $name',
  (props) => {
    const { container } = show(props)
    expect(container.innerHTML).toBe('')
  },
)

test('[web-item-matching/R6-S4] A null or non-string answer element shows "Not paired", with the right answer when its mark is wrong', () => {
  show({
    answer: [null, 7, 'собака'],
    marks: ['wrong', 'correct', 'wrong'],
    acceptedAnswers: [['яблоко'], ['собака'], ['дом']],
  })
  const rows = screen.getAllByRole('listitem')
  expect(rows[0].textContent).toBe(
    'Not correctappleNot pairedRight answer: яблоко',
  )
  expect(rows[1].textContent).toBe('CorrectdogNot paired')
  expect(rows[2].textContent).toBe(
    'Not correcthouseYour match: собакаRight answer: дом',
  )
})

test('[web-item-matching/R6-S4] Content with no left item and empty arrays renders an empty list, never throws', () => {
  const { container } = show({
    content: { left: [], right: [] },
    answer: [],
    marks: [],
    acceptedAnswers: [],
  })
  expect(container.querySelectorAll('li')).toHaveLength(0)
})
