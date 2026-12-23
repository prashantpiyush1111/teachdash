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

test('The Russian video copy joins one-letter words, numbers and "на YouTube" with U+00A0', () => {
  // given the keys with the character before which each U+00A0 stands (design.md "Copy")
  const joined: Array<[string, string[]]> = [
    ['recognisedAt', ['с']],
    ['errors.url.TOO_LONG', ['{{max}}']],
    ['errors.url.INVALID_FORMAT', ['на', 'с']],
    ['errors.title.TOO_LONG', ['{{max}}']],
    ['frameTitle', ['на']],
    ['outline', ['на']],
    ['watch', ['на']],
  ]
  for (const [key, words] of joined) {
    const text = ru.get(`items.video.${key}`)!
    for (const word of words) {
      const at = text.indexOf(`${word}\u00a0`)
      expect(at, `${key}: ${word}`).toBeGreaterThanOrEqual(0)
      // then, by character code
      expect(text.charCodeAt(at + word.length), `${key}: ${word}`).toBe(0xa0)
    }
    expect(text.split('\u00a0'), key).toHaveLength(words.length + 1)
  }
})
