import { expect, test } from 'vitest'
import { wordBoxCheck, wordBoxMessages, snapshotOf } from './messages'

// The mapper and the check of the word-box Editor over a snapshot, without a page
// (web-item-word-box R2-S8 to R2-S10, R2-S14 to R2-S17).

const gap = (answer: string) => ({ type: 'gap', answer })
const text = (value: string) => ({ type: 'text', text: value })

test('[web-item-word-box/R2-S8] The check returns the syntax codes once and no blank-answer key beside them', () => {
  const snapshot = snapshotOf('[] x] y [b', [gap('')], [])
  expect(wordBoxCheck(snapshot)).toEqual({
    'payload.segments': ['STRAY', 'UNCLOSED'],
  })
})

test('[web-item-word-box/R2-S9] The check returns the path of the first blank gap in the payload as sent', () => {
  const segments = [text('a '), gap('go'), text(' b '), gap('\u3000'), gap('')]
  expect(wordBoxCheck(snapshotOf('a [go] b [ ][]', segments, []))).toEqual({
    'payload.segments[3].answer': ['REQUIRED'],
  })
  // a no-break space is not blank
  expect(wordBoxCheck(snapshotOf('[\u00a0]', [gap('\u00a0')], []))).toBeNull()
})

test('[web-item-word-box/R2-S10] The check flags the first repeat or answer, skipping a blank or an overlong word', () => {
  const segments = [gap('go')]
  const check = (extraWords: string[]) =>
    wordBoxCheck(snapshotOf('[go]', segments, extraWords))
  expect(check(['walk', 'run', 'walk'])).toEqual({
    'payload.extraWords[2]': ['INVALID_FORMAT'],
  })
  expect(check(['go', 'run'])).toEqual({
    'payload.extraWords[0]': ['INVALID_FORMAT'],
  })
  expect(check(['Go', 'GO'])).toBeNull()
  expect(check(['', ''])).toBeNull()
  const long = 'a'.repeat(101)
  expect(check([long, long])).toBeNull()
})

test('[web-item-word-box/R2-S14] A key is placed by its path and code against the snapshot of the Save press', () => {
  const segments = [text('I '), gap('go'), text(' to '), gap('x')]
  const snapshot = snapshotOf('I [go] to [x]', segments, [])
  const keys = (errors: Record<string, string[]>) =>
    wordBoxMessages(errors, snapshot).text.map((line) => line.key)
  expect(keys({ 'payload.segments': ['REQUIRED'] })).toEqual([
    'items.wordBox.errors.noGap',
  ])
  expect(keys({ 'payload.segments[3].answer': ['TOO_LONG'] })).toEqual([
    'items.gapFill.errors.answerTooLong',
  ])
  expect(keys({ 'payload.segments[3].answer': ['INVALID_TYPE'] })).toEqual([
    'fieldErrors.INVALID_TYPE',
  ])
  // a bare payload, an unknown path and an index the snapshot lacks: no line
  expect(keys({ payload: ['UNKNOWN_FIELD'] })).toEqual([])
  expect(keys({ 'payload.segments[9].answer': ['REQUIRED'] })).toEqual([])
  expect(keys({ 'payload.segments[1].other': ['REQUIRED'] })).toEqual([])
})

test('[web-item-word-box/R2-S15] A key at an extra word is read against the word the snapshot holds at its index', () => {
  const snapshot = snapshotOf(
    '[go]',
    [gap('go')],
    ['walk', 'run', 'walk', 'go'],
  )
  const lines = (errors: Record<string, string[]>) =>
    wordBoxMessages(errors, snapshot).extra
  expect(lines({ 'payload.extraWords[2]': ['INVALID_FORMAT'] })).toEqual([
    {
      key: 'items.wordBox.errors.extraRepeat',
      values: { count: 1, word: 'walk' },
    },
  ])
  expect(lines({ 'payload.extraWords[3]': ['INVALID_FORMAT'] })).toEqual([
    {
      key: 'items.wordBox.errors.extraIsAnswer',
      values: { count: 1, word: 'go', number: 1 },
    },
  ])
  expect(lines({ 'payload.extraWords[1]': ['INVALID_FORMAT'] })).toEqual([
    { key: 'fieldErrors.INVALID_FORMAT', values: {} },
  ])
  expect(lines({ 'payload.extraWords[7]': ['INVALID_FORMAT'] })).toEqual([])
})

test('[web-item-word-box/R2-S16] Several keys at one area give one counted line for a cause and one line for each blank gap', () => {
  const words = ['walk', 'walk', 'walk']
  const snapshot = snapshotOf(
    '[] [] [dog]',
    [gap(''), text(' '), gap(''), text(' '), gap('dog')],
    words,
  )
  const lines = wordBoxMessages(
    {
      'payload.segments[0].answer': ['REQUIRED'],
      'payload.segments[2].answer': ['REQUIRED'],
      'payload.extraWords[1]': ['INVALID_FORMAT'],
      'payload.extraWords[2]': ['INVALID_FORMAT'],
    },
    snapshot,
  )
  expect(lines.text.map((line) => line.values.number)).toEqual([1, 2])
  expect(lines.extra).toEqual([
    {
      key: 'items.wordBox.errors.extraRepeat',
      values: { count: 2, word: 'walk' },
    },
  ])
})

test('[web-item-word-box/R2-S17] The lines use the snapshot of the Save press, not a later text', () => {
  const pressed = snapshotOf(
    'I [go] to [school]',
    [text('I '), gap('go'), text(' to '), gap('school')],
    ['walk', 'run'],
  )
  const lines = wordBoxMessages(
    { 'payload.segments[3].answer': ['TOO_LONG'] },
    pressed,
  )
  expect(lines.text).toEqual([
    {
      key: 'items.gapFill.errors.answerTooLong',
      values: { number: '2', snippet: '[school]', max: '100' },
    },
  ])
})
