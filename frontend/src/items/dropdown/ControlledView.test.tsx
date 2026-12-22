import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import i18next from 'i18next'
import { useLayoutEffect, useRef, useState } from 'react'
import { afterEach, expect, test, vi } from 'vitest'
import '../../i18n'
import { dropdownEntry, type DropdownContent } from './entry'

// The dropdown View in controlled mode and the entry's check (web-item-dropdown R5-S1, R5-S3,
// R5-S4), over its entry.

afterEach(async () => {
  cleanup()
  await i18next.changeLanguage('en')
})

const View = dropdownEntry.View
const content: DropdownContent = {
  segments: [
    { type: 'text', text: 'The cat ' },
    { type: 'gap', options: ['is', 'was', 'are'] },
    { type: 'text', text: ' here and the ' },
    { type: 'gap', options: ['dog', 'cat'] },
    { type: 'text', text: '.' },
  ],
}

const select = (name: string) =>
  screen.getByRole('combobox', { name }) as HTMLSelectElement
const shownText = (el: HTMLSelectElement) => el.selectedOptions[0].textContent

test.each([
  { ui: 'en', one: 'Gap 1', two: 'Gap 2', choose: 'Choose' },
  { ui: 'ru', one: 'Пропуск 1', two: 'Пропуск 2', choose: 'Выберите' },
])(
  '[web-item-dropdown/R5-S1] The controlled View shows the answer by option index, UI language $ui',
  async ({ ui, one, two, choose }) => {
    await i18next.changeLanguage(ui)
    const onAnswer = vi.fn()
    const { rerender, container } = render(
      <View
        content={content}
        lang="en"
        answer={[2, 0]}
        onAnswer={onAnswer}
        disabled={false}
        errors={{}}
      />,
    )
    expect(shownText(select(one))).toBe('are')
    expect(shownText(select(two))).toBe('dog')
    // answer has the gap count: nothing is reported on mount
    expect(onAnswer).not.toHaveBeenCalled()

    fireEvent.change(select(one), { target: { value: '1' } })
    fireEvent.change(select(two), { target: { value: '' } })
    expect(onAnswer).toHaveBeenCalledTimes(2)
    expect(onAnswer).toHaveBeenNthCalledWith(1, [1, 0])
    expect(onAnswer).toHaveBeenNthCalledWith(2, [2, null])
    // no value of its own: the selects still show the answer prop
    expect(shownText(select(one))).toBe('are')
    expect(shownText(select(two))).toBe('dog')

    rerender(
      <View
        content={content}
        lang="en"
        answer={[2, 0]}
        onAnswer={onAnswer}
        disabled
        errors={{}}
      />,
    )
    expect(select(one).disabled).toBe(true)
    expect(select(two).disabled).toBe(true)

    // a change of the gap count reports the fitted array
    onAnswer.mockClear()
    const three: DropdownContent = {
      segments: [...content.segments, { type: 'gap', options: ['x', 'y'] }],
    }
    rerender(
      <View
        content={three}
        lang="en"
        answer={[2, 0]}
        onAnswer={onAnswer}
        disabled={false}
        errors={{}}
      />,
    )
    expect(onAnswer).toHaveBeenLastCalledWith([2, 0, null])

    // the markup holds no `correct`
    expect(container.innerHTML).not.toContain('correct')

    // an answer missing, short, long or with indexes that have no option is fitted
    const cases: [unknown, (string | null)[], (number | null)[]][] = [
      [undefined, [choose, choose], [null, null]],
      [[], [choose, choose], [null, null]],
      [[2], ['are', choose], [2, null]],
      [[2, 0, 1], ['are', 'dog'], []],
      [
        [7, -1],
        [choose, choose],
        [null, null],
      ],
      [
        [1.5, null],
        [choose, choose],
        [null, null],
      ],
    ]
    cleanup()
    for (const [answer, texts, reported] of cases) {
      const report = vi.fn()
      const mounted = render(
        <View
          content={content}
          lang="en"
          answer={answer as (number | null)[]}
          onAnswer={report}
          disabled={false}
          errors={{}}
        />,
      )
      expect([shownText(select(one)), shownText(select(two))]).toEqual(texts)
      // the fitted array is reported when the View mounts with an answer that does not fit
      if (reported.length > 0) {
        expect(report).toHaveBeenCalledTimes(1)
        expect(report).toHaveBeenCalledWith(reported)
      } else {
        expect(report).toHaveBeenCalledTimes(1)
        expect(report).toHaveBeenCalledWith([2, 0])
      }
      mounted.unmount()
    }
  },
)

