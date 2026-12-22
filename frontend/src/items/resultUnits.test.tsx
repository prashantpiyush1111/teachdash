import { cleanup, render } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import { isAcceptedList, isMarkList, SLOT, withSlot } from './resultUnits'

afterEach(cleanup)

test('A mark list has one known mark per unit', () => {
  expect(isMarkList(['correct', 'wrong'], 2)).toBe(true)
  expect(isMarkList(['correct'], 2)).toBe(false)
  expect(isMarkList(['correct', 'unchecked'], 2)).toBe(false)
  expect(isMarkList(null, 0)).toBe(false)
})

test('An accepted list has one list of texts per unit', () => {
  expect(isAcceptedList([['a'], []], 2)).toBe(true)
  expect(isAcceptedList([['a']], 2)).toBe(false)
  expect(isAcceptedList([['a'], [1]], 2)).toBe(false)
  expect(isAcceptedList(['a', 'b'], 2)).toBe(false)
})

test('The node takes the place of the slot in the line', () => {
  const { container } = render(<p>{withSlot(`Right: ${SLOT}.`, <b>was</b>)}</p>)
  expect(container.innerHTML).toBe('<p>Right: <b>was</b>.</p>')
})
