import { cleanup, render, screen, within } from '@testing-library/react'
import i18next from 'i18next'
import { afterEach, expect, test } from 'vitest'
import '../../i18n'
import { testEntry, type TestContent } from './entry'

// The test AnswerResult (web-item-test R6-S1 to R6-S3 and R6-S5, component parts).

afterEach(async () => {
  cleanup()
  await i18next.changeLanguage('en')
})

const AnswerResult = testEntry.AnswerResult!
const two: TestContent = {
  questions: [
    {
      text: 'Which word is a verb?',
      multiple: false,
      options: [{ text: 'run' }, { text: 'table' }],
    },
    {
      text: 'Pick the colours',
      multiple: true,
      options: [{ text: 'red' }, { text: 'dog' }, { text: 'blue' }],
    },
  ],
}
const three: TestContent = {
  questions: [
    ...two.questions,
    {
      text: 'Pick a number',
      multiple: false,
      options: [{ text: 'one' }, { text: 'two' }],
    },
  ],
}

type Props = {
  content?: TestContent
  answer?: unknown
  marks?: unknown
  acceptedAnswers?: unknown
  lang?: string
}

function show({
  content = two,
  answer = [[0], [0, 2]],
  marks = ['correct', 'correct'],
  acceptedAnswers = [['run'], ['red', 'blue']],
  lang = 'en',
}: Props = {}) {
  return render(
    <AnswerResult
      content={content}
      answer={answer as number[][]}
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
    lang: 'en',
    name: 'Result per question',
    ok: 'Correct',
    mine: 'Your answer: ',
    both: 'red and blue',
    texts: ['Which word is a verb?', 'Pick the colours'],
    colours: ['red', 'dog', 'blue'],
  },
  {
    ui: 'ru',
    lang: 'ru',
    name: 'Результат по вопросам',
    ok: 'Верно',
    mine: 'Ваш ответ: ',
    both: 'красный и синий',
    texts: ['Какое слово глагол?', 'Выберите цвета'],
    colours: ['красный', 'собака', 'синий'],
  },
])(
  '[web-item-test/R6-S1] A correct result has a row for every question, UI language $ui',
  async ({ ui, lang, name, ok, mine, both, texts, colours }) => {
    await i18next.changeLanguage(ui)
    show({
      lang,
      content: {
        questions: [
          {
            text: texts[0],
            multiple: false,
            options: [{ text: ui === 'en' ? 'run' : 'бежать' }, { text: 'x' }],
          },
          {
            text: texts[1],
            multiple: true,
            options: colours.map((text) => ({ text })),
          },
        ],
      },
      answer: [[0], [0, 2]],
      acceptedAnswers: [
        [ui === 'en' ? 'run' : 'бежать'],
        [colours[0], colours[2]],
      ],
    })
    const list = screen.getByRole('list', { name })
    expect(list.tagName).toBe('OL')
    const rows = within(list).getAllByRole('listitem')
    expect(rows.map((row) => row.textContent)).toEqual([
      `${ok}${texts[0]}${mine}${ui === 'en' ? 'run' : 'бежать'}`,
      `${ok}${texts[1]}${mine}${both}`,
    ])
    for (const row of rows) {
      expect(row.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
      expect(row.textContent).not.toMatch(/Right answer|Правильный ответ/)
    }
    expect(rows[1].querySelectorAll('span[lang]')).toHaveLength(2)
    for (const node of rows[1].querySelectorAll('span[lang]'))
      expect(node.getAttribute('lang')).toBe(lang)
    expect(list.querySelectorAll('a, button, input, [tabindex]')).toHaveLength(
      0,
    )
  },
)

test('[web-item-test/R6-S1] The texts are shown literally and a malformed content language takes the UI language', () => {
  show({
    lang: 'not a tag!',
    content: {
      questions: [
        {
          text: '<b>**x**</b>',
          multiple: true,
          options: [{ text: '<i>a</i>' }, { text: '[b](c)' }],
        },
      ],
    },
    answer: [[0, 1]],
    marks: ['correct'],
    acceptedAnswers: [['<i>a</i>', '[b](c)']],
  })
  expect(rowsOf()[0].textContent).toBe(
    'Correct<b>**x**</b>Your answer: <i>a</i> and [b](c)',
  )
  expect(rowsOf()[0].querySelector('b, i, a')).toBeNull()
})

test.each([
  {
    ui: 'en',
    name: 'Not correct',
    mine: 'Your answer: ',
    right: 'Right answer: ',
    both: 'red and blue',
  },
  {
    ui: 'ru',
    name: 'Неверно',
    mine: 'Ваш ответ: ',
    right: 'Правильный ответ: ',
    both: 'red и blue',
  },
])(
  '[web-item-test/R6-S2] A wrong result gives the right options under a wrong question only, UI language $ui',
  async ({ ui, name, mine, right, both }) => {
    await i18next.changeLanguage(ui)
    show({
      content: three,
      answer: [[1], [0], []],
      marks: ['wrong', 'wrong', 'correct'],
      acceptedAnswers: [['run'], ['red', 'blue'], []],
      lang: ui,
    })
    const rows = rowsOf()
    expect(rows).toHaveLength(3)
    expect(rows[0].textContent).toBe(
      `${name}Which word is a verb?${mine}table${right}run`,
    )
    expect(rows[1].textContent).toBe(
      `${name}Pick the colours${mine}red${right}${both}`,
    )
    // a correct row has no right-answer line
    expect(rows[2].textContent).not.toContain(right)
    expect(rows[0].querySelector('svg')?.getAttribute('aria-hidden')).toBe(
      'true',
    )
  },
)

test('[web-item-test/R6-S3] An unanswered question reads "No answer" and a question with no correct option has its own wording', async () => {
  // right with nothing chosen: a "No answer" row, no right-answer line
  show({
    content: three,
    answer: [[0], [0, 2], []],
    marks: ['correct', 'correct', 'correct'],
    acceptedAnswers: [['run'], ['red', 'blue'], []],
  })
  let rows = rowsOf()
  expect(rows[2].textContent).toBe('CorrectPick a numberNo answer')
  expect(rows[2].textContent).not.toContain('Right answer')
  cleanup()

  // an index equal to the option count does not exist: no answer (3 options in question 2)
  show({
    content: three,
    answer: [[0], [3], []],
    marks: ['correct', 'wrong', 'correct'],
    acceptedAnswers: [['run'], ['red'], []],
  })
  expect(rowsOf()[1].textContent).toBe(
    'Not correctPick the coloursNo answerRight answer: red',
  )
  cleanup()

  // a pick where no option is correct is wrong and says "no option"
  show({
    content: three,
    answer: [[0], [0, 2], [1]],
    marks: ['correct', 'correct', 'wrong'],
    acceptedAnswers: [['run'], ['red', 'blue'], []],
  })
  rows = rowsOf()
  expect(rows[2].textContent).toBe(
    'Not correctPick a numberYour answer: twoRight answer: no option',
  )
  cleanup()

  // a question with no answer, a null element, and picks that no longer exist or are no integers
  show({
    content: three,
    answer: [[0], [7, 9], null],
    marks: ['correct', 'wrong', 'wrong'],
    acceptedAnswers: [['run'], ['red', 'blue'], ['one']],
  })
  rows = rowsOf()
  expect(rows[1].textContent).toBe(
    'Not correctPick the coloursNo answerRight answer: red and blue',
  )
  expect(rows[2].textContent).toBe(
    'Not correctPick a numberNo answerRight answer: one',
  )
  for (const row of rows) expect(row.textContent).not.toMatch(/Your answer: $/)
  cleanup()

  show({
    content: three,
    answer: [[0], ['a', 1.5, -1], [0]],
    marks: ['correct', 'wrong', 'correct'],
    acceptedAnswers: [['run'], ['red'], ['one']],
  })
  expect(rowsOf()[1].textContent).toBe(
    'Not correctPick the coloursNo answerRight answer: red',
  )
  cleanup()

  // the Russian wording
  await i18next.changeLanguage('ru')
  show({
    content: three,
    answer: [[0], [], [1]],
    marks: ['correct', 'wrong', 'wrong'],
    acceptedAnswers: [['run'], ['red'], []],
    lang: 'ru',
  })
  rows = rowsOf()
  expect(rows[1].textContent).toContain('Нет ответа')
  expect(rows[2].textContent).toContain('Правильный ответ: ни один вариант')
})

test('[web-item-test/R6-S1] The list is joined in the content language, not the UI language', async () => {
  await i18next.changeLanguage('ru')
  show({
    answer: [[0], [0, 2]],
    marks: ['correct', 'wrong'],
    acceptedAnswers: [['run'], ['red', 'blue']],
    lang: 'en',
  })
  const text = rowsOf()[1].textContent
  expect(text).toContain('Ваш ответ: red and blue')
  expect(text).toContain('Правильный ответ: red and blue')
})

test('[web-item-test/R6-S5] Rows that do not line up are not drawn', () => {
  const ok = ['correct', 'wrong', 'correct']
  const accepted = [['run'], ['red'], []]
  const answer = [[0], [0], []]
  const drawn = (props: Props) => {
    const view = show({ content: three, ...props })
    const count = screen.queryAllByRole('listitem').length
    view.unmount()
    return count
  }
  // marks of two, accepted answers of two, an answer of two
  expect(
    drawn({ answer, marks: ['correct', 'wrong'], acceptedAnswers: accepted }),
  ).toBe(0)
  expect(
    drawn({ answer, marks: ok, acceptedAnswers: [['run'], ['red']] }),
  ).toBe(0)
  expect(
    drawn({ answer: [[0], [0]], marks: ok, acceptedAnswers: accepted }),
  ).toBe(0)
  // a mark that is neither
  expect(
    drawn({
      answer,
      marks: ['correct', 'maybe', 'correct'],
      acceptedAnswers: accepted,
    }),
  ).toBe(0)
  // an accepted list that is not a list of strings
  expect(
    drawn({ answer, marks: ok, acceptedAnswers: [['run'], [1], []] }),
  ).toBe(0)
  expect(
    drawn({ answer, marks: ok, acceptedAnswers: [['run'], 'red', []] }),
  ).toBe(0)
  // valid inputs
  expect(drawn({ answer, marks: ok, acceptedAnswers: accepted })).toBe(3)
  // an answer[i] that is not an array reads "No answer"
  const view = show({
    content: three,
    answer: [[0], 'x', null],
    marks: ok,
    acceptedAnswers: accepted,
  })
  expect(rowsOf()).toHaveLength(3)
  expect(rowsOf()[1].textContent).toContain('No answer')
  view.unmount()
  // a content with no question never throws
  expect(
    drawn({
      content: { questions: [] },
      answer: [],
      marks: [],
      acceptedAnswers: [],
    }),
  ).toBe(0)
  expect(
    drawn({
      content: {} as TestContent,
      answer: [],
      marks: [],
      acceptedAnswers: [],
    }),
  ).toBe(0)
})