test('[web-item-dropdown/R5-S1] Without onAnswer the View keeps its own state, whatever the other props', () => {
  render(
    <View
      content={content}
      lang="en"
      answer={[2, 0]}
      disabled
      errors={{ 0: ['REQUIRED'] }}
    />,
  )
  const first = select('Gap 1')
  expect(first.disabled).toBe(false)
  expect(shownText(first)).toBe('Choose')
  expect(first.getAttribute('aria-invalid')).toBeNull()
  fireEvent.change(first, { target: { value: '1' } })
  expect(shownText(select('Gap 1'))).toBe('was')
  expect(screen.queryByText(/choose an option/)).toBeNull()
})

test('[web-item-dropdown/R5-S3] The check marks every gap with no valid choice', () => {
  const check = dropdownEntry.check!
  expect(check([null, 1], content)).toEqual({ 0: ['REQUIRED'] })
  expect(check([null, null], content)).toEqual({
    0: ['REQUIRED'],
    1: ['REQUIRED'],
  })
  expect(check([9, 0], content)).toEqual({ 0: ['REQUIRED'] })
  expect(check([2], content)).toEqual({ 1: ['REQUIRED'] })
  expect(check([2, 0], content)).toBeUndefined()
})

test.each([
  {
    ui: 'en',
    text: ['Gap 1: choose an option.', 'Gap 2: choose an option.'],
  },
  {
    ui: 'ru',
    text: ['Пропуск 1: выберите вариант.', 'Пропуск 2: выберите вариант.'],
  },
])(
  '[web-item-dropdown/R5-S3] The View marks each gap of errors and draws its message, UI language $ui',
  async ({ ui, text }) => {
    await i18next.changeLanguage(ui)
    const { container } = render(
      <View
        content={content}
        lang="en"
        answer={[null, null]}
        onAnswer={vi.fn()}
        disabled={false}
        errors={{ 0: ['REQUIRED'], 1: ['REQUIRED'] }}
      />,
    )
    const selects = screen.getAllByRole('combobox') as HTMLSelectElement[]
    expect(selects.map((s) => s.getAttribute('aria-invalid'))).toEqual([
      'true',
      'true',
    ])
    text.forEach((message, at) => {
      const node = screen.getByText(message)
      expect(selects[at].getAttribute('aria-describedby')).toBe(node.id)
      expect(node.querySelector('svg')).not.toBeNull()
      expect(node.closest('[role="alert"]')).toBeNull()
    })
    // one block under the text
    expect(
      screen
        .getByText(text[0])
        .parentElement!.contains(screen.getByText(text[1])),
    ).toBe(true)
    expect(container.querySelector('[role="alert"]')).toBeNull()
  },
)

// The frame's part: a new `errors` object for each failed send.
function Host({
  errors,
  start,
}: {
  errors: Record<number, string[]> | undefined
  start: (number | null)[]
}) {
  const [answer, setAnswer] = useState(start)
  return (
    <View
      content={content}
      lang="en"
      answer={answer}
      onAnswer={setAnswer}
      disabled={false}
      errors={errors}
    />
  )
}

