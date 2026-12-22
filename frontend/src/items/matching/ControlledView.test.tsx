import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import i18next from 'i18next'
import { useState } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import '../../i18n'
import { matchingEntry, type MatchingContent } from './entry'

// The matching View in controlled mode and the entry's check (web-item-matching R5-S1, R5-S2,
// R5-S3 and R6-S5, the component parts), over its entry.

beforeEach(async () => {
  await i18next.changeLanguage('en')
})

afterEach(async () => {
  cleanup()
  await i18next.changeLanguage('en')
  vi.restoreAllMocks()
})

const View = matchingEntry.View
const check = matchingEntry.check!
type Answer = (string | null)[]

const content: MatchingContent = {
  left: ['apple', 'dog', 'house'],
  right: ['дом', 'яблоко', 'собака'],
}
const content4: MatchingContent = {
  left: ['apple', 'dog', 'house', 'tree'],
  right: ['дерево', 'дом', 'собака', 'яблоко'],
}

const item = (name: string) =>
  screen.getByRole('button', {
    name: new RegExp(`^${name}(, .+)?$`),
  })
const press = (name: string) => fireEvent.click(item(name))
const badge = (name: string) =>
  item(name).querySelector('[aria-hidden="true"]')?.textContent ?? null
const status = () => screen.getByRole('status').textContent

// A parent that keeps the answer the View reports, as the answer frame does.
function Parent({
  start,
  onAnswer,
  data = content,
  disabled = false,
}: {
  start?: Answer
  onAnswer?: (value: Answer) => void
  data?: MatchingContent
  disabled?: boolean
}) {
  const [answer, setAnswer] = useState<Answer | undefined>(start)
  return (
    <View
      content={data}
      lang="en"
      answer={answer}
      onAnswer={(value) => {
        onAnswer?.(value)
        setAnswer(value)
      }}
      disabled={disabled}
      errors={{}}
    />
  )
}

test.each([
  { ui: 'en', dog: 'dog', cow: 'собака' },
  { ui: 'ru', dog: 'dog', cow: 'собака' },
])(
  '[web-item-matching/R5-S1] The controlled View shows the answer by right text and reports the fitted array, UI language $ui',
  async ({ ui }) => {
    await i18next.changeLanguage(ui)
    const onAnswer = vi.fn()
    const view = (disabled: boolean) => (
      <View
        content={content}
        lang="en"
        answer={['яблоко', null, 'дом']}
        onAnswer={onAnswer}
        disabled={disabled}
        errors={{}}
      />
    )
    const { rerender } = render(view(false))

    // the badges come from `answer` alone and a fitting answer makes no call on mount
    expect(badge('apple')).toBe('1')
    expect(badge('яблоко')).toBe('1')
    expect(badge('house')).toBe('2')
    expect(badge('дом')).toBe('2')
    expect(badge('dog')).toBeNull()
    expect(badge('собака')).toBeNull()
    expect(onAnswer).not.toHaveBeenCalled()

    // a pair reports the whole array of right texts and the View keeps showing `answer`
    press('dog')
    press('собака')
    expect(onAnswer).toHaveBeenCalledTimes(1)
    expect(onAnswer).toHaveBeenCalledWith(['яблоко', 'собака', 'дом'])
    expect(badge('dog')).toBeNull()

    // disabled: every button is natively disabled
    rerender(view(true))
    expect(
      screen
        .getAllByRole('button')
        .every((b) => (b as HTMLButtonElement).disabled),
    ).toBe(true)
  },
)

test('[web-item-matching/R5-S1] A pending pick survives disabled and keeps aria-pressed', () => {
  const onAnswer = vi.fn()
  const view = (disabled: boolean) => (
    <View
      content={content}
      lang="en"
      answer={['яблоко', null, 'дом']}
      onAnswer={onAnswer}
      disabled={disabled}
      errors={{}}
    />
  )
  const { rerender } = render(view(false))
  press('dog')
  rerender(view(true))
  const dog = item('dog') as HTMLButtonElement
  expect(dog.disabled).toBe(true)
  expect(dog.getAttribute('aria-pressed')).toBe('true')
  expect(item('apple').hasAttribute('aria-pressed')).toBe(false)
})

