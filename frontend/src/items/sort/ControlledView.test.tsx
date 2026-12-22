import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import i18next from 'i18next'
import { useLayoutEffect, useRef, useState } from 'react'
import { afterEach, expect, test, vi } from 'vitest'
import '../../i18n'
import { sortEntry, type SortContent } from './entry'

// The sort View in controlled mode (web-item-sort R5-S1, R5-S2 and R5-S9), over its entry.

afterEach(async () => {
  cleanup()
  await i18next.changeLanguage('en')
  vi.restoreAllMocks()
})

const View = sortEntry.View

const content: SortContent = {
  titles: ['Animals', 'Fruit'],
  words: ['pear', 'cat', 'apple', 'dog'],
}

const bankButtons = () =>
  Array.from(
    document.querySelectorAll<HTMLButtonElement>('ul[aria-label] button'),
  )
const bank = () => bankButtons().map((button) => button.textContent)
const columns = () => screen.getAllByRole('group')
const placed = (column: number) =>
  Array.from(columns()[column].querySelectorAll('li button')).map(
    (button) => button.textContent,
  )
const allPlaced = () => columns().map((_, column) => placed(column))
const word = (text: string) =>
  Array.from(document.querySelectorAll<HTMLButtonElement>('li button')).find(
    (node) => node.textContent === text,
  )!
const targets = () =>
  columns().map((group) => group.querySelector<HTMLButtonElement>('button')!)
const startAgain = () =>
  screen.getByRole('button', {
    name: /^(Start again|Начать заново)$/,
  }) as HTMLButtonElement
const press = (node: HTMLButtonElement, detail = 0) => {
  act(() => node.focus())
  fireEvent.click(node, { detail })
}
const put = (column: number, detail = 0) => press(targets()[column], detail)
const status = () =>
  screen.getByRole('status').textContent!.replace(/\u00a0/g, ' ')
const everything = () =>
  screen.getAllByRole<HTMLButtonElement>('button', { hidden: true })

// A parent that passes each report back as `answer`, as the answer frame does.
function Parent({
  content: shown = content,
  initial,
  report,
}: {
  content?: SortContent
  initial?: unknown
  report?: (value: string[][]) => void
}) {
  const [value, setValue] = useState(initial as string[][] | undefined)
  return (
    <View
      content={shown}
      lang="en"
      answer={value}
      onAnswer={(next) => {
        report?.(next)
        setValue(next)
      }}
      disabled={false}
      errors={{}}
    />
  )
}

test.each(['en', 'ru'])(
  '[web-item-sort/R5-S1] The controlled View shows the words of the answer and reports each change, UI language %s',
  async (ui) => {
    // given answer [["cat"], []] that the parent never changes
    await i18next.changeLanguage(ui)
    const answer = [['cat'], []]
    const onAnswer = vi.fn()
    const view = (disabled: boolean) => (
      <View
        content={content}
        lang="en"
        answer={answer}
        onAnswer={onAnswer}
        disabled={disabled}
        errors={{}}
      />
    )
    const { rerender } = render(view(false))

    // then the answer alone puts "cat" in Animals, and an answer that fits reports nothing
    expect(allPlaced()).toEqual([['cat'], []])
    expect(bank()).toEqual(['pear', 'apple', 'dog'])
    expect(onAnswer).not.toHaveBeenCalled()

    // and a pick alone reports nothing
    press(word('dog'))
    expect(onAnswer).not.toHaveBeenCalled()

    // and each action reports one list per column while the View keeps showing `answer`
    put(1)
    expect(onAnswer.mock.lastCall![0]).toEqual([['cat'], ['dog']])
    expect(allPlaced()).toEqual([['cat'], []])
    press(word('cat'))
    expect(onAnswer.mock.lastCall![0]).toEqual([[], []])
    press(startAgain())
    expect(onAnswer.mock.lastCall![0]).toEqual([[], []])
    expect(onAnswer).toHaveBeenCalledTimes(3)
    expect(allPlaced()).toEqual([['cat'], []])

    // and `disabled` disables every button, the pick staying shown
    press(word('pear'))
    rerender(view(true))
    expect(everything().length).toBe(7)
    expect(everything().every((node) => node.disabled)).toBe(true)
    expect(word('pear').getAttribute('aria-pressed')).toBe('true')
  },
)

