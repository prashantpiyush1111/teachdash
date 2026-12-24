import { MAX_ALT_LENGTH, MAX_CAPTION_LENGTH } from './limits'

// The check and the messages of the Image Editor (web-item-image R2): one mapper for the
// errors of the registered check and for a backend 400 (design.md decision 6).

export type Message = { key: string; values: Record<string, string> }

export type Placed = {
  mediaId?: Message
  caption?: Message
  alt?: Message
}

// The code the check finds: no file yet. Lengths are the server's to check.
export function imageErrors(mediaId: string): Record<string, string[]> | null {
  return mediaId === '' ? { 'payload.mediaId': ['REQUIRED'] } : null
}

const KEY = 'items.image.errors.'

// The codes each control has a text of its own for; any other code uses `fieldErrors`.
const OWN: Record<keyof Placed, { codes: readonly string[]; max?: number }> = {
  mediaId: { codes: ['REQUIRED', 'INVALID_FORMAT'] },
  caption: { codes: ['TOO_LONG'], max: MAX_CAPTION_LENGTH },
  alt: { codes: ['TOO_LONG'], max: MAX_ALT_LENGTH },
}

function messageOf(field: keyof Placed, codes: readonly string[]): Message {
  const { codes: ownCodes, max } = OWN[field]
  const code = ownCodes.find((each) => codes.includes(each)) ?? codes[0]
  return ownCodes.includes(code)
    ? { key: `${KEY}${field}.${code}`, values: { max: String(max) } }
    : { key: `fieldErrors.${code}`, values: {} }
}

// The messages for `errors` (backend paths to codes). A path the Editor cannot place, or a code
// with no codes, gives no message, so the footer banner says it.
export function imageMessages(
  errors: Readonly<Record<string, readonly string[]>>,
): Placed {
  const placed: Placed = {}
  for (const field of ['mediaId', 'caption', 'alt'] as const) {
    const codes = errors[`payload.${field}`]
    if (codes !== undefined && codes.length > 0) {
      placed[field] = messageOf(field, codes)
    }
  }
  return placed
}
