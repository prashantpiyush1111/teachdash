import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { leaves } from '../../i18n/bundleTools'

// The file as it ships: the Vitest transform in vite.config.ts changes the import.
const ru = new Map(
  leaves(
    JSON.parse(
      readFileSync(`${import.meta.dirname}/../../i18n/ru.json`, 'utf8'),
    ),
  ),
)

test('The Russian embed copy joins one-letter words and numbers with U+00A0', () => {
  // given the keys with the text before which each U+00A0 stands (design.md "Copy")
  const joined: Array<[string, string[]]> = [
    ['note', ['с', 'и']],
    ['errors.url.TOO_LONG', ['{{max}}']],
    ['errors.url.INVALID_FORMAT', ['с', 'а', 'и']],
    ['errors.title.TOO_LONG', ['{{max}}']],
    ['openNewTab', ['в']],
  ]
  for (const [key, words] of joined) {
    const text = ru.get(`items.embed.${key}`)!
    for (const word of words) {
      const at = text.indexOf(`${word}\u00a0`)
      expect(at, `${key}: ${word}`).toBeGreaterThanOrEqual(0)
      // then, by character code
      expect(text.charCodeAt(at + word.length), `${key}: ${word}`).toBe(0xa0)
    }
    expect(text.split('\u00a0'), key).toHaveLength(words.length + 1)
  }
})