test('[web-item-matching/R5-S1] A missing, short, long or stale answer shows the uncovered items unpaired and reports the fitted array', () => {
  const run = (answer: unknown) => {
    const onAnswer = vi.fn()
    render(
      <View
        content={content}
        lang="en"
        answer={answer as Answer}
        onAnswer={onAnswer}
        errors={{}}
      />,
    )
    const badges = ['apple', 'dog', 'house'].map(badge)
    const calls = onAnswer.mock.calls.map((call) => call[0])
    cleanup()
    return { badges, calls }
  }
  expect(run(undefined)).toEqual({
    badges: [null, null, null],
    calls: [[null, null, null]],
  })
  expect(run([])).toEqual({
    badges: [null, null, null],
    calls: [[null, null, null]],
  })
  expect(run(['яблоко'])).toEqual({
    badges: ['1', null, null],
    calls: [['яблоко', null, null]],
  })
  expect(run(['яблоко', null, 'дом', 'x'])).toEqual({
    badges: ['1', null, '2'],
    calls: [['яблоко', null, 'дом']],
  })
  // a text that is not a right item, not a string, or repeated by a later left item
  expect(run(['яблоко', 'x', 7])).toEqual({
    badges: ['1', null, null],
    calls: [['яблоко', null, null]],
  })
  expect(run(['яблоко', 'яблоко', null])).toEqual({
    badges: ['1', null, null],
    calls: [['яблоко', null, null]],
  })
})

test('[web-item-matching/R5-S1] A change of the left count reports the fitted array once, a press before the report is not overwritten', () => {
  const onAnswer = vi.fn()
  const { rerender } = render(
    <View
      content={content}
      lang="en"
      answer={['яблоко', 'собака', 'дом']}
      onAnswer={onAnswer}
      errors={{}}
    />,
  )
  expect(onAnswer).not.toHaveBeenCalled()
  rerender(
    <View
      content={content4}
      lang="en"
      answer={['яблоко', 'собака', 'дом']}
      onAnswer={onAnswer}
      errors={{}}
    />,
  )
  expect(onAnswer).toHaveBeenCalledTimes(1)
  expect(onAnswer).toHaveBeenCalledWith(['яблоко', 'собака', 'дом', null])
  cleanup()

  // a press made before the content changes is the answer that stands (the parent has not
  // handed it back yet): the effect fits the press and does not report the old answer over it
  const second = vi.fn()
  const stored: Answer = ['яблоко', 'собака', 'дом']
  const view = (data: MatchingContent) => (
    <View
      content={data}
      lang="en"
      answer={stored}
      onAnswer={second}
      errors={{}}
    />
  )
  const again = render(view(content))
  press('apple')
  expect(second).toHaveBeenLastCalledWith([null, 'собака', 'дом'])
  again.rerender(view(content4))
  expect(second).toHaveBeenCalledTimes(2)
  expect(second).toHaveBeenLastCalledWith([null, 'собака', 'дом', null])
})

test('[web-item-matching/R5-S1] Without onAnswer the View keeps its own state and sends nothing', () => {
  const requests = vi.spyOn(globalThis, 'fetch')
  const { container } = render(
    <View
      content={content}
      lang="en"
      answer={['яблоко', 'собака', 'дом']}
      disabled
      errors={{ 0: ['REQUIRED'] }}
    />,
  )
  // the props are ignored: nothing is paired and nothing is disabled or marked
  expect(badge('apple')).toBeNull()
  expect((item('apple') as HTMLButtonElement).disabled).toBe(false)
  press('apple')
  press('яблоко')
  expect(badge('apple')).toBe('1')
  expect(container.querySelector('[aria-invalid]')).toBeNull()
  expect(requests).not.toHaveBeenCalled()
  // and the markup holds no answer key: no data attribute, no attribute value with "correct"
  for (const element of container.querySelectorAll('*')) {
    expect(
      element.getAttributeNames().filter((name) => name.startsWith('data-')),
    ).toEqual([])
    for (const name of element.getAttributeNames()) {
      expect(element.getAttribute(name)!.toLowerCase()).not.toContain('correct')
    }
  }
})

