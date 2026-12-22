import { isBlank } from '../isBlank'
import { typeOf } from '../segments'
import type { WordBoxContent } from './entry'

// What the View shows of a received content: the texts and the gaps in the received order (a
// segment that is neither is left out) and the words that are non-blank texts, in the received
// order. No gap or no word is no usable content.
export function usable(
  content: unknown,
): { segments: WordBoxContent['segments']; words: string[] } | null {
  const fields =
    typeof content === 'object' && content !== null
      ? (content as { segments?: unknown; wordBox?: unknown })
      : null
  const segments: WordBoxContent['segments'] = []
  if (Array.isArray(fields?.segments)) {
    for (const segment of fields.segments) {
      if (typeOf(segment) === 'gap') segments.push({ type: 'gap' })
      else if (
        typeOf(segment) === 'text' &&
        typeof (segment as { text?: unknown }).text === 'string'
      ) {
        segments.push({
          type: 'text',
          text: (segment as { text: string }).text,
        })
      }
    }
  }
  const words = Array.isArray(fields?.wordBox)
    ? fields.wordBox.filter(
        (word): word is string => typeof word === 'string' && !isBlank(word),
      )
    : []
  return words.length === 0 || segments.every((s) => s.type !== 'gap')
    ? null
    : { segments, words }
}

// The slot of the box that fills each gap for an answer of words, `null` for an empty gap. A
// gap keeps the slot in `memory` while that slot holds the gap's word, so the used mark never
// jumps between equal words. Every other word takes the first free equal slot, in gap order.
export function slotsFor(
  words: readonly string[],
  gapCount: number,
  answer: unknown,
  memory: readonly (number | null)[],
): (number | null)[] {
  const given: unknown[] = Array.isArray(answer) ? answer : []
  const slots: (number | null)[] = Array<null>(gapCount).fill(null)
  const claimed = new Set<number>()
  const claim = (gap: number, slot: number) => {
    slots[gap] = slot
    claimed.add(slot)
  }
  for (let gap = 0; gap < gapCount; gap++) {
    const slot = memory[gap] ?? null
    const word = given[gap]
    if (
      slot !== null &&
      typeof word === 'string' &&
      words[slot] === word &&
      !claimed.has(slot)
    ) {
      claim(gap, slot)
    }
  }
  for (let gap = 0; gap < gapCount; gap++) {
    if (slots[gap] !== null) continue
    const slot = words.findIndex(
      (word, at) => word === given[gap] && !claimed.has(at),
    )
    if (slot !== -1) claim(gap, slot)
  }
  return slots
}

// The client check of the answer frame (web-item-word-box R5-S5): every gap that the words of
// the box cannot fill is `REQUIRED`; nothing when every gap is filled.
export function check(
  value: unknown,
  content: unknown,
): Record<number, string[]> | undefined {
  const shown = usable(content)
  if (shown === null) return undefined
  const gapCount = shown.segments.filter((s) => s.type === 'gap').length
  const found: Record<number, string[]> = {}
  slotsFor(shown.words, gapCount, value, []).forEach((slot, gap) => {
    if (slot === null) found[gap] = ['REQUIRED']
  })
  return Object.keys(found).length > 0 ? found : undefined
}
