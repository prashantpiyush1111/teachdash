import { isBlank } from '../isBlank'

// Cutting the words text of a column into words and joining words back into a text (design.md
// decision 3). Whitespace is the one set of `items/isBlank.ts` (Java `Character.isWhitespace`),
// never `\s` or `trim()`, so a no-break space is content. Only a line feed or a CRLF breaks a
// line: a lone carriage return and a U+2028 stay inside a line of this function. A text area
// turns a lone carriage return into a line feed, so a stored word that holds one (possible only
// through the API) shows as two lines and is cut in two at the first edit of its column.

const isSpace = (char: string): boolean => isBlank(char)

// The text without the whitespace at its ends.
function cut(text: string): string {
  let start = 0
  let end = text.length
  while (start < end && isSpace(text[start])) start += 1
  while (end > start && isSpace(text[end - 1])) end -= 1
  return text.slice(start, end)
}

// The words of a text: one per line, each cut at its ends, blank lines dropped; spaces inside
// a line are kept.
export function splitWords(text: string): string[] {
  const words: string[] = []
  for (const line of text.split('\n')) {
    // A CRLF is one break: its carriage return ends the line and is whitespace, so `cut` drops it.
    const word = cut(line)
    if (word !== '') words.push(word)
  }
  return words
}

// The text of a column's stored words: one word per line.
export function joinWords(words: readonly string[]): string {
  return words.join('\n')
}
