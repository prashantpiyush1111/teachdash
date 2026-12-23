import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import i18next from 'i18next'
import { StrictMode, useLayoutEffect, useRef, useState } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import '../../i18n'
import en from '../../i18n/en.json'
import { freeTextEntry, type FreeTextContent } from './entry'

// The controlled mode of the free-text View (web-item-free-text R5-S1, R5-S2 and the controlled
// blank prompt of R3-S7).

beforeEach(async () => {
  await i18next.changeLanguage('en')
})

afterEach(async () => {
  cleanup()
  await i18next.changeLanguage('en')
})

const View = freeTextEntry.View
const area = () =>
  screen.getByRole('textbox', {
    name: /Your answer|Ваш ответ/,
  }) as HTMLTextAreaElement
const counter = () =>
  (area().getAttribute('aria-describedby') ?? '')
    .split(' ')
    .filter(Boolean)
    .map((id) => document.getElementById(id)?.textContent)
    .join(' | ')
const status = () => screen.getByRole('status')

const R1: FreeTextContent = {
  prompt: 'Describe.',
  minLength: 50,
  maxLength: 500,
}

test.each(
  [
    ['undefined', undefined],
    ['null', null],
    ['a number', 5],
    ['an array', ['a']],
    ['an object', { a: 1 }],
  ].flatMap(([name, answer]) => [
    [name, 'en', '0 of 500, at least 50', answer],
    [name, 'ru', '0 из 500, не меньше 50', answer],
  ]),
)(
  '[web-item-free-text/R5-S1] A non-string answer (%s) shows an empty field and reports "" once, UI language %s',
  async (_name, ui, counted, answer) => {
    await i18next.changeLanguage(ui as string)
    const onAnswer = vi.fn()
    render(<View content={R1} lang="en" answer={answer} onAnswer={onAnswer} />)
    expect(area().value).toBe('')
    expect(counter()).toBe(counted)
    expect(onAnswer).toHaveBeenCalledTimes(1)
    expect(onAnswer).toHaveBeenCalledWith('')
  },
)

test.each([
  ['en', '13 of 500, at least 50'],
  ['ru', '13 из 500, не меньше 50'],
])(
  '[web-item-free-text/R5-S1] A string answer is shown exactly, counted, and nothing is reported on mount or rerender, UI language %s',
  async (ui, counted) => {
    await i18next.changeLanguage(ui)
    const onAnswer = vi.fn()
    const view = render(
      <View
        content={R1}
        lang="en"
        answer={'Hello\n  world'}
        onAnswer={onAnswer}
      />,
    )
    expect(area().value).toBe('Hello\n  world')
    expect(counter()).toBe(counted)
    view.rerender(
      <View content={R1} lang="en" answer="Another" onAnswer={onAnswer} />,
    )
    expect(area().value).toBe('Another')
    expect(onAnswer).not.toHaveBeenCalled()
    // the status holds no text at the mount
    expect(status().textContent).toBe('')
  },
)

test.each([
  ['without StrictMode', false],
  ['with StrictMode', true],
])(
  '[web-item-free-text/R5-S1] The report is made once per mount, %s, and a rerender with another non-string reports nothing',
  (_name, strict) => {
    const onAnswer = vi.fn()
    const ui = (answer: unknown) => {
      const view = (
        <View content={R1} lang="en" answer={answer} onAnswer={onAnswer} />
      )
      return strict ? <StrictMode>{view}</StrictMode> : view
    }
    const view = render(ui(undefined))
    expect(onAnswer).toHaveBeenCalledTimes(1)
    view.rerender(ui(null))
    view.rerender(ui(7))
    expect(onAnswer).toHaveBeenCalledTimes(1)
  },
)

test('[web-item-free-text/R5-S1] The View keeps no text of its own while onAnswer is given', () => {
  const onAnswer = vi.fn()
  render(<View content={R1} lang="en" answer="Old" onAnswer={onAnswer} />)
  fireEvent.change(area(), { target: { value: 'New' } })
  expect(onAnswer).toHaveBeenCalledWith('New')
  // the answer prop did not change, so the field still shows it
  expect(area().value).toBe('Old')
})