test('[web-item-sort/R5-S1] With the reports passed back the placements, focus and status are those of R3', () => {
  render(<Parent />)

  // R3-S2: a second press cancels, another word moves the pick
  press(word('cat'))
  press(word('cat'))
  expect(word('cat').getAttribute('aria-pressed')).toBe('false')
  press(word('dog'))
  press(word('cat'))
  expect(word('dog').getAttribute('aria-pressed')).toBe('false')

  // R3-S3: focus goes to the word that took the place of the placed one
  put(0)
  expect(allPlaced()).toEqual([['cat'], []])
  expect(document.activeElement).toBe(word('apple'))
  expect(status()).toBe('“cat” put in “Animals”. It has 1 word.')

  // R3-S4: after the last word, focus goes to the word just placed
  for (const next of ['pear', 'apple', 'dog']) {
    press(word(next))
    put(next === 'dog' ? 0 : 1)
  }
  expect(document.activeElement).toBe(word('dog'))
  expect(status()).toContain('All words are placed.')
  expect(allPlaced()).toEqual([
    ['cat', 'dog'],
    ['pear', 'apple'],
  ])

  // R3-S5: a take-back goes by case, and a pending pick stays
  press(word('pear'))
  expect(document.activeElement).toBe(word('apple'))
  press(word('pear'))
  press(word('dog'))
  expect(document.activeElement).toBe(word('cat'))
  expect(word('pear').getAttribute('aria-pressed')).toBe('true')

  // R3-S6, R3-S8: "Start again"
  press(startAgain())
  expect(allPlaced()).toEqual([[], []])
  expect(bank()).toEqual(content.words)
  expect(document.activeElement).toBe(word('pear'))
  expect(status()).toBe('Started again. 0 of 4 words placed.')

  // R3-S9: the count line; R3-S16: the empty bank text
  for (const next of content.words) {
    press(word(next))
    put(0)
  }
  expect(columns()[0].textContent).toContain('4\u00a0words')
  expect(screen.getByText('All words are placed.')).toBeTruthy()
})

test('[web-item-sort/R5-S1] A missing answer shows every word in the bank and is reported once as empty lists', () => {
  const report = vi.fn()
  render(<Parent report={report} />)

  expect(bank()).toEqual(content.words)
  expect(report.mock.calls).toEqual([[[[], []]]])
  // the report writes no status and moves no focus
  expect(status()).toBe('')
  expect(document.activeElement).toBe(document.body)
})

test('[web-item-sort/R5-S1] A press made before the mount report has run is not reported over', () => {
  // The student takes a word back in the commit that draws it, before the View's mount effect
  // has run: that effect must keep the press and not report the old answer over it.
  const report = vi.fn()
  function Frame() {
    const box = useRef<HTMLDivElement>(null)
    useLayoutEffect(() => {
      box
        .current!.querySelector<HTMLButtonElement>('[role="group"] li button')!
        .click()
    }, [])
    return (
      <div ref={box}>
        <Parent initial={[['cat']]} report={report} />
      </div>
    )
  }
  render(<Frame />)

  expect(report.mock.calls).toEqual([[[[], []]]])
  expect(allPlaced()).toEqual([[], []])
})

test('[web-item-sort/R5-S1] Without `onAnswer` the View keeps its own state, whatever the other props', () => {
  render(
    <View
      content={content}
      lang="en"
      answer={[['cat'], []]}
      disabled
      errors={{ 0: ['REQUIRED'], 1: ['INVALID_TYPE'] }}
    />,
  )
  expect(allPlaced()).toEqual([[], []])
  press(word('dog'))
  put(1)
  expect(allPlaced()).toEqual([[], ['dog']])
  expect(document.querySelector('[aria-invalid]')).toBeNull()
})

