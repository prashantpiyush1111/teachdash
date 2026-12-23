import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import i18next from 'i18next'
import { useLayoutEffect, useRef, useState } from 'react'
import { afterEach, expect, test, vi } from 'vitest'
import '../../i18n'
import { gapFillEntry, type GapFillContent } from './entry'

// The gap-fill View in controlled mode (web-student-content R4-S2), over its entry.

afterEach(async () => {
  cleanup()
  await i18next.changeLanguage('en')
})

const View = gapFillEntry.View
const content: GapFillContent = {
  segments: [
    { type: 'text', text: 'I ' },
    { type: 'gap' },
    { type: 'text', text: ' and ' },
    { type: 'gap' },
    { type: 'text', text: '.' },
  ],
}

function input(name: string) {
  return screen.getByRole('textbox', { name }) as HTMLInputElement
}

test('[web-student-content/R4-S2] The inputs show answer, keep no value of their own and report the whole array', () => {
  const onAnswer = vi.fn()
  const { rerender } = render(
    <View
      content={content}
      lang="en"
      answer={['go', 'x']}
      onAnswer={onAnswer}
      disabled={false}
      errors={{}}
    />,
  )
  expect(input('Gap 1').value).toBe('go')
  expect(input('Gap 2').value).toBe('x')
  // answer has the gap count: nothing is reported on mount
  expect(onAnswer).not.toHaveBeenCalled()

  fireEvent.change(input('Gap 2'), { target: { value: 'xy' } })
  expect(onAnswer).toHaveBeenCalledTimes(1)
  expect(onAnswer).toHaveBeenCalledWith(['go', 'xy'])
  // no value of its own: still the answer prop
  expect(input('Gap 2').value).toBe('x')

  // disabled: every input natively disabled
  rerender(
    <View
      content={content}
      lang="en"
      answer={['go', 'x']}
      onAnswer={onAnswer}
      disabled
      errors={{}}
    />,
  )
  expect(input('Gap 1').disabled).toBe(true)
  expect(input('Gap 2').disabled).toBe(true)

  // errors: Gap 2 marked and described by a message under the text
  rerender(
    <View
      content={content}
      lang="en"
      answer={['go', 'x']}
      onAnswer={onAnswer}
      disabled
      errors={{ 1: ['TOO_LONG'] }}
    />,
  )
  const marked = input('Gap 2')
  expect(marked.getAttribute('aria-invalid')).toBe('true')
  const message = document.getElementById(
    marked.getAttribute('aria-describedby')!,
  )!
  expect(message.textContent).toBe(
    'Gap 2: the answer is too long: at most 200 characters.',
  )
  expect(message.querySelector('svg')).not.toBeNull()
  expect(screen.queryByRole('alert')).toBeNull()
  expect(input('Gap 1').hasAttribute('aria-invalid')).toBe(false)
  expect(input('Gap 1').hasAttribute('aria-describedby')).toBe(false)

  // another code: "Gap n: " and the fieldErrors text
  rerender(
    <View
      content={content}
      lang="en"
      answer={['go', 'x']}
      onAnswer={onAnswer}
      errors={{ 1: ['INVALID_FORMAT'] }}
    />,
  )
  expect(
    document.getElementById(input('Gap 2').getAttribute('aria-describedby')!)!
      .textContent,
  ).toBe('Gap 2: This value is not valid. Check it.')
})

test('[web-student-content/R4-S2] In Russian the unit and its number are separated by a no-break space', async () => {
  await i18next.changeLanguage('ru')
  render(
    <View
      content={content}
      lang="ru"
      answer={['a', 'b']}
      onAnswer={() => {}}
      errors={{ 1: ['TOO_LONG'] }}
    />,
  )
  const message = document.getElementById(
    input('Пропуск 2').getAttribute('aria-describedby')!,
  )!
  expect(message.textContent).toBe(
    'Пропуск 2: ответ слишком длинный: не больше 200 символов.',
  )
})

