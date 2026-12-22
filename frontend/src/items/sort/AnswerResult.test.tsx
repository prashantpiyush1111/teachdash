import { cleanup, render, screen, within } from '@testing-library/react'
import i18next from 'i18next'
import { afterEach, expect, test } from 'vitest'
import '../../i18n'
import en from '../../i18n/en.json'
import ru from '../../i18n/ru.json'
import { AnswerResultItem } from '../../ui/AnswerResultItem'
import { sortEntry, type SortContent } from './entry'

// The sort AnswerResult (web-item-sort R6-S1, R6-S2, R6-S5, R6-S9, component parts).

afterEach(async () => {
  cleanup()
  await i18next.changeLanguage('en')
})

const AnswerResult = sortEntry.AnswerResult!
const FIRST: SortContent = {
  titles: ['Animals', 'Fruit'],
  words: ['pear', 'cat', 'apple', 'dog'],
}

type Props = {
  content?: unknown
  answer?: unknown
  marks?: unknown
  acceptedAnswers?: unknown
  lang?: string
}

function show({
  content = FIRST,
  answer = [
    ['cat', 'dog'],
    ['apple', 'pear'],
  ],
  marks = ['correct', 'correct', 'correct', 'correct'],
  acceptedAnswers = [['Animals'], ['Animals'], ['Fruit'], ['Fruit']],
  lang = 'en',
}: Props = {}) {
  return render(
    <AnswerResult
      content={content as SortContent}
      answer={answer as string[][]}
      marks={marks}
      acceptedAnswers={acceptedAnswers}
      lang={lang}
    />,
  )
}

const rowsOf = (name: string) =>
  within(screen.getByRole('list', { name })).getAllByRole('listitem')
const spans = (row: HTMLElement) =>
  Array.from(row.querySelectorAll('span[lang]'), (node) => [
    node.textContent,
    node.getAttribute('lang'),
  ])

