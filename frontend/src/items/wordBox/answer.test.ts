import { expect, test } from 'vitest'
import { check, slotsFor } from './answer'

const content = {
  segments: [{ type: 'gap' }, { type: 'gap' }, { type: 'gap' }],
  wordBox: ['go', 'went', 'go'],
}

test('[web-item-word-box/R5-S5] `check` returns REQUIRED for every gap the words of the box cannot fill', () => {
  expect(check([null, 'x', 'go'], content)).toEqual({
    0: ['REQUIRED'],
    1: ['REQUIRED'],
  })
  // two "go" in the box, three asked
  expect(check(['go', 'go', 'go'], content)).toEqual({ 2: ['REQUIRED'] })
  expect(check(undefined, content)).toEqual({
    0: ['REQUIRED'],
    1: ['REQUIRED'],
    2: ['REQUIRED'],
  })
  expect(check(['go', 'went', 'go'], content)).toBeUndefined()
  expect(check([], null)).toBeUndefined()
})

test('[web-item-word-box/R5-S2] A gap keeps its slot while the word is equal, and other words take the first free equal slot', () => {
  const words = ['go', 'went', 'go']
  expect(slotsFor(words, 3, ['go', null, null], [2, null, null])).toEqual([
    2,
    null,
    null,
  ])
  // the remembered slot is claimed before a word from outside takes the first free one
  expect(slotsFor(words, 3, ['go', 'go', null], [null, 0, null])).toEqual([
    2,
    0,
    null,
  ])
  // a remembered slot that no longer holds the word is not kept
  expect(slotsFor(words, 3, ['went', null, null], [0, null, null])).toEqual([
    1,
    null,
    null,
  ])
  expect(slotsFor(words, 3, ['go', 'went', 'go'], [])).toEqual([0, 1, 2])
})
