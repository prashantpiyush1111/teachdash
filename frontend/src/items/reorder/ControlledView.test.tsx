import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'
import i18next from 'i18next'
import { useState } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import '../../i18n'
import { reorderEntry, type ReorderContent } from './entry'

// The controlled View of a reorder item over `string[][]` (web-item-reorder R5-S1, R5-S7,
// R5-S10) and the scroll rule of its focus moves (R3-S17, component part).

beforeEach(async () => {
  await i18next.changeLanguage('en')
})

afterEach(async () => {
  cleanup()
  await i18next.changeLanguage('en')
  vi.restoreAllMocks()
})

const View = reorderEntry.View

const CONTENT: ReorderContent = {
  mode: 'words',
  entries: [
    { units: ['apples', 'I', 'green', 'like'] },
    { units: ['books', 'She', 'reads'] },
  ],
}
const EQUAL: ReorderContent = {
  mode: 'words',
  entries: [{ units: ['go', 'went', 'go'] }],
}

// A parent that stores what the View reports, as the answer frame does.
function Stored({
  content,
  start,
  report,
}: {
  content: ReorderContent
  start?: unknown
  report: (value: string[][]) => void
}) {
  const [answer, setAnswer] = useState(start)
  return (
    <View
      content={content}
      lang="en"
      answer={answer as string[][]}
      onAnswer={(value: string[][]) => {
        report(value)
        setAnswer(value)
      }}
      disabled={false}
      errors={{}}
    />
  )
}

const lines = () =>
  screen.getAllByRole('list', { name: /^(Your answer|Ваш ответ)$/ })
const banks = () =>
  screen.getAllByRole('list', { name: /(to choose from|на выбор)$/ })
const texts = (list: HTMLElement) =>
  within(list)
    .queryAllByRole('button')
    .map((button) => button.textContent)
const unit = (list: HTMLElement, name: string, nth = 0) =>
  within(list).getAllByRole('button', { name })[nth]
const press = (list: HTMLElement, name: string, nth = 0) =>
  fireEvent.click(unit(list, name, nth))
const status = () => screen.getByRole('status').textContent
const startAgain = (nth = 0) =>
  screen.getAllByRole('button', { name: /^(Start again|Начать заново)$/ })[nth]
const focused = () => {
  const node = document.activeElement as HTMLElement
  return [
    node.closest('ol, ul')?.getAttribute('aria-label') ?? node.tagName,
    node.textContent,
  ]
}

test.each([{ ui: 'en' }, { ui: 'ru' }])(
  '[web-item-reorder/R5-S1] The controlled View shows the answer, reports nothing for a fitting value and follows the parent, UI language $ui',
  async ({ ui }) => {
    // given a parent that keeps the answer as it is
    await i18next.changeLanguage(ui)
    const report = vi.fn()
    const answer = [['I', 'like'], []]
    const view = () => (
      <View
        content={CONTENT}
        lang="en"
        answer={answer}
        onAnswer={report}
        disabled={false}
        errors={{}}
      />
    )

    // when the View is shown
    const { unmount } = render(view())

    // then the lines and the banks are those of the answer, with no report and no status
    expect(lines().map(texts)).toEqual([['I', 'like'], []])
    expect(banks().map(texts)).toEqual([
      ['apples', 'green'],
      ['books', 'She', 'reads'],
    ])
    expect(report).not.toHaveBeenCalled()
    expect(status()).toBe('')

    // and a press reports once, and the line still reads as the parent's answer
    press(banks()[0], 'green')
    expect(report).toHaveBeenCalledTimes(1)
    expect(report).toHaveBeenCalledWith([['I', 'like', 'green'], []])
    expect(texts(lines()[0])).toEqual(['I', 'like'])
    unmount()

    // and with a parent that stores the value the line follows
    const stored = vi.fn()
    render(<Stored content={CONTENT} start={answer} report={stored} />)
    expect(stored).not.toHaveBeenCalled()
    press(banks()[0], 'green')
    expect(stored).toHaveBeenCalledTimes(1)
    expect(texts(lines()[0])).toEqual(['I', 'like', 'green'])
  },
)

