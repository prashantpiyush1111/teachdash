import { isBlank } from '../isBlank'
import { firstCode, generic } from '../rowList/messageHelpers'
import { MAX_TITLE_LENGTH, MAX_URL_LENGTH } from './limits'
import type { VideoPayload } from './project'
import { parseYoutubeUrl } from './youtube'

// The check and the messages of the video Editor (web-item-video R2): one mapper for the errors
// of the registered check and for a backend 400 (design.md decision 3).

export type VideoField = 'url' | 'title'

// The codes the registered check finds in the payload Save would send, under the paths the
// backend uses, all in one pass. `null` when nothing is found.
export function videoErrors({
  url,
  title,
}: VideoPayload): Record<string, string[]> | null {
  const found: Record<string, string[]> = {}
  if (isBlank(url)) found['payload.url'] = ['REQUIRED']
  else if (url.length > MAX_URL_LENGTH) found['payload.url'] = ['TOO_LONG']
  else if (!parseYoutubeUrl(url)) found['payload.url'] = ['INVALID_FORMAT']
  if (title !== undefined && title.length > MAX_TITLE_LENGTH) {
    found['payload.title'] = ['TOO_LONG']
  }
  return Object.keys(found).length > 0 ? found : null
}

const OWN: Record<
  VideoField,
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
export function videoMessage(
  errors: Readonly<Record<string, readonly string[]>>,
  field: VideoField,
): { key: string; values: Record<string, number> } | undefined {
  const own = OWN[field]
  const code = firstCode(errors[`payload.${field}`] ?? [], own.codes)
  if (code === undefined) return undefined
  return own.codes.includes(code)
    ? { key: `items.video.errors.${field}.${code}`, values: own.values }
    : generic(code)
}