test('[web-item-matching/R5-S2] The reported array is the right text of each left item in the left order', () => {
  // given the pairs made in the order house, apple, dog
  const onAnswer = vi.fn()
  render(<Parent onAnswer={onAnswer} />)
  press('house')
  press('дом')
  press('apple')
  press('яблоко')
  press('dog')
  press('собака')

  // then the last report is the array in left order, never the order of the presses or indexes
  expect(onAnswer.mock.calls.map((call) => call[0])).toEqual([
    [null, null, null],
    [null, null, 'дом'],
    ['яблоко', null, 'дом'],
    ['яблоко', 'собака', 'дом'],
  ])
  // and the numbers follow the presses
  expect([badge('house'), badge('apple'), badge('dog')]).toEqual([
    '1',
    '2',
    '3',
  ])

  // and the items are native buttons of type button with no key handler of the page, so Enter
  // and Space never submit a form
  const submit = vi.fn((event: { preventDefault: () => void }) =>
    event.preventDefault(),
  )
  const { container } = render(
    <form onSubmit={submit}>
      <Parent />
    </form>,
  )
  for (const button of container.querySelectorAll('button')) {
    expect(button.getAttribute('type')).toBe('button')
  }
  const first = container.querySelector('button')!
  fireEvent.keyDown(first, { key: 'Enter' })
  fireEvent.keyDown(first, { key: ' ' })
  expect(submit).not.toHaveBeenCalled()
})

test('[web-item-matching/R5-S3] The check marks every unpaired, stale or repeated left item and returns nothing when all are paired', () => {
  const required = { 1: ['REQUIRED'] }
  expect(check(['яблоко', null, 'дом'], content)).toEqual(required)
  expect(check(['яблоко', 'x', 'дом'], content)).toEqual(required)
  expect(check(['яблоко', 'яблоко', 'дом'], content)).toEqual(required)
  expect(check(['яблоко', 'собака', 'дом'], content)).toBeUndefined()
  // every unpaired item is marked, not only the first
  expect(check([null, null, null], content)).toEqual({
    0: ['REQUIRED'],
    1: ['REQUIRED'],
    2: ['REQUIRED'],
  })
  // a short or missing array leaves the uncovered items unpaired, and nothing throws
  expect(check(['яблоко'], content)).toEqual({
    1: ['REQUIRED'],
    2: ['REQUIRED'],
  })
  expect(check(undefined as unknown as Answer, content)).toEqual({
    0: ['REQUIRED'],
    1: ['REQUIRED'],
    2: ['REQUIRED'],
  })
  // a content with no left item, or none at all
  expect(check([], { left: [], right: [] })).toBeUndefined()
  expect(check(['x'], { left: [], right: [] })).toBeUndefined()
  expect(() => check([], undefined as unknown as MatchingContent)).not.toThrow()
})

test('[web-item-matching/R5-S3] A pending pick is left as it is by the check', () => {
  // the pick is no part of the value, so the check ignores it; a View with a pick keeps it
  render(<Parent start={['яблоко', null, null]} />)
  press('dog')
  expect(item('dog').getAttribute('aria-pressed')).toBe('true')
  expect(check(['яблоко', null, null], content)).toEqual({
    1: ['REQUIRED'],
    2: ['REQUIRED'],
  })
  expect(item('dog').getAttribute('aria-pressed')).toBe('true')
})

