import { expect, test } from 'vitest'
import { joinWords, splitWords } from './split'

const NBSP = '\u00a0'

test.each([
  ['cat\ndog\nhorse', ['cat', 'dog', 'horse']],
  ['  cat  \n\tdog', ['cat', 'dog']],
  ['cat\n\n   \ndog\n', ['cat', 'dog']],
  ['cat\r\ndog', ['cat', 'dog']],
  ['ice cream\nice  cream', ['ice cream', 'ice  cream']],
  ['', []],
  ['   \n \n', []],
  [`${NBSP}\nв${NBSP}лесу`, [NBSP, `в${NBSP}лесу`]],
  ['Ёж\nёж', ['Ёж', 'ёж']],
  ['cat\u2028dog', ['cat\u2028dog']],
  ['cat\rdog', ['cat\rdog']],
  ['\u2007x\u202f', ['\u2007x\u202f']],
  ['\u3000x\u2029\u001c', ['x']],
  ['Привет мир\nёлка', ['Привет мир', 'ёлка']],
])('[web-item-word-box/R2-S5] The text %j is cut into %j', (text, words) => {
  expect(splitWords(text)).toEqual(words)
})

test('[web-item-word-box/R2-S5] Words of 100 and 101 letters stay one word each', () => {
  expect(splitWords(`${'a'.repeat(100)}\n${'b'.repeat(101)}`)).toEqual([
    'a'.repeat(100),
    'b'.repeat(101),
  ])
})

test.each([
  [['cat', 'dog'], 'cat\ndog'],
  [['apple'], 'apple'],
  [[], ''],
  [[' cat ', 'dog'], ' cat \ndog'],
  [['a\nb', 'ice cream'], 'a\nb\nice cream'],
  [['x', '', 'y'], 'x\n\ny'],
])(
  '[web-item-word-box/R2-S6] The words %j are joined into %j',
  (words, text) => {
    expect(joinWords(words)).toBe(text)
  },
)

test('[web-item-word-box/R2-S6] A word the cut cannot reproduce shows as lines and is re-cut by the first edit', () => {
  expect(splitWords(`${joinWords(['a\nb', 'ice cream'])}s`)).toEqual([
    'a',
    'b',
    'ice creams',
  ])
  expect(splitWords(`${joinWords([' cat ', 'dog'])}s`)).toEqual(['cat', 'dogs'])
  expect(splitWords(joinWords(['x', '', 'y']))).toEqual(['x', 'y'])
})

test('[web-item-word-box/R2-S6] Russian stored words are joined and re-cut by the first edit', () => {
  expect(joinWords(['птица', ' рыба '])).toBe('птица\n рыба ')
  expect(splitWords(`${joinWords(['птица', ' рыба '])}ы`)).toEqual([
    'птица',
    'рыба ы',
  ])
  expect(splitWords(joinWords(['птица', ' рыба ']))).toEqual(['птица', 'рыба'])
  expect(splitWords(`${joinWords(['а\nб'])}в`)).toEqual(['а', 'бв'])
})

test('[web-item-word-box/R2-S5] Each Russian line is cut of the whitespace at its ends', () => {
  expect(splitWords('  кот  \r\n\tпёс\n\n')).toEqual(['кот', 'пёс'])
})