test.each([
  { given: undefined, fitted: [[], []] },
  { given: 'x', fitted: [[], []] },
  { given: [null, ['She']], fitted: [[], ['She']] },
  { given: [['I', 'I', 'nope', 'like']], fitted: [['I', 'like'], []] },
  { given: [['I'], [], ['x']], fitted: [['I'], []] },
])(
  '[web-item-reorder/R5-S1] A value that does not fit is reported once on mount: $given',
  ({ given, fitted }) => {
    // given a stored value that does not fit the content
    const report = vi.fn()

    // when the View is shown
    render(<Stored content={CONTENT} start={given} report={report} />)

    // then one list of texts per entry is reported once, shown, and nothing is announced
    expect(report).toHaveBeenCalledTimes(1)
    expect(report).toHaveBeenCalledWith(fitted)
    expect(lines().map(texts)).toEqual(fitted)
    expect(status()).toBe('')
  },
)

test('[web-item-reorder/R5-S7] Equal units keep their slots when the parent echoes the report', () => {
  // given one entry go, went, go over a parent that stores the value
  render(<Stored content={EQUAL} report={vi.fn()} />)

  // when the third "go" is pressed, then the first
  press(banks()[0], 'go', 1)
  press(banks()[0], 'go', 0)

  // then the line reads go, go and the bank went
  expect(texts(lines()[0])).toEqual(['go', 'go'])
  expect(texts(banks()[0])).toEqual(['went'])
  const [slotThree, slotOne] = within(lines()[0]).getAllByRole('button')

  // and taking back the unit of slot 3 keeps the one of slot 1, which has focus
  fireEvent.click(slotThree)
  expect(texts(banks()[0])).toEqual(['went', 'go'])
  expect(texts(lines()[0])).toEqual(['go'])
  expect(document.activeElement).toBe(slotOne)

  // and taking back the last one puts focus on it, first in the bank
  fireEvent.click(slotOne)
  expect(texts(banks()[0])).toEqual(['go', 'went', 'go'])
  expect(document.activeElement).toBe(
    within(banks()[0]).getAllByRole('button')[0],
  )
})

test('[web-item-reorder/R5-S7] A value from outside takes the lowest free places', () => {
  // given a stored answer went, go
  const report = vi.fn()

  // when the View is shown
  render(<Stored content={EQUAL} start={[['went', 'go']]} report={report} />)

  // then the line reads it, one "go" is in the bank (the third slot) and nothing is reported
  expect(texts(lines()[0])).toEqual(['went', 'go'])
  expect(texts(banks()[0])).toEqual(['go'])
  press(lines()[0], 'go')
  expect(texts(banks()[0])).toEqual(['go', 'go'])
  expect(report).toHaveBeenCalledTimes(1)
})

test('[web-item-reorder/R5-S7] Of equal units a value from outside takes the first slot', () => {
  // given a stored answer of one "go", received as go, went, go
  // when the View is shown
  render(<Stored content={EQUAL} start={[['go']]} report={vi.fn()} />)

  // then the first slot is in the line (the third one would leave go, went in the bank)
  expect(texts(lines()[0])).toEqual(['go'])
  expect(texts(banks()[0])).toEqual(['went', 'go'])
})

test('[web-item-reorder/R5-S7] A change of the units refits the value once and keeps the status', () => {
  // given "go" and "go" placed
  const report = vi.fn()
  const { rerender } = render(<Stored content={EQUAL} report={report} />)
  press(banks()[0], 'go', 1)
  press(banks()[0], 'go', 0)
  const said = status()
  report.mockClear()

  // when the units of the entry change
  rerender(
    <Stored
      content={{ mode: 'words', entries: [{ units: ['goes', 'went', 'go'] }] }}
      report={report}
    />,
  )

  // then the one "go" that is still a unit stays, it is reported once and the status is kept
  expect(report).toHaveBeenCalledTimes(1)
  expect(report).toHaveBeenCalledWith([['go']])
  expect(texts(lines()[0])).toEqual(['go'])
  expect(texts(banks()[0])).toEqual(['goes', 'went'])
  expect(status()).toBe(said)
})

