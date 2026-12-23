import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import i18next from 'i18next'
import { afterEach, beforeEach, expect, test } from 'vitest'
import '../../i18n'
import { testEntry, type TestContent } from './entry'
import { link } from './identity'

// The side map of `identity` where the editor's preview cannot reach it (web-item-test R4).

beforeEach(async () => {
  await i18next.changeLanguage('en')
})

afterEach(cleanup)

const View = testEntry.View
const question = (text: string, options: string[]) => ({
  text,
  multiple: true,
  options: options.map((option) => ({ text: option })),
})
const checked = () =>
  Array.from(document.querySelectorAll('input'))
    .filter((input) => input.checked)
    .map((input) => input.closest('label')!.textContent)

test('A pick kept by index is not passed to the object whose id is that number', () => {
  // given a View over content with no ids, with the second option of the second question picked
  const plain: TestContent = {
    questions: [question('A', ['a', 'b']), question('B', ['c', 'd'])],
  }
  const { rerender } = render(<View content={plain} lang="en" />)
  fireEvent.click(screen.getByLabelText('d'))
  expect(checked()).toEqual(['d'])

  // when content with ids follows, the question and the option with the id 1 being others
  const linked: TestContent = { questions: [question('C', ['e', 'f'])] }
  link(linked, [{ id: 1, options: [{ id: 1 }, { id: 2 }] }])
  rerender(<View content={linked} lang="en" />)

  // then nothing is checked
  expect(checked()).toEqual([])
})

test('Linking leaves what is not an object alone and does not throw', () => {
  const rows = [
    { id: 1, options: [{ id: 2 }] },
    { id: 3, options: [{ id: 4 }] },
    { id: 5, options: [{ id: 6 }, { id: 7 }] },
  ]
  for (const payload of [
    null,
    'x',
    {},
    { questions: null },
    { questions: [] },
    { questions: [null, 3, { options: null }] },
    { questions: [{ options: 'x' }, {}, { options: [null, 'a'] }] },
  ]) {
    expect(() => link(payload, rows)).not.toThrow()
  }
})
