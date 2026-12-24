import { expect, test } from 'vitest'
import { outlineText, project } from './project'

const ID = '0b9a6d0e-3f5c-4c4e-9c2a-7d1e5f6a8b90'

test('[web-item-image/R4-S1] `project` builds the student content from the payload', () => {
  // given `project` of the entry, when it is called with a full payload
  expect(project({ mediaId: ID, caption: 'A bus', alt: 'A red bus' })).toEqual({
    url: `/api/media/${ID}`,
    caption: 'A bus',
    alt: 'A red bus',
  })

  // then a blank caption and alt text give the url alone, with no keys at all
  const blank = project({ mediaId: ID, caption: ' \n\t', alt: '' })
  expect(blank).toEqual({ url: `/api/media/${ID}` })
  expect('caption' in blank).toBe(false)
  expect('alt' in blank).toBe(false)

  // and an upper-case, malformed or path-like id and every other shape give `{}`, none throwing
  for (const payload of [
    { mediaId: ID.toUpperCase(), caption: 'A bus' },
    { mediaId: 'not-an-id' },
    { mediaId: `${ID}/x` },
    { mediaId: `../${ID}` },
    { mediaId: `${ID}\n` },
    { mediaId: 5 },
    null,
    undefined,
    'text',
    [ID],
  ]) {
    const content = project(payload)
    expect('url' in content).toBe(false)
  }
  expect(project(null)).toEqual({})
  expect(project(undefined)).toEqual({})
  expect(project('text')).toEqual({})
  expect(project([ID])).toEqual({})
  expect(project({ mediaId: 'not-an-id', caption: 'A bus' })).toEqual({
    caption: 'A bus',
  })

  // and the strings are passed as typed, never trimmed
  expect(project({ mediaId: ID, caption: '  A bus \n', alt: ' x ' })).toEqual({
    url: `/api/media/${ID}`,
    caption: '  A bus \n',
    alt: ' x ',
  })
})

test('[web-item-image/R4-S5] `outlineText` takes the first non-blank line', () => {
  // given `outlineText`, when it is called with each payload of the scenario
  // then it returns the first non-blank line, cut at both ends
  expect(outlineText({ caption: '\n\n  First line \nSecond' })).toBe(
    'First line',
  )
  expect(outlineText({ caption: '  \n', alt: ' Alt line\nmore' })).toBe(
    'Alt line',
  )
  expect(outlineText({ caption: 'Cap', alt: 'Alt' })).toBe('Cap')

  // and a caption of U+00A0 only is not blank (as isBlank says) and is kept, not cut by trim()
  expect(outlineText({ caption: '\u00a0' })).toBe('\u00a0')
  expect(outlineText({ caption: '\u00a0', alt: 'Alt' })).toBe('\u00a0')

  // and nothing usable gives "", never throwing
  expect(outlineText({ mediaId: ID })).toBe('')
  expect(outlineText({ caption: 5 })).toBe('')
  expect(outlineText(null)).toBe('')
  expect(outlineText(undefined)).toBe('')
})
