import { expect, test } from 'vitest'
import { freeTextCheck as check } from './entry'

// The client check of the free-text entry (web-item-free-text R5-S3).

const LIMITED = { prompt: 'P', minLength: 5, maxLength: 10 }
const NONE = { prompt: 'P' }
const INVERTED = { prompt: 'P', minLength: 500, maxLength: 50 }

test.each([
  'hello',
  '  hello  ',
  '12345',
  '1234567890',
  'a b\nc',
  '😀😀😀😀😀',
])(
  '[web-item-free-text/R5-S3] The text %j within the limits gives no error',
  (text) => {
    expect(check(text, LIMITED)).toBeUndefined()
  },
)

test.each([
  '',
  '   ',
  '\n\t ',
  '\u00a0',
  '\u2007',
  '\u202f',
  '\u00a0 \u202f',
  undefined,
  null,
  5,
  ['a'],
  { a: 1 },
])(
  '[web-item-free-text/R5-S3] The blank or non-text value %j gives REQUIRED',
  (value) => {
    expect(check(value, LIMITED)).toEqual({ 0: ['REQUIRED'] })
  },
)

test('[web-item-free-text/R5-S3] The length is counted in UTF-16 units before any trim', () => {
  expect(check('  hello  ', { prompt: 'P', maxLength: 8 })).toEqual({
    0: ['TOO_LONG'],
  })
  expect(check('  hello  ', { prompt: 'P', maxLength: 9 })).toBeUndefined()
  expect(check('1234567890a', LIMITED)).toEqual({ 0: ['TOO_LONG'] })
  expect(check('😀😀😀😀😀😀', LIMITED)).toEqual({ 0: ['TOO_LONG'] })
  expect(check('😀😀😀😀😀', LIMITED)).toBeUndefined()
})

test('[web-item-free-text/R5-S3] TOO_SHORT, INVALID_FORMAT and the order of the codes', () => {
  expect(check('abcd', LIMITED)).toEqual({ 0: ['TOO_SHORT'] })
  expect(check('abc\u0000def', LIMITED)).toEqual({ 0: ['INVALID_FORMAT'] })
  expect(check('abc\ud800def', LIMITED)).toEqual({ 0: ['INVALID_FORMAT'] })
  expect(check('abc\udc00def', LIMITED)).toEqual({ 0: ['INVALID_FORMAT'] })
  // too short (4 units) comes before the forbidden character; 5 units are not short
  expect(check('abcd\u0000', LIMITED)).toEqual({ 0: ['INVALID_FORMAT'] })
  expect(check('abc\u0000', LIMITED)).toEqual({ 0: ['TOO_SHORT'] })
  // too long comes before the forbidden character
  expect(check('abc\u0000defghij', LIMITED)).toEqual({ 0: ['TOO_LONG'] })
  // a blank text over the maximum is REQUIRED first
  expect(check(' '.repeat(11), LIMITED)).toEqual({ 0: ['REQUIRED'] })
})

test('[web-item-free-text/R5-S3] With no limit the maximum is 10,000, a minimum above the maximum is ignored and a null content never throws', () => {
  expect(check('x'.repeat(10000), NONE)).toBeUndefined()
  expect(check('x'.repeat(10001), NONE)).toEqual({ 0: ['TOO_LONG'] })
  expect(check('ab', { prompt: 'P', minLength: 5 })).toEqual({
    0: ['TOO_SHORT'],
  })
  expect(check('ab', INVERTED)).toBeUndefined()
  expect(check('hello', null)).toBeUndefined()
  expect(check('', null)).toEqual({ 0: ['REQUIRED'] })
  expect(() => check('x', undefined)).not.toThrow()
})