test.each([
  {
    answer: [
      ['cat', 'bird', 'cat'],
      ['cat', 'dog'],
    ],
    reported: [['cat'], ['dog']],
  },
  { answer: [['cat']], reported: [['cat'], []] },
  { answer: [['cat'], ['dog'], ['pear']], reported: [['cat'], ['dog']] },
  { answer: [null, ['apple']], reported: [[], ['apple']] },
  { answer: [['pear', 5], 'x'], reported: [['pear'], []] },
])(
  '[web-item-sort/R5-S2] An answer that does not fit is fitted by word text and reported: $answer',
  ({ answer, reported }) => {
    const report = vi.fn()
    render(<Parent initial={answer} report={report} />)

    expect(allPlaced()).toEqual(reported)
    expect(report.mock.calls).toEqual([[reported]])
    expect(bank()).toEqual(
      content.words.filter((w) => !reported.flat().includes(w)),
    )
  },
)

test('[web-item-sort/R5-S2] A word that left the content is dropped with the pick, and never reported', () => {
  const report = vi.fn()
  const view = (words: string[]) => (
    <Parent
      content={{ ...content, words }}
      initial={[['cat'], ['dog']]}
      report={report}
    />
  )
  const { rerender } = render(view(content.words))
  press(word('apple'))
  expect(report).not.toHaveBeenCalled()

  rerender(view(['pear', 'cats', 'apple', 'dog']))

  expect(allPlaced()).toEqual([[], ['dog']])
  expect(bank()).toEqual(['pear', 'cats', 'apple'])
  expect(
    bankButtons().map((node) => node.getAttribute('aria-pressed')),
  ).toEqual(['false', 'false', 'false'])
  expect(report.mock.calls).toEqual([[[[], ['dog']]]])
})

test('[web-item-sort/R5-S2] The list of a removed column is removed with it', () => {
  const report = vi.fn()
  const view = (titles: string[]) => (
    <Parent
      content={{ ...content, titles }}
      initial={[['cat'], ['dog'], ['pear']]}
      report={report}
    />
  )
  const { rerender } = render(view(['Animals', 'Fruit', 'Trees']))
  press(word('apple'))
  expect(report).not.toHaveBeenCalled()

  rerender(view(['Animals', 'Trees']))

  expect(allPlaced()).toEqual([['cat'], ['pear']])
  expect(bank()).toEqual(['apple', 'dog'])
  expect(word('apple').getAttribute('aria-pressed')).toBe('false')
  expect(report.mock.calls).toEqual([[[['cat'], ['pear']]]])
})

test('[web-item-sort/R5-S9] A focus move after a pointer press carries preventScroll, after a key press it does not', () => {
  render(<Parent />)
  const focus = vi.spyOn(HTMLElement.prototype, 'focus')
  const moved = () => focus.mock.calls.filter((call) => call.length > 0)
  const click = (node: HTMLButtonElement, detail: number) => {
    focus.mockClear()
    fireEvent.click(node, { detail })
  }

  // by a pointer: "Put here", a placed word, "Start again"
  click(word('cat'), 1)
  click(targets()[0], 1)
  expect(moved()).toEqual([[{ preventScroll: true }]])
  click(word('cat'), 1)
  expect(moved()).toEqual([[{ preventScroll: true }]])
  click(word('dog'), 1)
  click(targets()[0], 1)
  click(startAgain(), 1)
  expect(moved()).toEqual([[{ preventScroll: true }]])

  // from the keyboard: the same three, never with `preventScroll`
  click(word('cat'), 0)
  click(targets()[0], 0)
  expect(focus.mock.calls).toEqual([[undefined]])
  click(word('cat'), 0)
  expect(focus.mock.calls).toEqual([[undefined]])
  click(word('dog'), 0)
  click(targets()[0], 0)
  click(startAgain(), 0)
  expect(focus.mock.calls).toEqual([[undefined]])
})