test('[web-item-dropdown/R5-S4] A choice clears the mark of its gap only', () => {
  const errors = { 0: ['REQUIRED'], 1: ['REQUIRED'] }
  render(<Host errors={errors} start={[null, null]} />)
  expect(screen.getAllByText(/choose an option/)).toHaveLength(2)

  fireEvent.change(select('Gap 1'), { target: { value: '1' } })

  expect(select('Gap 1').getAttribute('aria-invalid')).toBeNull()
  expect(select('Gap 1').getAttribute('aria-describedby')).toBeNull()
  expect(screen.queryByText('Gap 1: choose an option.')).toBeNull()
  expect(select('Gap 2').getAttribute('aria-invalid')).toBe('true')
  expect(screen.getByText('Gap 2: choose an option.')).toBeTruthy()
})

test('[web-item-dropdown/R5-S4] A gap emptied again is marked at the next errors value', () => {
  const first = { 0: ['REQUIRED'] }
  const { rerender } = render(
    <View
      content={content}
      lang="en"
      answer={[null, 0]}
      onAnswer={vi.fn()}
      disabled={false}
      errors={first}
    />,
  )
  expect(select('Gap 1').getAttribute('aria-invalid')).toBe('true')

  // picked: the mark is hidden
  fireEvent.change(select('Gap 1'), { target: { value: '2' } })
  expect(select('Gap 1').getAttribute('aria-invalid')).toBeNull()

  // emptied again, then the check returns the same codes in a new object: the first commit
  // that carries it already draws the marked select (a layout effect sees it)
  rerender(
    <View
      content={content}
      lang="en"
      answer={[null, 0]}
      onAnswer={vi.fn()}
      disabled={false}
      errors={first}
    />,
  )
  // the same object is not a new value
  expect(select('Gap 1').getAttribute('aria-invalid')).toBeNull()
  act(() => {
    rerender(
      <View
        content={content}
        lang="en"
        answer={[null, 0]}
        onAnswer={vi.fn()}
        disabled={false}
        errors={{ 0: ['REQUIRED'] }}
      />,
    )
  })
  expect(select('Gap 1').getAttribute('aria-invalid')).toBe('true')
  expect(screen.getByText('Gap 1: choose an option.')).toBeTruthy()
})

test('[web-item-dropdown/R5-S4] The reset is derived during render, not in an effect', () => {
  // The parent's ref callback runs in the commit that applies the new errors, before any
  // effect: the first look after the new value must already find the marked select, as the
  // frame's focus effect does. The step goes straight from errors A to errors B.
  const looks: (Element | null)[] = []
  function Frame({ errors }: { errors: Record<number, string[]> }) {
    const ref = (node: HTMLDivElement | null) => {
      if (node) looks.push(node.querySelector('[aria-invalid="true"]'))
    }
    return (
      <div ref={ref}>
        <View
          content={content}
          lang="en"
          answer={[null, 0]}
          onAnswer={vi.fn()}
          disabled={false}
          errors={errors}
        />
      </div>
    )
  }
  const { rerender } = render(<Frame errors={{ 0: ['REQUIRED'] }} />)
  fireEvent.change(select('Gap 1'), { target: { value: '2' } })
  expect(select('Gap 1').getAttribute('aria-invalid')).toBeNull()
  looks.length = 0
  rerender(<Frame errors={{ 0: ['REQUIRED'] }} />)
  expect(looks[0]).not.toBeNull()
})

test('[web-item-dropdown/R5-S1] A pick made before the mount report has run is not reported over', () => {
  // The student picks in the commit that draws the select, before the View's mount effect has
  // run: that effect must keep the pick and not report the old answer over it.
  const seen: unknown[] = []
  function Frame() {
    const [value, setValue] = useState<(number | null)[] | undefined>(undefined)
    const box = useRef<HTMLDivElement>(null)
    useLayoutEffect(() => {
      const first = box.current!.querySelector('select')!
      first.value = '1'
      first.dispatchEvent(new Event('change', { bubbles: true }))
    }, [])
    return (
      <div ref={box}>
        <View
          content={content}
          lang="en"
          answer={value}
          onAnswer={(next) => {
            seen.push(next)
            setValue(next)
          }}
          disabled={false}
        />
      </div>
    )
  }
  render(<Frame />)
  expect(shownText(select('Gap 1'))).toBe('was')
  expect(seen[seen.length - 1]).toEqual([1, null])
})