test.each([
  { ui: 'en', name: 'Result per word', ok: 'Correct', column: 'Your column' },
  {
    ui: 'ru',
    name: 'Результат по словам',
    ok: 'Верно',
    column: 'Ваш столбец',
  },
])(
  '[web-item-sort/R6-S1] A correct result has a row for every placed word, UI language $ui',
  async ({ ui, name, ok, column }) => {
    await i18next.changeLanguage(ui)
    show()

    const list = screen.getByRole('list', { name })
    expect(list.tagName).toBe('OL')
    const rows = rowsOf(name)
    expect(rows.map((row) => row.textContent)).toEqual([
      `${ok}cat ${column}: Animals`,
      `${ok}dog ${column}: Animals`,
      `${ok}apple ${column}: Fruit`,
      `${ok}pear ${column}: Fruit`,
    ])
    expect(spans(rows[0])).toEqual([
      ['cat', 'en'],
      ['Animals', 'en'],
    ])
    for (const row of rows) {
      expect(row.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
      expect(row.querySelector('p')).toBeNull()
    }
    expect(list.querySelectorAll('a, button, input, [tabindex]')).toHaveLength(
      0,
    )
  },
)

test.each([
  {
    ui: 'en',
    name: 'Result per word',
    ok: 'Correct',
    wrong: 'Not correct',
    column: 'Your column',
    right: 'Right answer',
    untitled: 'Column 1',
    keys: en.items.sort.result,
  },
  {
    ui: 'ru',
    name: 'Результат по словам',
    ok: 'Верно',
    wrong: 'Неверно',
    column: 'Ваш столбец',
    right: 'Правильный ответ',
    untitled: 'Столбец 1',
    keys: ru.items.sort.result,
  },
])(
  '[web-item-sort/R6-S2] A wrong word is marked and the right column is named, UI language $ui',
  async ({ ui, name, ok, wrong, column, right, untitled, keys }) => {
    await i18next.changeLanguage(ui)
    expect(keys).toEqual({
      perWord: name,
      yourColumn: `${column}: {{title}}`,
      rightAnswer: `${right}: {{answer}}`,
    })
    show({
      answer: [
        ['cat', 'apple'],
        ['dog', 'pear'],
      ],
      marks: ['correct', 'wrong', 'wrong', 'correct'],
      acceptedAnswers: [['Animals'], ['Fruit'], ['Animals'], ['Fruit']],
    })
    const rows = rowsOf(name)
    expect(rows.map((row) => row.textContent)).toEqual([
      `${ok}cat ${column}: Animals`,
      `${wrong}apple ${column}: Animals${right}: Fruit`,
      `${wrong}dog ${column}: Fruit${right}: Animals`,
      `${ok}pear ${column}: Fruit`,
    ])
    const icons = rows.map((row) => row.querySelector('svg')!.innerHTML)
    expect(icons[1]).toBe(icons[2])
    expect(icons[0]).toBe(icons[3])
    expect(icons[1]).not.toBe(icons[0])
    cleanup()

    // a blank title, and a title and a word with markup, stay plain text
    const markup = '<b>y</b> $$z$$'
    show({
      content: {
        titles: ['', markup],
        words: ['pear', '<b>x</b>', 'apple', 'dog'],
      },
      answer: [
        ['<b>x</b>', 'apple'],
        ['dog', 'pear'],
      ],
      marks: ['correct', 'wrong', 'correct', 'correct'],
      acceptedAnswers: [[''], [markup], [markup], [markup]],
    })
    const second = rowsOf(name)
    expect(second.map((row) => row.textContent)).toEqual([
      `${ok}<b>x</b> ${column}: ${untitled}`,
      `${wrong}apple ${column}: ${untitled}${right}: ${markup}`,
      `${ok}dog ${column}: ${markup}`,
      `${ok}pear ${column}: ${markup}`,
    ])
    const list = screen.getByRole('list', { name })
    expect(list.querySelector('b, .katex, math')).toBeNull()
    expect(list.querySelector('[style]')).toBeNull()
  },
)

const two = ['correct', 'correct']
const lists = [['Animals'], ['Fruit']]
const threeMarks = ['correct', 'correct', 'correct']
const threeLists = [['Animals'], ['Animals'], ['Fruit']]

test.each([
  { name: 'content null', content: null },
  { name: 'marks null', marks: null },
  { name: 'marks of one element', marks: ['correct'] },
  { name: 'marks with a number', marks: ['correct', 5] },
  { name: 'acceptedAnswers of three lists', acceptedAnswers: threeLists },
  {
    name: 'acceptedAnswers with a string',
    acceptedAnswers: [['Animals'], 'Fruit'],
  },
  { name: 'answer null', answer: null },
  {
    name: 'answer a string',
    answer: 'cat',
    marks: threeMarks,
    acceptedAnswers: threeLists,
  },
  { name: 'answer with a number as a column', answer: [['cat'], 5] },
  {
    name: 'answer with a number as a word',
    answer: [['cat', 5], ['apple']],
    marks: threeMarks,
    acceptedAnswers: threeLists,
  },
  {
    name: 'answer of more columns than titles',
    answer: [['cat'], ['apple'], ['pear']],
    marks: threeMarks,
    acceptedAnswers: threeLists,
  },
  { name: 'all null', answer: null, marks: null, acceptedAnswers: null },
])(
  '[web-item-sort/R6-S5] Rows that do not line up are not drawn: $name',
  (props) => {
    const { container } = show({
      answer: [['cat'], ['apple']],
      marks: two,
      acceptedAnswers: lists,
      ...props,
    })
    expect(container.innerHTML).toBe('')
  },
)

test('[web-item-sort/R6-S5] Lists that line up are drawn, a null column counting no word', () => {
  show({
    answer: [['cat'], ['apple']],
    marks: two,
    acceptedAnswers: lists,
  })
  expect(rowsOf('Result per word')).toHaveLength(2)
  cleanup()
  show({
    answer: [null, ['apple']],
    marks: ['correct'],
    acceptedAnswers: [['Fruit']],
  })
  expect(rowsOf('Result per word').map((row) => row.textContent)).toEqual([
    'Correctapple Your column: Fruit',
  ])
  cleanup()
  // a wrong word with no accepted title has its row and no "Right answer" line
  show({
    answer: [['cat'], ['apple']],
    marks: ['wrong', 'correct'],
    acceptedAnswers: [[], ['Fruit']],
  })
  expect(rowsOf('Result per word').map((row) => row.textContent)).toEqual([
    'Not correctcat Your column: Animals',
    'Correctapple Your column: Fruit',
  ])
})

const PAYLOAD = {
  columns: [
    { title: 'Animals', words: ['cat', 'dog'] },
    { title: 'Fruit', words: ['apple', 'pear'] },
  ],
}

test.each([
  { lang: '', tagged: [] },
  {
    lang: 'en',
    tagged: ['Animals', 'Animals', 'Fruit', 'Fruit', 'apple', 'cat'],
  },
])(
  '[web-item-sort/R6-S9] The teacher’s results page shows the same rows, content language "$lang"',
  ({ lang, tagged }) => {
    const { container } = render(
      <AnswerResultItem
        type="sort"
        title={null}
        payload={PAYLOAD}
        result="wrong"
        answer={[['apple'], ['cat']]}
        marks={['wrong', 'wrong']}
        acceptedAnswers={[['Fruit'], ['Animals']]}
        lang={lang}
      />,
    )
    expect(screen.getByText('Not correct', { selector: 'p, p *' })).toBeTruthy()
    expect(rowsOf('Result per word').map((row) => row.textContent)).toEqual([
      'Not correctapple Your column: AnimalsRight answer: Fruit',
      'Not correctcat Your column: FruitRight answer: Animals',
    ])
    // no View
    expect(container.querySelector('button, [role="group"]')).toBeNull()
    const marked = Array.from(container.querySelectorAll('[lang]'))
    expect(marked.every((node) => node.getAttribute('lang') === 'en')).toBe(
      true,
    )
    expect(marked.map((node) => node.textContent).sort()).toEqual(tagged)
  },
)
