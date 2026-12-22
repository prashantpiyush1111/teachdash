import { expect, test } from 'vitest'
import { nextStatus } from './status'

// The writer of the word-box View's status (web-item-word-box R3-S9, the unit part): the same
// text twice in a row takes one no-break space, so the region reads as changed and a screen
// reader says it again. The real case of the View is in `entry.test.tsx` (R3-S13).
test('[web-item-word-box/R3-S9] A text equal to the current one is written with one no-break space, and the next equal one drops it', () => {
  // a first text and a different one are written as they are
  expect(nextStatus('', '“cat” selected. Select a gap to put it in.')).toBe(
    '“cat” selected. Select a gap to put it in.',
  )
  expect(nextStatus('“cat” selected.', '“cat” is no longer selected.')).toBe(
    '“cat” is no longer selected.',
  )

  // an equal text takes one no-break space (U+00A0), by character code
  const again = nextStatus('Select a word first.', 'Select a word first.')
  expect(again).toBe('Select a word first.\u00a0')
  expect(again.charCodeAt(again.length - 1)).toBe(0xa0)
  expect(again.length).toBe('Select a word first.'.length + 1)

  // and the text after that one is no longer equal to the current one, so it drops the space
  expect(nextStatus(again, 'Select a word first.')).toBe('Select a word first.')
})
