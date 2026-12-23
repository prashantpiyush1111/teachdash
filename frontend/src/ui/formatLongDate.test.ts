import { expect, test } from 'vitest'
import { formatLongDate } from './formatLongDate'

test('[web-student-content/R6-S1] A valid date is a long date in en and ru', () => {
  expect(formatLongDate('2026-12-21T12:00:00Z', 'en')).toBe('December 21, 2026')
  expect(formatLongDate('2026-12-21T12:00:00Z', 'ru')).toBe(
    '21 декабря 2026 г.',
  )
})

test('[web-student-content/R6-S5] An invalid or non-string value gives undefined', () => {
  expect(formatLongDate('not a date', 'en')).toBeUndefined()
  expect(formatLongDate('31.31.2026', 'en')).toBeUndefined()
  expect(formatLongDate('', 'en')).toBeUndefined()
  expect(formatLongDate(5, 'en')).toBeUndefined()
  expect(formatLongDate(null, 'ru')).toBeUndefined()
})

test('[web-student-content/R6-S6] The date follows the browser time zone and has no time', () => {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
  const text = formatLongDate('2026-12-21T23:30:00Z', 'en')
  const expected = new Intl.DateTimeFormat('en', {
    dateStyle: 'long',
    timeZone: zone,
  }).format(new Date('2026-12-21T23:30:00Z'))
  expect(text).toBe(expected)
  expect(text).not.toMatch(/:/)
})