test('[web-item-matching/R6-S5] A stored answer shows dense numbers in left order, no call, no status; later pairs take the lowest free number', () => {
  const onAnswer = vi.fn()
  render(
    <View
      content={content4}
      lang="en"
      answer={['яблоко', null, 'дом', 'дерево']}
      onAnswer={onAnswer}
      errors={{}}
    />,
  )
  // the k-th paired left item is pair k, on both items of the pair
  expect(['apple', 'house', 'tree'].map(badge)).toEqual(['1', '2', '3'])
  expect(['яблоко', 'дом', 'дерево'].map(badge)).toEqual(['1', '2', '3'])
  expect(badge('dog')).toBeNull()
  expect(onAnswer).not.toHaveBeenCalled()
  expect(status()).toBe('')
})

test('[web-item-matching/R6-S5] A pair made afterwards takes the lowest free number and the echo does not renumber', () => {
  render(<Parent start={['яблоко', null, 'дом', 'дерево']} data={content4} />)
  // the pair of "dog" takes the lowest free number, 4, and the others keep theirs
  press('dog')
  press('собака')
  expect(['apple', 'dog', 'house', 'tree'].map(badge)).toEqual([
    '1',
    '4',
    '2',
    '3',
  ])
  expect(status()).toBe('Pair 4: dog and собака. All items are paired.')
  // an undo of pair 2 frees it for the next pair
  press('house')
  expect(badge('apple')).toBe('1')
  expect(badge('tree')).toBe('3')
  press('house')
  press('дом')
  expect(badge('house')).toBe('2')
})

test('[web-item-matching/R6-S5] A change of the answer from outside renumbers densely and the live region stays silent', () => {
  const onAnswer = vi.fn()
  const view = (answer: Answer) => (
    <View
      content={content4}
      lang="en"
      answer={answer}
      onAnswer={onAnswer}
      errors={{}}
    />
  )
  const { rerender } = render(view(['яблоко', null, 'дом', 'дерево']))
  press('dog')
  expect(status()).toBe('Selected: dog. Select its match.')
  // the answer is replaced from outside: the pairs are numbered densely, the status is not
  // written, and the pick is kept
  act(() => rerender(view([null, null, 'собака', 'яблоко'])))
  expect(['house', 'tree'].map(badge)).toEqual(['1', '2'])
  expect(status()).toBe('Selected: dog. Select its match.')
  // the pick is still on "dog", the item that holds it
  expect(item('dog').getAttribute('aria-pressed')).toBe('true')
  expect(item('apple').getAttribute('aria-pressed')).toBe('false')
  expect(onAnswer).not.toHaveBeenCalled()
})

test('[web-item-matching/R6-S5] A pair whose right text or left item vanished is dropped, and the fitted array is reported', () => {
  const onAnswer = vi.fn()
  const view = (data: MatchingContent, answer: Answer) => (
    <View
      content={data}
      lang="en"
      answer={answer}
      onAnswer={onAnswer}
      errors={{}}
    />
  )
  const { rerender } = render(view(content, ['яблоко', 'собака', 'дом']))
  // "собака" is reworded to "пёс": the pair of "dog" is dropped, the others stay, dense
  const reworded: MatchingContent = {
    left: content.left,
    right: ['дом', 'яблоко', 'пёс'],
  }
  rerender(view(reworded, ['яблоко', 'собака', 'дом']))
  expect([badge('apple'), badge('dog'), badge('house')]).toEqual([
    '1',
    null,
    '2',
  ])
  expect(status()).toBe('')
  // a removed left item: the left count changes, so the fitted array is reported
  onAnswer.mockClear()
  const fewer: MatchingContent = {
    left: ['apple', 'dog'],
    right: ['яблоко', 'собака'],
  }
  rerender(view(fewer, ['яблоко', 'собака', 'дом']))
  expect(onAnswer).toHaveBeenCalledTimes(1)
  expect(onAnswer).toHaveBeenCalledWith(['яблоко', 'собака'])
})