test('[web-student-content/R4-S2] An answer missing or of another length is fitted and reported on mount and on a change of the gap count', () => {
  const onAnswer = vi.fn()
  render(<View content={content} lang="en" onAnswer={onAnswer} />)
  expect(onAnswer).toHaveBeenCalledTimes(1)
  expect(onAnswer).toHaveBeenLastCalledWith(['', ''])

  // longer answer: the first answers, extra ignored
  onAnswer.mockClear()
  cleanup()
  render(
    <View
      content={content}
      lang="en"
      answer={['a', 'b', 'c']}
      onAnswer={onAnswer}
    />,
  )
  expect(input('Gap 1').value).toBe('a')
  expect(input('Gap 2').value).toBe('b')
  expect(onAnswer).toHaveBeenCalledWith(['a', 'b'])

  // shorter answer: empty inputs for the rest
  onAnswer.mockClear()
  cleanup()
  const more: GapFillContent = {
    segments: [...content.segments, { type: 'gap' }],
  }
  const view = render(
    <View
      content={content}
      lang="en"
      answer={['a', 'b']}
      onAnswer={onAnswer}
    />,
  )
  expect(onAnswer).not.toHaveBeenCalled()
  // the gap count changes: the fitted array is reported again
  view.rerender(
    <View content={more} lang="en" answer={['a', 'b']} onAnswer={onAnswer} />,
  )
  expect(input('Gap 3').value).toBe('')
  expect(onAnswer).toHaveBeenCalledTimes(1)
  expect(onAnswer).toHaveBeenLastCalledWith(['a', 'b', ''])
})

test('[web-student-content/R4-S2] Without onAnswer it is the preview, whatever the other props', () => {
  render(
    <View
      content={content}
      lang="en"
      answer={['go', 'x']}
      disabled
      errors={{ 0: ['TOO_LONG'] }}
    />,
  )
  // own state, empty; not disabled, not marked, no message
  expect(input('Gap 1').value).toBe('')
  expect(input('Gap 1').disabled).toBe(false)
  expect(input('Gap 1').hasAttribute('aria-invalid')).toBe(false)
  expect(screen.queryByText(/too long/)).toBeNull()
  fireEvent.change(input('Gap 1'), { target: { value: 'z' } })
  expect(input('Gap 1').value).toBe('z')
})

test('[web-student-content/R4-S2] A keystroke made before the mount report has run is not reported over', () => {
  // The student types in the commit that draws the gaps, before the View's report effect has
  // run: that effect still sees no answer and must not report empty gaps over the text.
  const report = vi.fn()
  function Frame() {
    const box = useRef<HTMLDivElement>(null)
    const [answer, setAnswer] = useState<string[] | undefined>(undefined)
    useLayoutEffect(() => {
      const gap = box.current!.querySelector('input')!
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        'value',
      )!.set!.call(gap, 'Hello')
      gap.dispatchEvent(new Event('input', { bubbles: true }))
    }, [])
    return (
      <div ref={box}>
        <View
          content={content}
          lang="en"
          answer={answer}
          onAnswer={(value) => {
            report(value)
            setAnswer(value)
          }}
        />
      </div>
    )
  }
  render(<Frame />)

  expect(input('Gap 1').value).toBe('Hello')
  expect(report.mock.calls).toEqual([[['Hello', '']]])
})

const oneMore: GapFillContent = {
  segments: [...content.segments, { type: 'gap' }],
}
const oneLess: GapFillContent = { segments: [{ type: 'gap' }] }

test.each([
  {
    parent: 'keeps the old answer and a gap is added',
    typedIn: 'Gap 2',
    typed: ['go', 'xy'],
    body: oneMore,
    later: null,
    reported: ['go', 'xy', ''],
  },
  {
    parent: 'passes a different answer and a gap is added',
    typedIn: 'Gap 2',
    typed: ['go', 'xy'],
    body: oneMore,
    later: ['run', 'y'],
    reported: ['run', 'y', ''],
  },
  {
    parent: 'keeps the old answer and a gap is removed',
    typedIn: 'Gap 1',
    typed: ['xy', 'x'],
    body: oneLess,
    later: null,
    reported: ['xy'],
  },
])(
  '[web-student-content/R4-S2] After a keystroke a change of the gap count is reported when the parent $parent',
  ({ typedIn, typed, body, later, reported }) => {
    const onAnswer = vi.fn()
    const stored = ['go', 'x']
    const view = (shown: GapFillContent, answer: string[]) => (
      <View content={shown} lang="en" answer={answer} onAnswer={onAnswer} />
    )
    const { rerender } = render(view(content, stored))
    fireEvent.change(input(typedIn), { target: { value: 'xy' } })
    expect(onAnswer).toHaveBeenLastCalledWith(typed)

    // `null`: the parent still passes the very array the keystroke was made over
    rerender(view(body, later ?? stored))
    expect(onAnswer).toHaveBeenCalledTimes(2)
    expect(onAnswer).toHaveBeenLastCalledWith(reported)
  },
)
