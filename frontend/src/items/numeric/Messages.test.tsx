import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import i18next from 'i18next'
import { useState, type ComponentProps } from 'react'
import { afterEach, beforeEach, expect, test } from 'vitest'
import '../../i18n'
import { numericEntry, type NumericContent } from './entry'

// The marked fields and messages of the numeric View (web-item-numeric R5-S8 by its codes, R5-S9
// and the component part of R5-S10).

beforeEach(async () => {
  await i18next.changeLanguage('en')
})

afterEach(async () => {
  cleanup()
  await i18next.changeLanguage('en')
})

const View = numericEntry.View

const three: NumericContent = {
  questions: [
    { text: 'A train covers 120 km in 2 hours. How fast is it?', unit: 'km/h' },
    { text: 'Freezing point of the solution?' },
    { text: 'How many wheels does a car have?' },
  ],
}

const inputs = () =>
  Array.from(document.querySelectorAll('input')) as HTMLInputElement[]
const invalids = () =>
  inputs().map((input) => input.getAttribute('aria-invalid'))

type Errors = ComponentProps<typeof View>['errors']

function Harness({ errors }: { errors?: Errors }) {
  const [answer, setAnswer] = useState<(string | null)[]>(['1', '2', '3'])
  return (
    <View
      content={three}
      lang="en"
      answer={answer}
      onAnswer={setAnswer}
      errors={errors}
    />
  )
}

test.each([
  {
    ui: 'en',
    number: 'Enter a number.',
    long: 'Enter a number of at most 32 characters.',
  },
  {
    ui: 'ru',
    number: 'Введите число.',
    long: 'Введите число не длиннее 32\u00a0символов.',
  },
])(
  '[web-item-numeric/R5-S8] Each code reads its own message, a code with no text reads "Enter a number.", UI language $ui',
  async ({ ui, number, long }) => {
    // given the codes TOO_LONG, INVALID_TYPE and one that has no text
    await i18next.changeLanguage(ui)

    // when the View shows them
    render(
      <Harness
        errors={{ 0: ['TOO_LONG'], 1: ['INVALID_TYPE'], 2: ['NO_SUCH_CODE'] }}
      />,
    )

    // then the 32-character text, "Enter a number." and "Enter a number." mark the fields
    expect(screen.getAllByText(number)).toHaveLength(2)
    expect(
      screen.getAllByText(long, { normalizer: (text) => text }),
    ).toHaveLength(1)
    expect(invalids()).toEqual(['true', 'true', 'true'])
    expect(
      inputs().map(
        (input) =>
          document.getElementById(input.getAttribute('aria-describedby')!)
            ?.textContent,
      ),
    ).toEqual([long, number, number])
    expect(document.querySelector('[role="alert"]')).toBeNull()
  },
)

test('[web-item-numeric/R5-S8] A code that has a fieldErrors text of its own shows that text alone', () => {
  render(<Harness errors={{ 1: ['TOO_SHORT'] }} />)
  expect(screen.getByText('This value is too short.')).toBeTruthy()
  expect(screen.queryByText('Enter a number.')).toBeNull()
  expect(invalids()).toEqual([null, 'true', null])
})

test.each(['en', 'ru'])(
  '[web-item-numeric/R5-S9] A message clears when its field is edited and the next errors mark again, UI language %s',
  async (ui) => {
    await i18next.changeLanguage(ui)
    const number = ui === 'en' ? 'Enter a number.' : 'Введите число.'
    const long =
      ui === 'en'
        ? 'Enter a number of at most 32 characters.'
        : 'Введите число не длиннее 32\u00a0символов.'
    const first: Errors = { 0: ['INVALID_FORMAT'], 2: ['TOO_LONG'] }

    // given questions 1 and 3 marked, each with its message
    const { rerender } = render(<Harness errors={first} />)
    expect(invalids()).toEqual(['true', null, 'true'])
    expect(screen.getByText(number).id).toBe(
      inputs()[0].getAttribute('aria-describedby'),
    )
    expect(screen.getByText(long, { normalizer: (text) => text }).id).toBe(
      inputs()[2].getAttribute('aria-describedby'),
    )

    // when a character is typed into question 1
    fireEvent.change(inputs()[0], { target: { value: '12' } })

    // then question 1 has no mark, message or description, question 3 stays, the text stays
    expect(invalids()).toEqual([null, null, 'true'])
    expect(inputs()[0].hasAttribute('aria-describedby')).toBe(false)
    expect(screen.queryByText(number)).toBeNull()
    expect(screen.getByText(long, { normalizer: (text) => text })).toBeTruthy()
    expect(inputs()[0].value).toBe('12')

    // and a new errors object with the same codes marks both again
    rerender(<Harness errors={{ ...first }} />)
    expect(invalids()).toEqual(['true', null, 'true'])
    expect(screen.getByText(number)).toBeTruthy()
    expect(inputs()[0].value).toBe('12')
  },
)

test('[web-item-numeric/R5-S10] The View with no unit errors marks no field and shows no message', () => {
  // given no errors, an empty record and codes for a question that does not exist
  const { rerender } = render(<Harness />)
  expect(invalids()).toEqual([null, null, null])
  rerender(<Harness errors={{}} />)
  expect(invalids()).toEqual([null, null, null])
  rerender(<Harness errors={{ 7: ['INVALID_FORMAT'] }} />)

  // then no field is marked and no message or alert is drawn
  expect(invalids()).toEqual([null, null, null])
  expect(document.querySelector('[role="alert"]')).toBeNull()
  expect(screen.queryByText('Enter a number.')).toBeNull()
})