// The presses of R3-S3 to R3-S8 in exercise 1 with exercise 2 holding "She": the units placed
// first, the press, then the line, the bank, the focus and the status.
const ALL = ['apples', 'I', 'green', 'like']
const line = 'Your answer'
const bank = 'Words to choose from'
const at = (position: number) => `Placed at position ${position} of 4.`
const back = (count: number) => `Taken back. ${count} of 4 placed.`
const again = 'Started again. 0 of 4 placed.'
type Press = { in: 'line' | 'bank'; name: string } | 'start'
const cases: {
  from: string[]
  press: Press
  line: string[]
  bank: string[]
  focus: [string, string]
  say: string
}[] = [
  // R3-S3
  {
    from: [],
    press: { in: 'bank', name: 'I' },
    line: ['I'],
    bank: ['apples', 'green', 'like'],
    focus: [bank, 'green'],
    say: at(1),
  },
  {
    from: [],
    press: { in: 'bank', name: 'apples' },
    line: ['apples'],
    bank: ['I', 'green', 'like'],
    focus: [bank, 'I'],
    say: at(1),
  },
  {
    from: [],
    press: { in: 'bank', name: 'like' },
    line: ['like'],
    bank: ['apples', 'I', 'green'],
    focus: [bank, 'green'],
    say: at(1),
  },
  // R3-S4
  {
    from: ['apples', 'I', 'green'],
    press: { in: 'bank', name: 'like' },
    line: ALL,
    bank: [],
    focus: [line, 'like'],
    say: `${at(4)} All words are placed.`,
  },
  // R3-S5
  {
    from: ['I', 'green', 'like', 'apples'],
    press: { in: 'line', name: 'green' },
    line: ['I', 'like', 'apples'],
    bank: ['green'],
    focus: [line, 'like'],
    say: back(3),
  },
  {
    from: ['I', 'green', 'like', 'apples'],
    press: { in: 'line', name: 'I' },
    line: ['green', 'like', 'apples'],
    bank: ['I'],
    focus: [line, 'green'],
    say: back(3),
  },
  {
    from: ['I', 'green', 'like', 'apples'],
    press: { in: 'line', name: 'apples' },
    line: ['I', 'green', 'like'],
    bank: ['apples'],
    focus: [line, 'like'],
    say: back(3),
  },
  // R3-S6
  {
    from: ['green'],
    press: { in: 'line', name: 'green' },
    line: [],
    bank: ALL,
    focus: [bank, 'green'],
    say: back(0),
  },
  // R3-S8, the second with the bank empty
  {
    from: ['green', 'I'],
    press: 'start',
    line: [],
    bank: ALL,
    focus: [bank, 'apples'],
    say: again,
  },
  {
    from: ALL,
    press: 'start',
    line: [],
    bank: ALL,
    focus: [bank, 'apples'],
    say: again,
  },
]

test.each(cases)(
  '[web-item-reorder/R5-S10] With a storing parent focus, status and value hold: $from then $press',
  (one) => {
    // given exercise 1 holding the units of the case and exercise 2 holding "She"
    const report = vi.fn()
    render(
      <Stored content={CONTENT} start={[one.from, ['She']]} report={report} />,
    )
    expect(report).not.toHaveBeenCalled()

    // when the press is made
    if (one.press === 'start') fireEvent.click(startAgain(0))
    else {
      const list = one.press.in === 'line' ? lines()[0] : banks()[0]
      press(list, one.press.name)
    }

    // then the line, the bank, the focus and the status are those of the local scenario
    expect(texts(lines()[0])).toEqual(one.line)
    expect(texts(banks()[0])).toEqual(one.bank)
    expect(focused()).toEqual(one.focus)
    expect(status()).toBe(`Exercise 1: ${one.say}`)
    // and one report, which leaves exercise 2 as it was
    expect(report).toHaveBeenCalledTimes(1)
    expect(report).toHaveBeenCalledWith([one.line, ['She']])
    expect(texts(lines()[1])).toEqual(['She'])
  },
)

test.each([{ mode: 'local' }, { mode: 'controlled' }])(
  '[web-item-reorder/R3-S17] A focus move after a pointer press carries preventScroll, a key press does not ($mode)',
  ({ mode }) => {
    // given the View, and every focus call recorded
    render(
      mode === 'local' ? (
        <View content={CONTENT} lang="en" />
      ) : (
        <Stored content={CONTENT} report={vi.fn()} />
      ),
    )
    const focus = vi.spyOn(HTMLElement.prototype, 'focus')
    const presses = [
      () => unit(banks()[0], 'I'),
      () => unit(lines()[0], 'I'),
      () => unit(banks()[0], 'green'),
      () => startAgain(0),
    ]

    // when a unit is placed, taken back and "Start again" is pressed by a pointer
    for (const node of presses) {
      focus.mockClear()
      fireEvent.click(node(), { detail: 1 })

      // then the focus call does not scroll
      expect(focus.mock.calls).toEqual([[{ preventScroll: true }]])
    }

    // and by a key press, which lets the browser scroll the target into view
    for (const node of presses) {
      focus.mockClear()
      fireEvent.click(node(), { detail: 0 })
      expect(focus.mock.calls).toEqual([[undefined]])
    }
  },
)
