import { isBlank } from '../isBlank'
import { firstCode, generic } from '../rowList/messageHelpers'
import { MAX_TITLE_LENGTH, MAX_URL_LENGTH } from './limits'
import { parseEmbedUrl } from './parse'
import type { EmbedPayload } from './project'

// The check and the messages of the embed Editor (web-item-embed R2): one mapper for the errors
// of the registered check and for a backend 400 (design.md decision 5).

export type EmbedField = 'url' | 'title'

// The codes the registered check finds in the payload Save would send, under the paths the
// backend uses, all in one pass. `null` when nothing is found.
export function embedErrors({
  url,
  title,
}: EmbedPayload): Record<string, string[]> | null {
  const found: Record<string, string[]> = {}
  if (isBlank(url)) found['payload.url'] = ['REQUIRED']
  else if (url.length > MAX_URL_LENGTH) found['payload.url'] = ['TOO_LONG']
  else if (!parseEmbedUrl(url)) found['payload.url'] = ['INVALID_FORMAT']
  if (isBlank(title)) found['payload.title'] = ['REQUIRED']
  else if (title.length > MAX_TITLE_LENGTH) {
    found['payload.title'] = ['TOO_LONG']
  }
  return Object.keys(found).length > 0 ? found : null
}

const OWN: Record<
  EmbedField,
  { codes: readonly string[]; values: Record<string, number> }
> = {
  url: {
    codes: ['REQUIRED', 'TOO_LONG', 'INVALID_FORMAT'],
    values: { max: MAX_URL_LENGTH },
  },
  title: {
    codes: ['REQUIRED', 'TOO_LONG'],
    values: { max: MAX_TITLE_LENGTH },
  },
}

// The message of one field: the Editor's own text, else the shared one of the code. A bare
// `payload` or an unknown field has none, so the page's banner shows.
export function embedMessage(
  errors: Readonly<Record<string, readonly string[]>>,
  field: EmbedField,
): { key: string; values: Record<string, number> } | undefined {
  const own = OWN[field]
  const code = firstCode(errors[`payload.${field}`] ?? [], own.codes)
  if (code === undefined) return undefined
  return own.codes.includes(code)
    ? { key: `items.embed.errors.${field}.${code}`, values: own.values }
    : generic(code)
}
