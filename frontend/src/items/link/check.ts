import { isBlank } from '../isBlank'

// The client check of a link item, the address choice of its message and the host shown beside
// it (web-item-link R2 and R3, design.md decisions 2, 3 and 6). The address rule is the one of
// the backend (item-link R2): no `new URL()`, which rewrites a Cyrillic host, and no trim.

export type LinkFields = { url: string; title: string; note: string }
export type LinkField = keyof LinkFields

export const MAX_LENGTH: Record<LinkField, number> = {
  url: 2000,
  title: 200,
  note: 1000,
}

const SPACE_OR_HIDDEN = /[\p{Z}\p{Cc}\p{Cf}]/u
const FORBIDDEN = /[\\\p{Z}\p{Cc}\p{Cf}]/u
// without the `u` flag: with it `httpſ://` (U+017F) would pass
const SCHEME = /^https?:\/\//i
const PORT = /^[1-9][0-9]{0,4}$/
const MAX_PORT = 65535

const authorityOf = (url: string) =>
  url.replace(SCHEME, '').split(/[/?#]/, 1)[0]

function isAddress(url: string): boolean {
  if (FORBIDDEN.test(url) || !SCHEME.test(url)) return false
  const authority = authorityOf(url)
  if (authority.includes('@')) return false
  const colon = authority.indexOf(':')
  if (colon === 0 || authority === '') return false
  if (colon === -1) return true
  const port = authority.slice(colon + 1)
  return PORT.test(port) && Number(port) <= MAX_PORT
}

// The one code of a required text: blank before length (UTF-16 units, as the backend counts).
function requiredCode(field: LinkField, text: string): string | undefined {
  if (isBlank(text)) return 'REQUIRED'
  return text.length > MAX_LENGTH[field] ? 'TOO_LONG' : undefined
}

export function urlCode(url: string): string | undefined {
  return (
    requiredCode('url', url) ?? (isAddress(url) ? undefined : 'INVALID_FORMAT')
  )
}

// The codes of the payload Save would send, under the paths of the backend; a blank note is not
// sent, so it is not checked. `null` when nothing is found.
export function linkErrors({
  url,
  title,
  note,
}: LinkFields): Record<string, string[]> | null {
  const codes = {
    url: urlCode(url),
    title: requiredCode('title', title),
    note:
      !isBlank(note) && note.length > MAX_LENGTH.note ? 'TOO_LONG' : undefined,
  }
  const found = Object.fromEntries(
    Object.entries(codes).flatMap(([field, code]) =>
      code === undefined ? [] : [[`payload.${field}`, [code]]],
    ),
  )
  return Object.keys(found).length > 0 ? found : null
}

// What is wrong with an address that is not one, to choose its message.
export function urlProblem(
  url: string,
): 'space' | 'noScheme' | 'INVALID_FORMAT' {
  if (SPACE_OR_HIDDEN.test(url)) return 'space'
  return SCHEME.test(url) ? 'INVALID_FORMAT' : 'noScheme'
}

// The i18n keys of a field's message for a code, the first that exists being shown; `sent` is
// the address as the Save was pressed with it.
export function messageKeys(
  field: LinkField,
  code: string,
  sent: string,
): string[] {
  const own =
    field === 'url' && code === 'INVALID_FORMAT' ? urlProblem(sent) : code
  return [`items.link.errors.${field}.${own}`, `fieldErrors.${code}`]
}

// The host as written in the stored address; undefined for an address that fails the check, so
// no caller links or shows one.
export function hostOf(url: string): string | undefined {
  return urlCode(url) === undefined
    ? authorityOf(url).split(':', 1)[0]
    : undefined
}