test('[web-item-free-text/R5-S2] Typing reports the text as typed and the status speaks only on a change of state', () => {
  const content: FreeTextContent = { prompt: 'P', minLength: 5, maxLength: 10 }
  const onAnswer = vi.fn()
  const mounted = render(
    <View content={content} lang="en" answer="" onAnswer={onAnswer} />,
  )
  const typed: string[] = []
  const spoken: string[] = []
  const counted: string[] = []
  const set = (value: string) => {
    fireEvent.change(area(), { target: { value } })
    typed.push(onAnswer.mock.lastCall?.[0])
    mounted.rerender(
      <View content={content} lang="en" answer={value} onAnswer={onAnswer} />,
    )
    spoken.push(status().textContent ?? '')
    counted.push(counter())
  }
  for (const value of [
    'abc',
    'abcde',
    '  abcde  ',
    'abc\ndef',
    '',
    'x'.repeat(11),
  ]) {
    set(value)
  }
  expect(typed).toEqual([
    'abc',
    'abcde',
    '  abcde  ',
    'abc\ndef',
    '',
    'x'.repeat(11),
  ])
  expect(onAnswer).toHaveBeenCalledTimes(6)
  // nothing is spoken at 'abc' (still short), and nothing new at the two texts that stay in
  // the limits: the status keeps the one message of the change
  expect(spoken[0]).toBe('')
  expect(spoken[1]).toBe(en.items.freeText.status.ok)
  expect(spoken[2]).toBe(spoken[1])
  expect(spoken[3]).toBe(spoken[1])
  expect(spoken[4]).toBe(en.items.freeText.status.short)
  expect(spoken[5]).toBe(en.items.freeText.status.over)
  // and the counter follows `answer` at every step
  expect(counted).toEqual([
    '3 of 10, at least 5',
    '5 of 10, at least 5',
    '9 of 10, at least 5',
    '7 of 10, at least 5',
    '0 of 10, at least 5',
    '11 of 10, 1 too many',
  ])
  // no key handler and no autocorrection attributes
  expect(area().hasAttribute('autocapitalize')).toBe(false)
  expect(area().hasAttribute('spellcheck')).toBe(false)
  expect(area().hasAttribute('autocorrect')).toBe(false)
})

test('[web-item-free-text/R5-S2] disabled goes to the text area', () => {
  render(
    <View content={R1} lang="en" answer="Text" onAnswer={() => {}} disabled />,
  )
  expect(area().disabled).toBe(true)
  expect(area().value).toBe('Text')
})

test('[web-item-free-text/R3-S7] A blank prompt with onAnswer shows the muted line and the text area', () => {
  const onAnswer = vi.fn()
  render(
    <View content={{ prompt: '' }} lang="en" answer="" onAnswer={onAnswer} />,
  )
  expect(screen.getByText(en.items.editor.preview.empty)).toBeTruthy()
  fireEvent.change(area(), { target: { value: 'a' } })
  expect(onAnswer).toHaveBeenCalledWith('a')
})

test('[web-item-free-text/R5-S1] A keystroke made before the report effect has run is not reported over', () => {
  // The student types in the commit that draws the field, before the View's report effect has
  // run: that effect still sees no answer and must not report "" over the text.
  const report = vi.fn()
  function Frame() {
    const box = useRef<HTMLDivElement>(null)
    const [answer, setAnswer] = useState<unknown>(undefined)
    useLayoutEffect(() => {
      const field = box.current!.querySelector('textarea')!
      Object.getOwnPropertyDescriptor(
        HTMLTextAreaElement.prototype,
        'value',
      )!.set!.call(field, 'Hello')
      field.dispatchEvent(new Event('input', { bubbles: true }))
    }, [])
    return (
      <div ref={box}>
        <View
          content={R1}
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

  expect(area().value).toBe('Hello')
  expect(report.mock.lastCall).toEqual(['Hello'])
})
