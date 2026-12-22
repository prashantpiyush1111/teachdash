import { expect, test } from 'vitest'
import { check, fit } from './answer'

// The check before a send and the fit of an answer to the content (web-item-sort R5).

const content = {
  titles: ['Animals', 'Fruit'],
  words: ['pear', 'cat', 'apple', 'dog'],
}

test('[web-item-sort/R5-S4] `check` returns REQUIRED under the index of each loose word', () => {
  const required = ['REQUIRED']

  expect(check(undefined, content)).toEqual({
    0: required,
    1: required,
    2: required,
    3: required,
  })
  expect(check([null, ['cat']], content)).toEqual({
    0: required,
    2: required,
    3: required,
  })
  expect(
    check(
      [
        ['cat', 'dog'],
        ['apple', 'pear'],
      ],
      content,
    ),
  ).toEqual({})
  for (const corrupt of [null, 'x', {}, { titles: 5, words: 'y' }]) {
    expect(check([['cat']], corrupt)).toEqual({})
  }
})

test('[web-item-sort/R5-S2] `fit` keeps one list per column, each known word at its first place', () => {
  const words = content.words

  expect(
    fit(
      [
        ['cat', 'bird', 'cat'],
        ['cat', 'dog'],
      ],
      2,
      words,
    ),
  ).toEqual([['cat'], ['dog']])
  expect(fit([['cat']], 2, words)).toEqual([['cat'], []])
  expect(fit([['cat'], ['dog'], ['pear']], 2, words)).toEqual([
    ['cat'],
    ['dog'],
  ])
  expect(fit([null, ['apple']], 2, words)).toEqual([[], ['apple']])
  expect(fit([['pear', 5], 'x'], 2, words)).toEqual([['pear'], []])
})
